// @ts-check
/**
 * Lokalna baza (IndexedDB). Nazwy tabel i pól jak w schemacie PostgreSQL (sekcja 7),
 * żeby synchronizacja z Supabase była prostym przepisaniem rekordów.
 * Każdy zapis trafia też do kolejki „outbox” (jeden wpis na rekord), którą w etapie 0
 * odczyta moduł synchronizacji. Identyfikatory to UUID z klienta, więc ponowienie nie tworzy duplikatów.
 */
import { uuid } from './utils.js';

const NAZWA_BAZY = 'dziennik-zdrowia';
const WERSJA_BAZY = 8;

export const TABELE = /** @type {const} */ (['daily_entries', 'symptom_episodes', 'medications', 'medication_intakes', 'lab_results', 'documents',
  'goals', 'milestones', 'projects', 'habits', 'habit_logs', 'tasks', 'reviews', 'books', 'vision_items', 'book_quotes', 'gratitude_entries', 'weight_entries']);
/** @typedef {typeof TABELE[number]} Tabela */

/** Zdarzenie „zmiana” po każdym zapisie lub usunięciu. */
export const zdarzenia = new EventTarget();

/** @type {Promise<IDBDatabase>|null} */
let polaczenie = null;

export function otworz() {
  polaczenie ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAZWA_BAZY, WERSJA_BAZY);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      if (e.oldVersion < 8) {
        // 0.27.0: masa ciała.
        db.createObjectStore('weight_entries', { keyPath: 'id' });
      }
      if (e.oldVersion < 7) {
        // 0.25.0: Dziennik wdzięczności.
        db.createObjectStore('gratitude_entries', { keyPath: 'id' });
      }
      if (e.oldVersion < 6) {
        // 0.22.0: cytaty z książek.
        db.createObjectStore('book_quotes', { keyPath: 'id' });
      }
      if (e.oldVersion < 5) {
        // 0.17.0: tablica marzeń (opisy synchronizowane) i lokalna pamięć podręczna zdjęć (tylko na urządzeniu).
        db.createObjectStore('vision_items', { keyPath: 'id' });
        db.createObjectStore('obrazy', { keyPath: 'sciezka' });
      }
      if (e.oldVersion < 4) {
        // 0.16.0: półka z książkami (koło życia trafia do reviews).
        db.createObjectStore('books', { keyPath: 'id' });
      }
      if (e.oldVersion < 3) {
        // 0.15.0: zadania i przeglądy.
        db.createObjectStore('tasks', { keyPath: 'id' }).createIndex('due_date', 'due_date');
        db.createObjectStore('reviews', { keyPath: 'id' });
      }
      if (e.oldVersion < 2) {
        // 0.13.0: cele i nawyki. Każdy magazyn tworzony osobno, więc aktualizacja z wersji 1 zachowuje dane zdrowotne.
        db.createObjectStore('goals', { keyPath: 'id' }).createIndex('year', 'year');
        db.createObjectStore('milestones', { keyPath: 'id' }).createIndex('goal_id', 'goal_id');
        db.createObjectStore('projects', { keyPath: 'id' });
        db.createObjectStore('habits', { keyPath: 'id' });
        db.createObjectStore('habit_logs', { keyPath: 'id' }).createIndex('log_date', 'log_date');
      }
      if (e.oldVersion >= 1) return;
      db.createObjectStore('daily_entries', { keyPath: 'id' }).createIndex('entry_date', 'entry_date', { unique: true });
      db.createObjectStore('symptom_episodes', { keyPath: 'id' }).createIndex('started_at', 'started_at');
      db.createObjectStore('medications', { keyPath: 'id' });
      const mi = db.createObjectStore('medication_intakes', { keyPath: 'id' });
      mi.createIndex('taken_at', 'taken_at');
      mi.createIndex('medication_id', 'medication_id');
      mi.createIndex('episode_id', 'episode_id');
      db.createObjectStore('lab_results', { keyPath: 'id' }).createIndex('test_name', 'test_name');
      db.createObjectStore('documents', { keyPath: 'id' });
      db.createObjectStore('meta', { keyPath: 'klucz' });
      db.createObjectStore('outbox', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      // Nowsza wersja w innej karcie: zamykamy połączenie, żeby jej nie blokować.
      req.result.onversionchange = () => { req.result.close(); polaczenie = null; };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Baza jest otwarta w innej karcie w starszej wersji. Zamknij inne karty aplikacji.'));
  });
  return polaczenie;
}

