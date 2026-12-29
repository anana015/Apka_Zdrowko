// @ts-check
/** Ekran „Ustawienia”: profil, motyw, znaczniki, eksport/import, dane przykładowe, usunięcie danych. */
import * as db from './db.js';
import { $, h, toast, dwaDotkniecia, wartoscRadia, ustawRadio } from './utils.js';
import { ymd, formatPelny, hhmm, roznicaDni } from './obliczenia.js';
import { pobierzTagi, usunTag } from './tagi.js';
import { zbudujEksport, sprawdzImport, doCSV, pobierzPlik, KOLUMNY, TABELE_EKSPORTU } from './eksport.js';
import { generujDaneDemo } from './demo.js';
import { WERSJA_APLIKACJI, DOMYSLNE_TAGI } from './teksty.js';
import { WERSJA_LISTY, ZWERYFIKOWANO } from './flagi.js';
import { skonfigurowano, biezacyUzytkownik, wyloguj, LIMIT_NIEAKTYWNOSCI_MIN } from './auth.js';
import { synchronizuj, usunDaneZSerwera } from './synchronizacja.js';
import { ustawienia, zapiszTryb, zdarzeniaTrybu } from './tryb.js';
import { formularzCoSledze, pytaniaNaStart } from './start.js';
import { uruchomSamouczek } from './samouczek.js';
import { zastosujPore, poraRoku, NAZWY_POR } from './pory-roku.js';
import { renderOsoba } from './osoba.js';
import { pokazCoNowego } from './co-nowego.js';
import { stanKopii, wlaczKopie, wylaczKopie, zrobKopie, listaKopii, odczytajKopie, solKopii, MIN_HASLO, ILE_KOPII } from './kopie.js';

export const tytul = 'Ustawienia';

