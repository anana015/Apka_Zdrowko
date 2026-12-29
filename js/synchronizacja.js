// @ts-check
/**
 * Synchronizacja z Supabase (specyfikacja, sekcja 11).
 * 1. Wysyłka kolejki zmian (outbox) — identyfikatory z klienta, więc ponowienie nie tworzy duplikatów.
 * 2. Pobranie danych z serwera (zmiany i usunięcia z innych urządzeń).
 * Konflikty: wygrywa ostatni zapis (rekord czekający w kolejce na tym urządzeniu nadpisuje serwer).
 */
import * as db from './db.js';
import { zapiszTryb } from './tryb.js';
import { klient, biezacyUzytkownik } from './auth.js';
import { KOLUMNY } from './eksport.js';
import { h, toast } from './utils.js';
import { usunWszystkiePliki } from './dokumenty.js';
import { usunWszystkieKopie, kopiaJesliPotrzeba } from './kopie.js';

/** Kolejność wysyłki zgodna z kluczami obcymi (najpierw leki i epizody, potem przyjęcia). */
const TABELE = /** @type {const} */ (['medications', 'symptom_episodes', 'daily_entries', 'medication_intakes', 'lab_results',
  'goals', 'habits', 'projects', 'milestones', 'habit_logs', 'tasks', 'reviews', 'books', 'book_quotes', 'vision_items', 'gratitude_entries', 'weight_entries']);
const ROZMIAR_STRONY = 1000; // limit wierszy na zapytanie (max_rows w Data API)

/** @type {{ stan: 'nieaktywna'|'trwa'|'ok'|'blad'|'offline', czas?: string, blad?: string }} */
let stan = { stan: 'nieaktywna' };
export const zdarzeniaSync = new EventTarget();
export const stanSynchronizacji = () => stan;
/** @param {typeof stan} s */
function ustawStan(s) { stan = s; zdarzeniaSync.dispatchEvent(new Event('stan')); }

let trwa = false;
let ponownie = false;

/** @param {any} e */
function opisBledu(e) {
  if (e?.code === '42501') return 'baza odrzuciła dostęp. Administrator musi uruchomić w Supabase migrację 0009_logowanie_samym_haslem.sql. Wpisy na tym urządzeniu są bezpieczne.';
  if (e?.code === 'PGRST205' || e?.code === '42P01') return 'brak nowych tabel w bazie. Administrator musi uruchomić w Supabase migracje 0010_cele_i_nawyki.sql, 0011_tydzien.sql, 0012_ksiazki_i_kolo.sql, 0013_tablica_i_audyt.sql i 0019_ksiazki_cytaty_odpuszczenie.sql. Dane zdrowotne synchronizują się normalnie, nowe dane zostają na tym urządzeniu.';
  if (e?.code === 'PGRST204' || e?.code === '42703') return 'w bazie brakuje nowych kolumn. Administrator musi uruchomić w Supabase migracje 0013_tablica_i_audyt.sql, 0016_ksiazki_okladki.sql, 0017_ksiazki_historia.sql, 0019_ksiazki_cytaty_odpuszczenie.sql i 0020_dziennik_wdziecznosci.sql. Dane zostają na tym urządzeniu.';
  if (e?.code === '23514') return 'baza odrzuciła nowy rodzaj danych (np. koło życia, cel czytelniczy albo odpuszczony nawyk). Administrator musi uruchomić w Supabase migracje 0012_ksiazki_i_kolo.sql i 0019_ksiazki_cytaty_odpuszczenie.sql. Dane zostają na tym urządzeniu.';
  return e?.message ?? String(e);
}

/** Wybiera tylko kolumny istniejące w bazie; updated_at ustawia serwer. @param {string} tabela @param {Record<string, any>} r */
function doWyslania(tabela, r) {
  /** @type {Record<string, any>} */ const wynik = {};
  for (const k of /** @type {Record<string, readonly string[]>} */ (KOLUMNY)[tabela]) {
    if (k !== 'updated_at' && r[k] !== undefined) wynik[k] = r[k];
  }
  return wynik;
}