/**
 * @template T
 * @param {string[]} magazyny @param {IDBTransactionMode} tryb
 * @param {(tx: IDBTransaction) => T} fn
 * @returns {Promise<T>}
 */
async function transakcja(magazyny, tryb, fn) {
  const db = await otworz();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(magazyny, tryb);
    /** @type {T} */ let wynik;
    try { wynik = fn(tx); } catch (e) { tx.abort(); reject(e); return; }
    tx.oncomplete = () => resolve(wynik);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transakcja przerwana'));
  });
}

/** @param {IDBRequest} req @returns {Promise<any>} */
const obietnica = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

/** @param {Tabela} tabela @returns {Promise<any[]>} */
export async function wszystkie(tabela) {
  const db = await otworz();
  return obietnica(db.transaction(tabela).objectStore(tabela).getAll());
}

/** @param {Tabela} tabela @param {string} id */
export async function pobierz(tabela, id) {
  const db = await otworz();
  return obietnica(db.transaction(tabela).objectStore(tabela).get(id));
}

/** Wpis dzienny dla daty (unikalny). @param {string} data */
export async function wpisZDnia(data) {
  const db = await otworz();
  return obietnica(db.transaction('daily_entries').objectStore('daily_entries').index('entry_date').get(data));
}

/** @param {IDBTransaction} tx @param {string} tabela @param {string} id @param {'upsert'|'delete'} operacja @param {string} kiedy */
function doKolejki(tx, tabela, id, operacja, kiedy) {
  tx.objectStore('outbox').put({ id: `${tabela}:${id}`, tabela, rekord_id: id, operacja, kiedy });
}

/** @param {string} tabela */
function powiadom(tabela) {
  zdarzenia.dispatchEvent(new CustomEvent('zmiana', { detail: { tabela } }));
}

/**
 * Zapis (wstawienie lub aktualizacja). Uzupełnia id, created_at, updated_at.
 * @param {Tabela} tabela @param {Record<string, any>} rekord
 * @returns {Promise<Record<string, any>>}
 */
export async function zapisz(tabela, rekord) {
  const teraz = new Date().toISOString();
  const r = { ...rekord, id: rekord.id ?? uuid(), created_at: rekord.created_at ?? teraz, updated_at: teraz };
  await transakcja([tabela, 'outbox'], 'readwrite', (tx) => {
    tx.objectStore(tabela).put(r);
    doKolejki(tx, tabela, r.id, 'upsert', teraz);
  });
  powiadom(tabela);
  return r;
}

/** Reguły kluczy obcych ze schematu: [tabela podrzędna, kolumna, kasuj albo odepnij]. */
const POWIAZANIA = /** @type {Record<string, [Tabela, string, 'kasuj'|'odepnij'][]>} */ ({
  medications: [['medication_intakes', 'medication_id', 'kasuj']],
  symptom_episodes: [['medication_intakes', 'episode_id', 'odepnij']],
  goals: [['milestones', 'goal_id', 'kasuj'], ['habits', 'goal_id', 'odepnij'], ['projects', 'goal_id', 'odepnij'], ['tasks', 'goal_id', 'odepnij']],
  habits: [['habit_logs', 'habit_id', 'kasuj']],
});

/**
 * Usunięcie z odwzorowaniem reguł kluczy obcych (on delete cascade / set null), jak w bazie.
 * @param {Tabela} tabela @param {string} id
 */