const strefaUrzadzenia = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Menu Ustawień (0.27.0): grupy i wiersze jak w ustawieniach telefonu; każdy wiersz otwiera podstronę (#ustawienia?s=…).
 * Podstrony to istniejące sekcje z atrybutem data-podstrona.
 */
const MENU = /** @type {{ grupa: string, wiersze: { id: string, ikona: string, kolor: string, nazwa: string, opis: () => string|Promise<string> }[] }[]} */ ([
  { grupa: 'Ty', wiersze: [
    { id: 'profil', ikona: '👤', kolor: '#8A6CCB', nazwa: 'Profil i O Tobie', opis: () => {
      const o = ustawienia().osoba;
      return o?.zapytano ? [o.plec === 'k' ? 'kobieta' : o.plec === 'm' ? 'mężczyzna' : '', o.rokUrodzenia ? `ur. ${o.rokUrodzenia}` : '', o.wzrost ? `${o.wzrost} cm` : ''].filter(Boolean).join(' · ') || 'Imię, dane, zalecenia' : 'Imię, płeć, wiek, wzrost, waga';
    } },
  ] },
  { grupa: 'Aplikacja', wiersze: [
    { id: 'sledze', ikona: '🧭', kolor: '#4F9A62', nazwa: 'Co śledzę', opis: () => 'Działy i elementy wpisu dnia' },
    { id: 'wyglad', ikona: '🎨', kolor: '#E07FA8', nazwa: 'Wygląd', opis: async () => {
      const m = (await db.meta('motyw', 'system')) ?? 'system';
      return `${{ system: 'Motyw systemowy', jasny: 'Jasny', ciemny: 'Ciemny' }[/** @type {'system'} */ (m)] ?? m}${(await db.meta('poraRoku', true)) !== false ? ` · ${NAZWY_POR[poraRoku()]}` : ''}`;
    } },
    { id: 'tagi', ikona: '🏷', kolor: '#C08A2E', nazwa: 'Znaczniki dnia', opis: async () => `${(await pobierzTagi()).length} znaczników` },
    { id: 'przypomnienia', ikona: '⏰', kolor: '#E5484D', nazwa: 'Przypomnienia', opis: () => 'Wpis dnia w kalendarzu' },
  ] },
  { grupa: 'Zdrowie', wiersze: [
    { id: 'skrot', ikona: '😴', kolor: '#3E2F7A', nazwa: 'Sen z aplikacji Zdrowie', opis: () => 'Skrót na iPhonie' },
    { id: 'wiedza', ikona: '📗', kolor: '#2E7D5B', nazwa: 'Wiedza o zdrowiu', opis: () => 'Co może pomóc, kiedy do lekarza' },
  ] },
  { grupa: 'Dane i bezpieczeństwo', wiersze: [
    { id: 'konto', ikona: '🔐', kolor: '#4A90D9', nazwa: 'Konto i bezpieczeństwo', opis: () => (skonfigurowano ? (biezacyUzytkownik()?.email ?? 'Konto') : 'Tylko to urządzenie') },
    { id: 'dane', ikona: '💾', kolor: '#6B4F9E', nazwa: 'Kopie i eksport danych', opis: () => 'Kopie zapasowe, JSON, CSV, import' },
    { id: 'prywatnosc', ikona: '🛡', kolor: '#5B6B7A', nazwa: 'Prywatność', opis: () => 'Jakie dane i gdzie są przechowywane' },
  ] },
  { grupa: 'Pomoc i informacje', wiersze: [
    { id: 'pomoc', ikona: '❓', kolor: '#8A8299', nazwa: 'Pomoc i samouczek', opis: () => 'Samouczek, pytania z początku, co nowego' },
    { id: 'zastrzezenie', ikona: 'ℹ️', kolor: '#8A8299', nazwa: 'Zastrzeżenie medyczne', opis: () => 'To nie jest porada lekarska' },
  ] },
]);
const nazwaPodstrony = (/** @type {string} */ id) => MENU.flatMap((g) => g.wiersze).find((w) => w.id === id)?.nazwa;

/** Menu albo jedna podstrona. @param {string|null} podstrona */
async function pokazPodstrone(podstrona) {
  const id = podstrona && nazwaPodstrony(podstrona) ? podstrona : null;
  const ekran = $('#ekran-ustawienia');
  ekran.classList.toggle('ust--menu', !id);
  for (const el of ekran.querySelectorAll('[data-podstrona]')) /** @type {HTMLElement} */ (el).hidden = el.getAttribute('data-podstrona') !== id;
  $('#ust-wstecz').hidden = !id;
  $('#ust-menu').hidden = Boolean(id);
  $('#wersja').hidden = Boolean(id);
  $('#ustawienia-tytul').textContent = id ? /** @type {string} */ (nazwaPodstrony(id)) : 'Ustawienia';
  if (id === 'profil') renderOsoba($('#ust-osoba'));
  if (!id) {
    const opisy = await Promise.all(MENU.flatMap((g) => g.wiersze).map(async (w) => [w.id, await w.opis()]));
    const opis = Object.fromEntries(opisy);
    $('#ust-menu').replaceChildren(...MENU.map((g) => h('section', { class: 'ust-grupa', 'aria-label': g.grupa },
      h('h2', { class: 'ust-grupa__tytul', text: g.grupa }),
      h('ul', { class: 'ust-lista' }, ...g.wiersze.map((w) => {
        const ikona = h('span', { class: 'ust-wiersz__ikona', 'aria-hidden': 'true', text: w.ikona });
        ikona.style.background = w.kolor;
        return h('li', {}, h('a', { class: 'ust-wiersz', href: `#ustawienia?s=${w.id}` }, ikona,
          h('span', { class: 'ust-wiersz__tekst' }, h('span', { class: 'ust-wiersz__nazwa', text: w.nazwa }), h('span', { class: 'ust-wiersz__opis', text: opis[w.id] ?? '' })),
          h('span', { class: 'ust-wiersz__strzalka', 'aria-hidden': 'true', text: '›' })));
      })))));
  }
}

export function init() {
  $('#ust-co-nowego').addEventListener('click', () => pokazCoNowego());
  $('#przyp-pobierz').addEventListener('click', pobierzPrzypomnienie);
  const lista = $('#lista-stref');
  const strefy = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Europe/Warsaw'];
  lista.replaceChildren(...strefy.map((s) => h('option', { value: s })));

  $('#form-profil').addEventListener('submit', async (e) => {
    e.preventDefault();
    const profil = (await db.meta('profil', {})) ?? {};
    const strefa = /** @type {HTMLInputElement} */ ($('#profil-strefa')).value.trim() || 'Europe/Warsaw';
    await db.ustawMeta('profil', {
      ...profil,
      display_name: /** @type {HTMLInputElement} */ ($('#profil-imie')).value.trim() || null,
      timezone: strefa,
    });
    toast('Zapisano profil.');
  });

  for (const r of document.querySelectorAll('input[name="motyw"]')) {
    r.addEventListener('change', async () => {
      const m = wartoscRadia($('#ekran-ustawienia'), 'motyw') ?? 'system';
      document.documentElement.dataset.motyw = m;
      await db.ustawMeta('motyw', m);
    });
  }

  $('#ust-pora').addEventListener('change', async (e) => {
    const wl = /** @type {HTMLInputElement} */ (e.target).checked;
    await db.ustawMeta('poraRoku', wl);
    zastosujPore(wl);
  });

  $('#ust-samouczek').addEventListener('click', () => uruchomSamouczek());
  $('#ust-ankieta').addEventListener('click', () => pytaniaNaStart({ wymus: true }));
  zdarzeniaTrybu.addEventListener('zmiana', () => { if (location.hash.startsWith('#ustawienia') && !$('#ust-dzialy').contains(document.activeElement)) renderCoSledze(); });

  $('#eksport-json').addEventListener('click', eksportujJSON);
  $('#eksport-csv').addEventListener('click', eksportujCSV);
  $('#import-plik').addEventListener('change', wczytajPlik);

  if (skonfigurowano) {
    // Z kontem na serwerze dane przykładowe trafiłyby na konto, więc ich nie oferujemy.
    $('#dane-demo').hidden = true;
    $('#demo-opis').hidden = true;
    $('#import-opis').textContent = 'Wczytanie kopii przywraca stan z kopii na tym urządzeniu i na Twoim koncie: dane, których nie ma w kopii, zostaną usunięte (dotyczy tylko rodzajów danych zawartych w kopii).';
    $('#dane-usun').textContent = 'Usuń dane z tego urządzenia';
  }

  dwaDotkniecia(/** @type {HTMLButtonElement} */ ($('#dane-demo')), async () => {
    const d = generujDaneDemo();
    await db.zastapWszystko(d, { tagi: d.tagi });
    toast('Wczytano dane przykładowe (90 dni).');
    location.hash = '#wykresy';
  }, 'Zastąpić moje dane przykładowymi?');

  dwaDotkniecia(/** @type {HTMLButtonElement} */ ($('#dane-usun')), async () => {
    await db.wyczyscWszystko();
    if (skonfigurowano) await wyloguj();
    location.hash = '#dzis';
    location.reload();
  }, skonfigurowano ? 'Niewysłane zmiany przepadną. Usunąć?' : 'Usunąć wszystko z tego urządzenia?');
}

function renderKonto() {
  const kontener = $('#konto-stan');
  const u = biezacyUzytkownik();
  if (!skonfigurowano || !u) {
    kontener.replaceChildren(h('p', { class: 'pusty', text: 'Serwer nie jest skonfigurowany: dane są tylko na tym urządzeniu.' }));
    return;
  }
  const usunSerwer = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny', text: 'Usuń moje dane z serwera' }));
  dwaDotkniecia(usunSerwer, async () => {
    try {
      await usunDaneZSerwera();
      toast('Usunięto Twoje dane z serwera i z tego urządzenia.');
    } catch (e) {
      toast(`Nie udało się usunąć danych: ${/** @type {Error} */ (e).message}`);
    }
  }, 'Tego nie da się cofnąć. Usunąć?');
  kontener.replaceChildren(
    h('p', {}, 'Zalogowano jako ', h('strong', { text: u.email ?? '' }), '.'),
    h('p', { class: 'drobny', text: `Logowanie wymaga hasła. Po ${LIMIT_NIEAKTYWNOSCI_MIN} minutach bez aktywności aplikacja wyloguje Cię automatycznie.` }),
    h('div', { class: 'przyciski' },
      h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Synchronizuj teraz', on: { click: () => synchronizuj() } }),
      h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Wyloguj', on: { click: () => wyloguj('Wylogowano.') } })),
    h('p', { class: 'drobny', text: 'Zapomniane hasło ustawia od nowa administrator w panelu Supabase (Authentication → Users). Samo konto też usuwa administrator.' }),
    usunSerwer,
  );
}

/** „Co śledzę”: zmiana zapisuje się od razu i trafia na konto przy synchronizacji. */
function renderCoSledze() {
  const form = formularzCoSledze(ustawienia(), async (stan) => {
    if (form.sprawdz()) return;
    await zapiszTryb(stan);
    toast('Zapisano. Widok aplikacji jest już dopasowany.');
  });
  $('#ust-dzialy').replaceChildren(form.el);
}

/** @param {URLSearchParams} [parametry] */
export async function render(parametry) {
  await pokazPodstrone(parametry?.get('s') ?? null);
  renderCoSledze();
  renderKonto();
  const profil = (await db.meta('profil', {})) ?? {};
  /** @type {HTMLInputElement} */ ($('#profil-imie')).value = profil.display_name ?? '';
  /** @type {HTMLInputElement} */ ($('#profil-strefa')).value = profil.timezone ?? 'Europe/Warsaw';
  const urz = strefaUrzadzenia();
  $('#profil-strefa-uwaga').textContent = (profil.timezone ?? 'Europe/Warsaw') === urz
    ? ''
    : `To urządzenie używa strefy ${urz}. W tej wersji daty dni liczone są według strefy urządzenia.`;
  ustawRadio($('#ekran-ustawienia'), 'motyw', (await db.meta('motyw', 'system')) ?? 'system');
  /** @type {HTMLInputElement} */ ($('#ust-pora')).checked = (await db.meta('poraRoku', true)) !== false;
  $('#ust-pora-opis').textContent = `(teraz: ${NAZWY_POR[poraRoku()]} — delikatne tło i drobinki; bez ruchu przy „ogranicz ruch”)`;

  const tagi = await pobierzTagi();
  $('#ustawienia-tagi').replaceChildren(...(tagi.length ? tagi.map((t) => h('li', {},
    h('span', { class: 'lista__tresc', text: t }),
    h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Usuń', 'aria-label': `Usuń znacznik ${t}`, on: { click: () => usunTag(t) } }))) : [
    h('li', {}, h('span', { class: 'lista__tresc drobny', text: 'Lista jest pusta.' }),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Przywróć domyślne', on: { click: () => db.ustawMeta('tagi', [...DOMYSLNE_TAGI]) } })),
  ]));

  $('#zastrzezenie-data').textContent = profil.disclaimer_accepted_at
    ? `Potwierdzono ${formatPelny(ymd(new Date(profil.disclaimer_accepted_at)))}, ${hhmm(profil.disclaimer_accepted_at)}.`
    : '';
  $('#zgoda-data').textContent = profil.privacy_accepted_at
    ? `Zgoda na przechowywanie danych: ${formatPelny(ymd(new Date(profil.privacy_accepted_at)))}, ${hhmm(profil.privacy_accepted_at)}.`
    : '';
  pokazOstatniaKopie();
  renderKopie();
  renderPrzypomnienie();
  $('#wersja').textContent = `Wersja aplikacji ${WERSJA_APLIKACJI}. Lista sytuacji alarmowych ${WERSJA_LISTY}${ZWERYFIKOWANO ? '' : ', wersja robocza przed weryfikacją medyczną'}.`;
}

/** Wszystkie tabele kopii (do 0.16.0 kopia zawierała tylko dane zdrowotne, bez celów, nawyków, zadań i książek). */
async function zebrane() {
  /** @type {Record<string, any[]>} */ const dane = {};
  for (const t of TABELE_EKSPORTU) dane[t] = await db.wszystkie(t);
  return dane;
}

async function eksportujJSON() {
  const dane = await zebrane();
  const meta = { profil: await db.meta('profil', {}), tagi: await pobierzTagi(), motyw: await db.meta('motyw', 'system') };
  pobierzPlik(`dziennik-zdrowia-${ymd()}.json`, JSON.stringify(zbudujEksport(dane, meta), null, 2), 'application/json');
  await db.ustawMetaCicho('ostatniaKopia', new Date().toISOString());
  pokazOstatniaKopie();
  $('#dane-stan').textContent = 'Pobrano kopię. Przechowuj plik w bezpiecznym miejscu: zawiera dane o zdrowiu.';
}

async function eksportujCSV() {
  const dane = await zebrane();
  // Osobny plik na tabelę; przeglądarka może zapytać o zgodę na pobranie kilku plików.
  for (const [i, t] of TABELE_EKSPORTU.entries()) {
    setTimeout(() => pobierzPlik(`dziennik-zdrowia-${t}-${ymd()}.csv`, doCSV(/** @type {any} */ (dane)[t], KOLUMNY[t]), 'text/csv;charset=utf-8'), i * 400);
  }
  $('#dane-stan').textContent = `Pobieranie ${TABELE_EKSPORTU.length} plików CSV (separator: średnik).`;
}

/** @param {Event} e */
async function wczytajPlik(e) {
  const input = /** @type {HTMLInputElement} */ (e.target);
  const stan = $('#dane-stan');
  const plik = input.files?.[0];
  if (!plik) return;
  let obj;
  try {
    obj = JSON.parse(await plik.text());
  } catch {
    stan.textContent = 'Nie udało się odczytać pliku. Wybierz plik JSON pobrany przyciskiem „Pobierz kopię”.';
    input.value = '';
    return;
  }
  const wynik = sprawdzImport(obj);
  if ('blad' in wynik) { stan.textContent = wynik.blad; input.value = ''; return; }
  const { dane, meta, tabele } = wynik;
  const przycisk = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny', text: 'Zastąp dane na tym urządzeniu' }));
  dwaDotkniecia(przycisk, async () => {
    const nowaMeta = {};
    if (Array.isArray(meta.tagi)) Object.assign(nowaMeta, { tagi: meta.tagi });
    if (meta.profil && typeof meta.profil === 'object') {
      const obecny = (await db.meta('profil', {})) ?? {};
      Object.assign(nowaMeta, { profil: { ...obecny, display_name: meta.profil.display_name ?? obecny.display_name ?? null } });
    }
    try {
      // Najpierw zgranie z serwerem, żeby urządzenie znało wszystkie rekordy i mogło usunąć te spoza kopii.
      if (skonfigurowano && biezacyUzytkownik() && navigator.onLine) await synchronizuj();
      await db.zastapWszystko(dane, nowaMeta, tabele, { usunNaSerwerze: true });
    } catch (e) {
      stan.textContent = `Nie udało się wczytać kopii: ${/** @type {Error|null} */ (e)?.message ?? 'nieznany błąd'}. Dotychczasowe dane bez zmian.`;
      return;
    }
    stan.textContent = 'Wczytano kopię.';
    input.value = '';
  }, 'Na pewno zastąpić?');
  stan.replaceChildren(
    h('span', { text: `Plik z ${obj.eksportowano ? formatPelny(ymd(new Date(obj.eksportowano))) : 'nieznanej daty'} zawiera: ${dane.daily_entries.length} wpisów dziennych, ${dane.symptom_episodes.length} dolegliwości, ${dane.medications.length} leków, ${dane.lab_results.length} wyników badań`
      + (tabele.includes('goals') ? `, ${dane.goals.length} celów, ${dane.habits.length} nawyków, ${(dane.tasks ?? []).length} zadań, ${(dane.books ?? []).length} książek. ` : '. Ta kopia nie ma celów, nawyków ani zadań, więc te dane na urządzeniu zostaną bez zmian. ') }),
    przycisk);
}

/** „Ostatnia kopia: X dni temu” (audyt 0.17.0: ochrona danych do czasu automatycznych kopii). */
async function pokazOstatniaKopie() {
  const kiedy = await db.meta('ostatniaKopia', null);
  const el = $('#ostatnia-kopia');
  if (!kiedy) { el.textContent = 'Nie pobrano jeszcze kopii na tym urządzeniu. Warto robić ją raz w miesiącu.'; el.className = 'podpowiedz'; return; }
  const dni = roznicaDni(ymd(new Date(kiedy)), ymd());
  el.textContent = `Ostatnia kopia: ${dni === 0 ? 'dziś' : dni === 1 ? 'wczoraj' : `${dni} dni temu`} (${formatPelny(ymd(new Date(kiedy)))}).${dni > 30 ? ' Pora na nową.' : ''}`;
  el.className = dni > 30 ? 'podpowiedz' : 'drobny';
}

/** Przypomnienie wieczorne jako wydarzenie kalendarza (.ics), powtarzane codziennie, z alarmem. */
function renderPrzypomnienie() {
  const godz = /** @type {HTMLInputElement} */ ($('#przyp-godzina'));
  if (!godz.value) godz.value = '21:00';
}

/** @param {string} hhmmTekst @param {string} tytul @param {string} opis */
export function plikICS(hhmmTekst, tytul, opis, dzis = ymd()) {
  const [h0, m0] = hhmmTekst.split(':');
  const start = `${dzis.replaceAll('-', '')}T${h0}${m0}00`;
  const znacznik = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const adres = `${location.origin}${location.pathname}#dzis`;
  const ucieczka = (/** @type {string} */ s) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moj rok//PL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:moj-rok-przypomnienie-${dzis}-${h0}${m0}@moj-rok`, `DTSTAMP:${znacznik}`,
    `DTSTART:${start}`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', `SUMMARY:${ucieczka(tytul)}`, `DESCRIPTION:${ucieczka(`${opis}\n${adres}`)}`, `URL:${adres}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${ucieczka(tytul)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

function pobierzPrzypomnienie() {
  const godz = /** @type {HTMLInputElement} */ ($('#przyp-godzina')).value || '21:00';
  pobierzPlik('moj-rok-przypomnienie.ics', plikICS(godz, 'Mój rok: wpis dnia', 'Sen, nastrój, leki i nawyki. Zajmie mniej niż minutę.'), 'text/calendar;charset=utf-8');
  $('#przyp-stan').textContent = 'Otwórz pobrany plik i dodaj wydarzenie do kalendarza. Przypomnienie przyjdzie codziennie o tej godzinie z kalendarza telefonu.';
}

/** Pole hasła (bez autouzupełniania loginu). @param {string} id @param {string} etykieta */
const poleHasla = (id, etykieta) => {
  const we = /** @type {HTMLInputElement} */ (h('input', { id, type: 'password', autocomplete: 'new-password', minlength: MIN_HASLO, maxlength: 200 }));
  return { we, el: h('div', { class: 'pole' }, h('label', { for: id, text: etykieta }), we) };
};

/** Data i godzina kopii. @param {string|null} iso */
const kiedyKopii = (iso) => (iso ? `${formatPelny(ymd(new Date(iso)))}, ${hhmm(iso)}` : '—');

/** Sekcja „Kopie zapasowe w koncie” (0.18.0). */
async function renderKopie() {
  const el = $('#kopie-konto');
  if (!skonfigurowano || !biezacyUzytkownik()) { el.replaceChildren(); return; }
  const s = await stanKopii();
  const blad = await db.meta('kopieBlad', null);
  const stan = h('p', { class: 'drobny', role: 'status' });
  const naglowek = h('h3', { text: 'Kopie zapasowe w koncie' });
  if (!s.wlaczone) {
    const h1 = poleHasla('kopie-haslo', `Hasło kopii (min. ${MIN_HASLO} znaków)`);
    const h2 = poleHasla('kopie-haslo2', 'Powtórz hasło');
    const wlacz = h('button', { type: 'button', class: 'btn btn-glowny', text: 'Włącz kopie co tydzień', on: { click: async () => {
      if (h1.we.value.length < MIN_HASLO) { stan.textContent = `Hasło musi mieć co najmniej ${MIN_HASLO} znaków.`; h1.we.focus(); return; }
      if (h1.we.value !== h2.we.value) { stan.textContent = 'Hasła się różnią.'; h2.we.focus(); return; }
      stan.textContent = 'Przygotowuję klucz i robię pierwszą kopię…';
      try {
        // To samo hasło co w istniejących kopiach (np. nowe urządzenie): używamy ich soli, żeby jedno hasło otwierało wszystkie.
        const lista = await listaKopii().catch(() => []);
        const sol = lista.length ? await solKopii(lista[0].sciezka).catch(() => null) : null;
        await wlaczKopie(h1.we.value, sol);
        if (lista.length) await odczytajKopie(lista[0].sciezka, null).catch(async () => { await wylaczKopie(); throw new Error('To hasło nie pasuje do kopii, które już są w koncie. Użyj tego samego hasła.'); });
        await zrobKopie();
        toast('Kopie włączone. Pierwsza kopia zapisana i sprawdzona.');
      } catch (e) { stan.textContent = /** @type {Error} */ (e).message; return; }
      renderKopie(); pokazOstatniaKopie();
    } } });
    el.replaceChildren(naglowek,
      h('p', { class: 'drobny', text: `Raz w tygodniu aplikacja zaszyfruje wszystkie dane na tym urządzeniu i zapisze je w prywatnym miejscu na Twoim koncie (${ILE_KOPII} ostatnich kopii). Każda kopia jest od razu sprawdzana: pobierana z powrotem i odczytywana.` }),
      h('p', { class: 'podpowiedz', text: 'Hasło kopii to nie hasło do logowania. Nikt go nie zna i nie da się go odzyskać: bez niego kopii nie odczytasz. Zapisz je w menedżerze haseł.' }),
      h1.el, h2.el, wlacz, stan);
    return;
  }
  const kopie = await listaKopii().catch(() => null);
  const zrob = h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Zrób kopię teraz', on: { click: async (/** @type {Event} */ e) => {
    const b = /** @type {HTMLButtonElement} */ (e.currentTarget); b.disabled = true; stan.textContent = 'Szyfruję, wysyłam i sprawdzam…';
    try { const w = await zrobKopie(); stan.textContent = `Gotowe: ${w.rekordy} rekordów, ${Math.round(w.rozmiar / 1024)} KB, kopia sprawdzona.`; await db.ustawMetaCicho('kopieBlad', null); renderKopie(); }
    catch (er) { stan.textContent = /** @type {Error} */ (er).message; b.disabled = false; }
  } } });
  const wylacz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Zapomnij hasło na tym urządzeniu' }));
  dwaDotkniecia(wylacz, async () => { await wylaczKopie(); renderKopie(); }, 'Kopie przestaną się robić. Na pewno?');
  el.replaceChildren(...[naglowek,
    h('p', { text: s.ostatnia ? `Ostatnia kopia: ${kiedyKopii(s.ostatnia.kiedy)} · ${s.ostatnia.rekordy} rekordów${s.ostatnia.sprawdzona ? ' · sprawdzona ✓' : ''}` : 'Kopie włączone. Pierwsza zrobi się po synchronizacji.' }),
    blad && (!s.ostatnia || Date.parse(blad.kiedy) > Date.parse(s.ostatnia.kiedy)) ? h('p', { class: 'blad', text: `Ostatnia próba się nie udała: ${blad.opis}` }) : null,
    h('div', { class: 'przyciski' }, zrob, wylacz),
    kopie && kopie.length ? h('details', { class: 'rozwijane' }, h('summary', { text: `Przywróć z kopii (${kopie.length})` }),
      h('ul', { class: 'lista lista--zwarta' }, kopie.map((k) => h('li', {},
        h('div', { class: 'lista__tresc' }, h('p', { class: 'lista__tytul', text: kiedyKopii(k.kiedy) }), k.rozmiar ? h('p', { class: 'lista__opis', text: `${Math.round(k.rozmiar / 1024)} KB` }) : null),
        h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Przywróć', on: { click: () => przywrocKopie(k, null, stan) } })))))
      : null,
    stan].filter((x) => x != null));
}

/**
 * Przywracanie: odczyt (z hasłem na nowym urządzeniu), podsumowanie, potwierdzenie, zastąpienie danych.
 * @param {{ sciezka: string, kiedy: string|null }} k @param {string|null} haslo @param {HTMLElement} stan
 */
async function przywrocKopie(k, haslo, stan) {
  stan.textContent = 'Pobieram i odszyfrowuję…';
  let wynik;
  try { wynik = await odczytajKopie(k.sciezka, haslo); } catch (e) { stan.textContent = /** @type {Error} */ (e).message; return; }
  const { dane, meta, tabele } = wynik;
  const przycisk = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny', text: 'Przywróć ten stan' }));
  dwaDotkniecia(przycisk, async () => {
    if (navigator.onLine) await synchronizuj();
    const nowaMeta = {};
    if (Array.isArray(meta.tagi)) Object.assign(nowaMeta, { tagi: meta.tagi });
    await db.zastapWszystko(dane, nowaMeta, tabele, { usunNaSerwerze: true });
    stan.textContent = 'Przywrócono dane z kopii.';
    toast('Przywrócono dane z kopii.');
  }, 'Dane spoza kopii zostaną usunięte. Na pewno?');
  stan.replaceChildren(h('span', { text: `Kopia z ${kiedyKopii(k.kiedy)}: ${dane.daily_entries.length} wpisów, ${dane.symptom_episodes.length} dolegliwości, ${dane.goals?.length ?? 0} celów, ${dane.habits?.length ?? 0} nawyków, ${dane.books?.length ?? 0} książek. ` }), przycisk);
}