async function wyslij() {
  const kolejka = await db.kolejka();
  const nr = (/** @type {string} */ t) => TABELE.indexOf(/** @type {any} */ (t));
  const zapisy = kolejka.filter((w) => w.operacja === 'upsert' && nr(w.tabela) >= 0).sort((a, b) => nr(a.tabela) - nr(b.tabela));
  const usuniecia = kolejka.filter((w) => w.operacja === 'delete' && nr(w.tabela) >= 0).sort((a, b) => nr(b.tabela) - nr(a.tabela));

  for (const w of zapisy) {
    const lokalny = await db.pobierz(w.tabela, w.rekord_id);
    if (!lokalny) { await db.zatwierdzWyslanie(w.tabela, w.id, w.kiedy, null); continue; }
    const dane = doWyslania(w.tabela, lokalny);
    let { data, error } = await klient.from(w.tabela).upsert(dane, { onConflict: 'id' }).select().single();
    let staryId = null;
    if (error?.code === '23505' && w.tabela === 'daily_entries') {
      // Ten sam dzień wpisano na dwóch urządzeniach: aktualizujemy wpis z serwera danymi z tego urządzenia.
      const { data: istniejacy, error: e2 } = await klient.from('daily_entries').select('id').eq('entry_date', dane.entry_date).single();
      if (e2) throw e2;
      staryId = dane.id;
      ({ data, error } = await klient.from('daily_entries').upsert({ ...dane, id: istniejacy.id }, { onConflict: 'id' }).select().single());
    }
    if (error?.code === '23503' && w.tabela === 'lab_results' && dane.document_id) {
      // Przypięty dokument usunięto na innym urządzeniu: wysyłamy wynik bez przypięcia.
      ({ data, error } = await klient.from('lab_results').upsert({ ...dane, document_id: null }, { onConflict: 'id' }).select().single());
    }
    if (error) throw error;
    await db.zatwierdzWyslanie(w.tabela, w.id, w.kiedy, data, staryId);
  }
  for (const w of usuniecia) {
    const { error } = await klient.from(w.tabela).delete().eq('id', w.rekord_id);
    if (error) throw error;
    await db.zatwierdzWyslanie(w.tabela, w.id, w.kiedy, null);
  }
}

/** @param {string} tabela */
async function pobierzWszystko(tabela) {
  /** @type {any[]} */ const wiersze = [];
  for (let od = 0; ; od += ROZMIAR_STRONY) {
    const { data, error } = await klient.from(tabela).select('*').order('id').range(od, od + ROZMIAR_STRONY - 1);
    if (error) throw error;
    wiersze.push(...data);
    if (data.length < ROZMIAR_STRONY) return wiersze;
  }
}

async function pobierz() {
  const oczekujace = new Set((await db.kolejka()).map((w) => `${w.tabela}:${w.rekord_id}`));
  for (const tabela of TABELE) {
    const serwer = await pobierzWszystko(tabela);
    const lokalne = await db.wszystkie(tabela);
    const lokalnePoId = new Map(lokalne.map((l) => [l.id, l]));
    const czeka = (/** @type {string} */ id) => oczekujace.has(`${tabela}:${id}`);
    const idSerwera = new Set(serwer.map((r) => r.id));
    const doZapisu = serwer.filter((r) => !czeka(r.id) && (!lokalnePoId.has(r.id) || lokalnePoId.get(r.id)?.updated_at !== r.updated_at));
    const doUsuniecia = lokalne.filter((l) => !idSerwera.has(l.id) && !czeka(l.id)).map((l) => l.id);
    if (tabela === 'daily_entries') {
      // Unikalna data: wpis z innym id na ten sam dzień ustępuje wersji z serwera.
      for (const r of doZapisu) {
        for (const l of lokalne) if (l.entry_date === r.entry_date && l.id !== r.id && !czeka(l.id)) doUsuniecia.push(l.id);
      }
    }
    await db.zapiszZSerwera(tabela, doZapisu, [...new Set(doUsuniecia)]);
  }
}