export async function usun(tabela, id) {
  const teraz = new Date().toISOString();
  const reguly = POWIAZANIA[tabela] ?? [];
  const powiazane = await Promise.all(reguly.map(async ([t, kol]) => (await wszystkie(t)).filter((r) => r[kol] === id)));
  await transakcja([tabela, ...reguly.map(([t]) => t), 'outbox'], 'readwrite', (tx) => {
    tx.objectStore(tabela).delete(id);
    doKolejki(tx, tabela, id, 'delete', teraz);
    reguly.forEach(([t, kol, tryb], i) => {
      for (const r of powiazane[i]) {
        if (tryb === 'kasuj') { tx.objectStore(t).delete(r.id); doKolejki(tx, t, r.id, 'delete', teraz); continue; }
        tx.objectStore(t).put({ ...r, [kol]: null, updated_at: teraz });
        doKolejki(tx, t, r.id, 'upsert', teraz);
      }
    });
  });
  powiadom(tabela);
}

/**
 * Usunięcie z możliwością cofnięcia (0.26.0): zapamiętuje rekordy razem z powiązanymi (logi, kamienie, przypięcia),
 * usuwa je i zwraca funkcję, która wstawia je z powrotem (z nowym updated_at, więc trafią też na serwer).
 * @param {[Tabela, string][]} lista pary [tabela, id] — usuwane po kolei
 * @returns {Promise<() => Promise<void>>}
 */
export async function usunZCofnieciem(lista) {
  /** @type {[Tabela, Record<string, any>][]} */ const kopia = [];
  for (const [tabela, id] of lista) {
    const r = await pobierz(tabela, id);
    if (!r) continue;
    kopia.push([tabela, r]);
    for (const [t, kol] of POWIAZANIA[tabela] ?? []) {
      for (const p of (await wszystkie(t)).filter((x) => x[kol] === id)) kopia.push([t, p]);
    }
  }
  for (const [tabela, id] of lista) await usun(tabela, id);
  return async () => {
    const teraz = new Date().toISOString();
    const tabele = [...new Set(kopia.map(([t]) => t))];
    await transakcja([...tabele, 'outbox'], 'readwrite', (tx) => {
      for (const [t, r] of kopia) { tx.objectStore(t).put({ ...r, updated_at: teraz }); doKolejki(tx, t, r.id, 'upsert', teraz); }
    });
    tabele.forEach(powiadom);
  };
}

/** Dane celów i nawyków (ekrany Nawyki, Rok, Dziś). */
export async function wczytajPostepy() {
  const [wpisy, nawyki, logi, cele, kamienie, projekty, zadania, przeglady, epizody, ksiazki, cytaty, wdziecznosc] = await Promise.all([
    wszystkie('daily_entries'), wszystkie('habits'), wszystkie('habit_logs'), wszystkie('goals'), wszystkie('milestones'), wszystkie('projects'),
    wszystkie('tasks'), wszystkie('reviews'), wszystkie('symptom_episodes'), wszystkie('books'), wszystkie('book_quotes'), wszystkie('gratitude_entries'),
  ]);
  return { wpisy, nawyki, logi, cele, kamienie, projekty, zadania, przeglady, epizody, ksiazki, cytaty, wdziecznosc };
}

/** Wszystkie dane potrzebne widokom. */
export async function wczytajWszystko() {
  const [wpisy, epizody, leki, przyjecia, wyniki] = await Promise.all([
    wszystkie('daily_entries'), wszystkie('symptom_episodes'), wszystkie('medications'),
    wszystkie('medication_intakes'), wszystkie('lab_results'),
  ]);
  return { wpisy, epizody, leki, przyjecia, wyniki };
}

/** @param {string} klucz @param {any} [domyslna] */
export async function meta(klucz, domyslna = null) {
  const db = await otworz();
  const r = await obietnica(db.transaction('meta').objectStore('meta').get(klucz));
  return r ? r.wartosc : domyslna;
}

/** @param {string} klucz @param {any} wartosc */
export async function ustawMeta(klucz, wartosc) {
  await transakcja(['meta'], 'readwrite', (tx) => { tx.objectStore('meta').put({ klucz, wartosc }); });
  powiadom('meta');
}

/** Zapis pomocniczy bez zdarzenia „zmiana” (szkic formularza). null usuwa klucz. @param {string} klucz @param {any} wartosc */
export async function ustawMetaCicho(klucz, wartosc) {
  await transakcja(['meta'], 'readwrite', (tx) => {
    if (wartosc == null) tx.objectStore('meta').delete(klucz);
    else tx.objectStore('meta').put({ klucz, wartosc });
  });
}

/** Liczba zmian czekających na synchronizację. */
export async function liczbaOczekujacych() {
  const db = await otworz();
  return obietnica(db.transaction('outbox').objectStore('outbox').count());
}

/**
 * Zastępuje wszystkie dane (import kopii, dane przykładowe). Meta (profil, zgoda) zostaje,
 * chyba że podano nowe wartości.
 * @param {Record<string, any[]>} dane @param {Record<string, any>} [nowaMeta]
 * @param {readonly string[]} [tylko] zastępowane tabele (domyślnie wszystkie); pozostałe zostają bez zmian
 * @param {{ usunNaSerwerze?: boolean }} [o] przy wczytaniu kopii: rekordy, których nie ma w kopii, są usuwane także
 *   z serwera (0.18.0; wcześniej wracały przy synchronizacji). Wpis dzienny z tej samej daty przejmuje id istniejącego,
 *   żeby nie skończyło się zapisem i od razu usunięciem tego samego wiersza na serwerze.
 */
export async function zastapWszystko(dane, nowaMeta = {}, tylko = TABELE, { usunNaSerwerze = false } = {}) {
  const teraz = new Date().toISOString();
  /** @type {Record<string, any[]>} */ const przed = {};
  if (usunNaSerwerze) for (const t of TABELE) if (tylko.includes(t)) przed[t] = await wszystkie(t);
  /** @type {Record<string, any[]>} */ const nowe = { ...dane };
  if (usunNaSerwerze && nowe.daily_entries && przed.daily_entries) {
    const idDnia = new Map(przed.daily_entries.map((w) => [w.entry_date, w.id]));
    nowe.daily_entries = nowe.daily_entries.map((w) => ({ ...w, id: idDnia.get(w.entry_date) ?? w.id }));
  }
  await transakcja([...TABELE, 'outbox', 'meta'], 'readwrite', (tx) => {
    for (const t of TABELE) {
      if (!tylko.includes(t)) continue;
      tx.objectStore(t).clear();
      const zostaja = new Set((nowe[t] ?? []).map((r) => r.id));
      for (const stary of przed[t] ?? []) if (!zostaja.has(stary.id)) doKolejki(tx, t, stary.id, 'delete', teraz);
      for (const r of nowe[t] ?? []) {
        tx.objectStore(t).put({ ...r, created_at: r.created_at ?? teraz, updated_at: r.updated_at ?? teraz });
        doKolejki(tx, t, r.id, 'upsert', teraz);
      }
    }
    tx.objectStore('meta').delete(IDBKeyRange.bound('szkic:', 'szkic:\uffff')); // niezapisane szkice dotyczyły starych danych (albo innej osoby)
    for (const [klucz, wartosc] of Object.entries(nowaMeta)) tx.objectStore('meta').put({ klucz, wartosc });
  });
  powiadom('*');
}

/** Usuwa wszystkie dane z urządzenia, łącznie z profilem i zgodą. */
export async function wyczyscWszystko() {
  await transakcja([...TABELE, 'outbox', 'meta', 'obrazy'], 'readwrite', (tx) => {
    for (const t of [...TABELE, 'outbox', 'meta', 'obrazy']) tx.objectStore(t).clear();
  });
  powiadom('*');
}

// ---------- Synchronizacja (używane przez js/synchronizacja.js) ----------

/** Wpisy kolejki zmian czekających na wysłanie. @returns {Promise<{id: string, tabela: Tabela, rekord_id: string, operacja: 'upsert'|'delete', kiedy: string}[]>} */
export async function kolejka() {
  const db = await otworz();
  return obietnica(db.transaction('outbox').objectStore('outbox').getAll());
}

/** @param {string} id */
export async function usunZKolejki(id) {
  await transakcja(['outbox'], 'readwrite', (tx) => { tx.objectStore('outbox').delete(id); });
}