/** Profil: imię, strefa czasowa, data potwierdzenia zastrzeżenia i zgody na przechowywanie danych (specyfikacja, sekcja 14). */
async function synchronizujProfil() {
  const u = biezacyUzytkownik();
  if (!u) return;
  const { data: serwer, error } = await klient.from('profiles').select('*').maybeSingle();
  if (error) throw error;
  const lokalny = (await db.meta('profil', {})) ?? {};
  const polaczony = {
    display_name: lokalny.display_name ?? serwer?.display_name ?? null,
    timezone: lokalny.timezone ?? serwer?.timezone ?? 'Europe/Warsaw',
    disclaimer_accepted_at: lokalny.disclaimer_accepted_at ?? serwer?.disclaimer_accepted_at ?? null,
    privacy_accepted_at: lokalny.privacy_accepted_at ?? serwer?.privacy_accepted_at ?? null,
  };
  const rozne = (/** @type {any} */ a) => !a || Object.entries(polaczony).some(([k, v]) => (a[k] ?? null) !== v);
  // Bez migracji 0006 serwer nie ma kolumny privacy_accepted_at: wtedy porównujemy i wysyłamy profil bez niej.
  const maKolumneZgody = !serwer || 'privacy_accepted_at' in serwer;
  const doSerwera = maKolumneZgody ? polaczony : (({ privacy_accepted_at: _, ...reszta }) => reszta)(polaczony);
  if (!maKolumneZgody) console.warn('Profil: brak kolumny privacy_accepted_at — uruchom migrację 0006_zgoda_prywatnosc.sql.');
  const rozneNaSerwerze = !serwer || Object.entries(doSerwera).some(([k, v]) => (serwer[k] ?? null) !== v);
  if (rozneNaSerwerze) {
    const { error: e2 } = await klient.from('profiles').upsert({ id: u.id, ...doSerwera }, { onConflict: 'id' });
    if (e2) throw e2;
  }
  if (rozne(lokalny)) await db.ustawMeta('profil', { ...lokalny, ...polaczony });
  await synchronizujCoSledze(u.id, serwer);
}

/**
 * „Co śledzę” (0.21.0): wygrywa nowsza zmiana (pole `zmieniono`), z urządzenia albo z konta.
 * Bez migracji 0018 serwer nie ma kolumny preferences: wybór zostaje wtedy tylko na tym urządzeniu.
 * @param {string} uid @param {any} serwer wiersz profilu z serwera (albo null)
 */
async function synchronizujCoSledze(uid, serwer) {
  if (serwer && !('preferences' in serwer)) { console.warn('Profil: brak kolumny preferences — uruchom migrację 0018_co_sledze.sql.'); return; }
  const lokalne = await db.meta('coSledze', null);
  const zSerwera = serwer?.preferences && Object.keys(serwer.preferences).length ? serwer.preferences : null;
  const czas = (/** @type {any} */ x) => Date.parse(x?.zmieniono ?? '') || 0;
  if (zSerwera && czas(zSerwera) > czas(lokalne)) {
    await zapiszTryb(zSerwera, { zSerwera: true });
  } else if (lokalne && czas(lokalne) > czas(zSerwera)) {
    const { error } = await klient.from('profiles').upsert({ id: uid, preferences: lokalne }, { onConflict: 'id' });
    if (error) throw error;
  }
}

/** Pełna synchronizacja. Bezpieczna przy wielokrotnym wywołaniu. */
export async function synchronizuj() {
  if (!klient || !biezacyUzytkownik()) return;
  if (!navigator.onLine) { ustawStan({ stan: 'offline' }); return; }
  if (trwa) { ponownie = true; return; }
  trwa = true;
  ustawStan({ ...stan, stan: 'trwa' });
  try {
    // Profil jako pierwszy: gdy baza nie wpuszcza sesji (np. brak migracji 0009), zapytania o wpisy zwracają
    // puste listy bez błędu, a pobierz() uznałoby to za usunięcie wszystkiego. Zapis profilu daje wtedy jawny błąd.
    await synchronizujProfil();
    await wyslij();
    await pobierz();
    ustawStan({ stan: 'ok', czas: new Date().toISOString() });
    setTimeout(() => { kopiaJesliPotrzeba(); }, 4000); // co tydzień, po udanej synchronizacji (dane są aktualne)
  } catch (e) {
    console.warn('Synchronizacja:', e);
    ustawStan({ stan: 'blad', blad: opisBledu(e) });
  } finally {
    trwa = false;
    if (ponownie) { ponownie = false; setTimeout(synchronizuj, 500); }
  }
}