export async function wyczyscKolejke() {
  await transakcja(['outbox'], 'readwrite', (tx) => { tx.objectStore('outbox').clear(); });
  powiadom('outbox');
}

/**
 * Zapis rekordów pobranych z serwera — bez dopisywania do kolejki (to już są dane serwera).
 * Kolejkę czytamy w tej samej transakcji: wpis zapisany na telefonie w czasie pobierania nie może zostać
 * nadpisany ani usunięty jako „nieobecny na serwerze”.
 * @param {Tabela} tabela @param {Record<string, any>[]} rekordy @param {string[]} [doUsuniecia]
 */
export async function zapiszZSerwera(tabela, rekordy, doUsuniecia = []) {
  if (!rekordy.length && !doUsuniecia.length) return;
  await transakcja([tabela, 'outbox'], 'readwrite', (tx) => {
    const s = tx.objectStore(tabela);
    const kolejka = tx.objectStore('outbox').getAllKeys();
    kolejka.onsuccess = () => {
      const czeka = new Set(kolejka.result.map(String));
      for (const id of doUsuniecia) if (!czeka.has(`${tabela}:${id}`)) s.delete(id);
      for (const r of rekordy) {
        if (czeka.has(`${tabela}:${r.id}`)) continue;
        const { user_id, ...bezUzytkownika } = r;
        const zapis = s.put(bezUzytkownika);
        // Ten sam dzień wpisano właśnie na telefonie (unikalna data): zostaje wersja lokalna, scali ją następna wysyłka.
        zapis.onerror = (e) => { if (zapis.error?.name === 'ConstraintError') { e.preventDefault(); e.stopPropagation(); } };
      }
    };
  });
  powiadom(tabela);
}

/**
 * Po udanym wysłaniu: usuwa wpis z kolejki i zapisuje wersję z serwera — ale tylko jeśli w międzyczasie
 * nikt nie zmienił rekordu ponownie (wtedy zostaje w kolejce i pójdzie w następnej synchronizacji).
 * @param {Tabela} tabela @param {string} idKolejki @param {string} kiedy @param {Record<string, any>|null} rekord @param {string|null} [staryId]
 */
export async function zatwierdzWyslanie(tabela, idKolejki, kiedy, rekord, staryId = null) {
  await transakcja([tabela, 'outbox'], 'readwrite', (tx) => {
    const req = tx.objectStore('outbox').get(idKolejki);
    req.onsuccess = () => {
      if (req.result && req.result.kiedy !== kiedy) return;
      tx.objectStore('outbox').delete(idKolejki);
      if (staryId) tx.objectStore(tabela).delete(staryId);
      if (rekord) {
        const { user_id, ...r } = rekord;
        tx.objectStore(tabela).put(r);
      }
    };
  });
}

/** Zdjęcie z pamięci podręcznej urządzenia (tablica marzeń). @param {string} sciezka @returns {Promise<Blob|null>} */
export async function obraz(sciezka) {
  const db = await otworz();
  const r = await obietnica(db.transaction('obrazy').objectStore('obrazy').get(sciezka));
  return r?.blob ?? null;
}

/** Zapis zdjęcia w pamięci podręcznej (bez synchronizacji). @param {string} sciezka @param {Blob} blob */
export async function zapiszObraz(sciezka, blob) {
  const db = await otworz();
  const tx = db.transaction('obrazy', 'readwrite');
  tx.objectStore('obrazy').put({ sciezka, blob });
  await new Promise((ok, zle) => { tx.oncomplete = () => ok(undefined); tx.onerror = () => zle(tx.error); });
}

/** Usuwa zdjęcie z pamięci podręcznej. @param {string} sciezka */
export async function usunObraz(sciezka) {
  const db = await otworz();
  const tx = db.transaction('obrazy', 'readwrite');
  tx.objectStore('obrazy').delete(sciezka);
  await new Promise((ok) => { tx.oncomplete = () => ok(undefined); tx.onerror = () => ok(undefined); });
}