/** Pyta, co zrobić z danymi zapisanymi na urządzeniu przed zalogowaniem. @param {number} ile */
function zapytajODaneLokalne(ile) {
  return new Promise((resolve) => {
    const dialog = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog', 'aria-labelledby': 'dl-tytul' },
      h('div', { class: 'dialog__tresc' },
        h('h2', { id: 'dl-tytul', text: 'Dane zapisane na tym urządzeniu' }),
        h('p', { text: `Na tym urządzeniu jest ${ile} zapisanych zmian sprzed zalogowania (np. dane przykładowe). Co z nimi zrobić?` }),
        h('div', { class: 'dialog__stopka' },
          h('button', { type: 'button', class: 'btn btn-niebezpieczny', text: 'Usuń z urządzenia', on: { click: () => { dialog.close(); resolve('usun'); } } }),
          h('button', { type: 'button', class: 'btn btn-glowny', text: 'Wyślij na moje konto', on: { click: () => { dialog.close(); resolve('wyslij'); } } })))));
    dialog.addEventListener('cancel', (e) => e.preventDefault());
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  });
}

/**
 * Po zalogowaniu: przypisuje dane urządzenia do konta, uruchamia synchronizację i harmonogram.
 * @param {any} uzytkownik
 */
export async function startSynchronizacji(uzytkownik) {
  const wlasciciel = await db.meta('wlasciciel', null);
  if (wlasciciel && wlasciciel !== uzytkownik.id) {
    // Inna osoba na tym urządzeniu: dane poprzedniego konta nie mogą trafić do nowego.
    await db.zastapWszystko({}, { tagi: null, profil: {} });
    await db.wyczyscKolejke();
  } else if (!wlasciciel) {
    const ile = await db.liczbaOczekujacych();
    if (ile > 0 && (await zapytajODaneLokalne(ile)) === 'usun') {
      await db.zastapWszystko({});
      await db.wyczyscKolejke();
    }
  }
  await db.ustawMeta('wlasciciel', uzytkownik.id);
  await synchronizuj();
  if (stan.stan === 'ok') toast('Dane zsynchronizowane.');
}

let harmonogram = false;
/** Automatyczna synchronizacja: po zmianach, po powrocie sieci i co 5 minut, gdy aplikacja jest otwarta. */
export function uruchomHarmonogram() {
  if (harmonogram) return;
  harmonogram = true;
  /** @type {ReturnType<typeof setTimeout>|undefined} */ let zegar;
  db.zdarzenia.addEventListener('zmiana', async () => {
    if ((await db.liczbaOczekujacych()) === 0) return;
    clearTimeout(zegar);
    zegar = setTimeout(synchronizuj, 2000);
  });
  window.addEventListener('online', () => synchronizuj());
  window.addEventListener('offline', () => ustawStan({ stan: 'offline' }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchronizuj(); });
  setInterval(() => { if (document.visibilityState === 'visible') synchronizuj(); }, 5 * 60000);
}

/**
 * Usuwa wszystkie dane użytkownika z serwera (prawo do usunięcia, sekcja 4.9). Samo konto usuwa administrator.
 */
export async function usunDaneZSerwera() {
  const u = biezacyUzytkownik();
  if (!u) throw new Error('Najpierw się zaloguj.');
  await usunWszystkiePliki();
  await usunWszystkiePliki('tablica').catch(() => {}); // bucket powstaje w migracji 0014; bez niej nie ma czego usuwać
  await usunWszystkieKopie().catch(() => {}); // decyzja 29.12: „Usuń moje dane z serwera” usuwa też zaszyfrowane kopie
  { const { error } = await klient.from('documents').delete().eq('user_id', u.id); if (error) throw error; }
  for (const t of [...TABELE].reverse()) {
    const { error } = await klient.from(t).delete().eq('user_id', u.id);
    if (error) throw error;
  }
  await db.zastapWszystko({});
  await db.wyczyscKolejke();
}
