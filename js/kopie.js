// @ts-check
/**
 * Automatyczne, szyfrowane kopie zapasowe w koncie (0.18.0): raz w tygodniu przy otwartej aplikacji, w prywatnym
 * buckecie „kopie”. Po wysłaniu kopia jest pobierana z powrotem i odszyfrowywana (próba odtworzenia). Trzymamy 8 ostatnich.
 * Klucz z hasła kopii jest zapamiętany na urządzeniu jako nieeksportowalny CryptoKey; samo hasło nie jest nigdzie zapisywane.
 */
import * as db from './db.js';
import { klient, biezacyUzytkownik, skonfigurowano } from './auth.js';
import { zbudujEksport, sprawdzImport, TABELE_EKSPORTU } from './eksport.js';
import { zaszyfrujKopie, odszyfrujKopie, kluczZHasla, nowaSol, naglowekKopii, ITERACJE } from './kopie-szyfr.js';
import { pobierzTagi } from './tagi.js';

const BUCKET = 'kopie';
export const ILE_KOPII = 8;
const CO_ILE_DNI = 7;
export const MIN_HASLO = 10;

const gotowe = () => Boolean(skonfigurowano && klient && biezacyUzytkownik());

/** Stan kopii na tym urządzeniu. */
export async function stanKopii() {
  const klucz = await db.meta('kopieKlucz', null);
  const sol = await db.meta('kopieSol', null);
  const ostatnia = await db.meta('kopieOstatnia', null);
  return { wlaczone: Boolean(klucz && sol), ostatnia, klucz: /** @type {CryptoKey|null} */ (klucz), sol: /** @type {string|null} */ (sol) };
}

/**
 * Włącza kopie: wyprowadza klucz z hasła i zapamiętuje go na urządzeniu (bez hasła).
 * @param {string} haslo @param {string|null} [sol] sól z istniejących kopii (to samo hasło na nowym urządzeniu)
 */
export async function wlaczKopie(haslo, sol = null) {
  if (haslo.length < MIN_HASLO) throw new Error(`Hasło kopii musi mieć co najmniej ${MIN_HASLO} znaków.`);
  const s = sol ?? nowaSol();
  const klucz = await kluczZHasla(haslo, s);
  try {
    await db.ustawMetaCicho('kopieKlucz', klucz);
  } catch {
    throw new Error('Ta przeglądarka nie pozwala zapamiętać klucza. Kopie trzeba będzie robić ręcznie.');
  }
  await db.ustawMetaCicho('kopieSol', s);
}

/** Wyłącza kopie na tym urządzeniu (zapomina klucz). Kopie w koncie zostają. */
export async function wylaczKopie() {
  await db.ustawMetaCicho('kopieKlucz', null);
  await db.ustawMetaCicho('kopieSol', null);
}

/** Pełny obiekt kopii (te same dane co plik JSON). */
async function daneKopii() {
  /** @type {Record<string, any[]>} */ const dane = {};
  for (const t of TABELE_EKSPORTU) dane[t] = await db.wszystkie(t);
  const meta = { profil: await db.meta('profil', {}), tagi: await pobierzTagi(), motyw: await db.meta('motyw', 'system') };
  return zbudujEksport(dane, meta);
}

/** Lista kopii w koncie, od najnowszej. */
export async function listaKopii() {
  const u = biezacyUzytkownik();
  if (!gotowe() || !u) return [];
  const { data, error } = await klient.storage.from(BUCKET).list(u.id, { limit: 100, sortBy: { column: 'name', order: 'desc' } });
  if (error) throw error;
  return (data ?? []).filter((/** @type {any} */ f) => /^kopia-\d{8}-\d{6}\.mrk$/.test(f.name))
    .sort((/** @type {any} */ a, /** @type {any} */ b) => b.name.localeCompare(a.name))
    .map((/** @type {any} */ f) => ({ nazwa: f.name, sciezka: `${u.id}/${f.name}`, rozmiar: f.metadata?.size ?? null, kiedy: zNazwy(f.name) }));
}

/** Data z nazwy pliku kopii. @param {string} nazwa */
const zNazwy = (nazwa) => {
  const m = /kopia-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(nazwa);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])).toISOString() : null;
};

/** @param {string} sciezka */
async function pobierzPlikKopii(sciezka) {
  const { data, error } = await klient.storage.from(BUCKET).download(sciezka);
  if (error) throw error;
  return new Uint8Array(await data.arrayBuffer());
}

/**
 * Robi kopię teraz: szyfruje, wysyła, pobiera z powrotem i odszyfrowuje (próba odtworzenia), usuwa najstarsze ponad 8.
 * @returns {Promise<{ sciezka: string, rozmiar: number, rekordy: number }>}
 */
export async function zrobKopie() {
  const u = biezacyUzytkownik();
  if (!gotowe() || !u) throw new Error('Do kopii w koncie trzeba być zalogowanym.');
  if (!navigator.onLine) throw new Error('Brak internetu.');
  const { klucz, sol } = await stanKopii();
  if (!klucz || !sol) throw new Error('Najpierw ustaw hasło kopii.');
  const obiekt = await daneKopii();
  const kiedy = new Date();
  const plik = await zaszyfrujKopie(obiekt, klucz, sol, { kiedy, iteracje: ITERACJE });
  const znacznik = kiedy.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const sciezka = `${u.id}/kopia-${znacznik}.mrk`;
  const { error } = await klient.storage.from(BUCKET).upload(sciezka, plik.buffer.slice(plik.byteOffset, plik.byteOffset + plik.byteLength), { contentType: 'application/octet-stream', upsert: true });
  if (error) {
    throw new Error(/bucket|not found/i.test(error.message) ? 'Brak miejsca na kopie w bazie. Administrator musi uruchomić migrację 0015_storage_kopie.sql.' : `Nie udało się wysłać kopii: ${error.message}`);
  }
  // Próba odtworzenia: pobranie, odszyfrowanie i sprawdzenie zawartości jak przy imporcie.
  const { obiekt: odtworzony } = await odszyfrujKopie(await pobierzPlikKopii(sciezka), klucz);
  const spr = sprawdzImport(odtworzony);
  const rekordy = TABELE_EKSPORTU.reduce((s, t) => s + (obiekt.dane[t]?.length ?? 0), 0);
  const odtworzone = 'blad' in spr ? -1 : TABELE_EKSPORTU.reduce((s, t) => s + (spr.dane[t]?.length ?? 0), 0);
  if (odtworzone !== rekordy) throw new Error('Kopia wysłana, ale próba odtworzenia się nie udała. Spróbuj ponownie.');
  await db.ustawMetaCicho('kopieOstatnia', { kiedy: kiedy.toISOString(), rozmiar: plik.length, rekordy, sprawdzona: true });
  // Rotacja.
  const lista = await listaKopii();
  const stare = lista.slice(ILE_KOPII).map((k) => k.sciezka);
  if (stare.length) await klient.storage.from(BUCKET).remove(stare);
  return { sciezka, rozmiar: plik.length, rekordy };
}

/** Kopia automatyczna, jeśli od ostatniej minęło 7 dni (cicho; błędy tylko w konsoli i w stanie). */
export async function kopiaJesliPotrzeba() {
  try {
    if (!gotowe() || !navigator.onLine) return false;
    const { wlaczone, ostatnia } = await stanKopii();
    if (!wlaczone) return false;
    if (ostatnia?.kiedy && Date.now() - Date.parse(ostatnia.kiedy) < CO_ILE_DNI * 864e5) return false;
    await zrobKopie();
    return true;
  } catch (e) {
    console.warn('Kopia automatyczna:', e);
    await db.ustawMetaCicho('kopieBlad', { kiedy: new Date().toISOString(), opis: /** @type {Error} */ (e)?.message ?? String(e) });
    return false;
  }
}

/**
 * Odczyt kopii do przywrócenia. Z hasłem (nowe urządzenie) albo zapamiętanym kluczem.
 * @param {string} sciezka @param {string|null} haslo
 */
export async function odczytajKopie(sciezka, haslo) {
  const plik = await pobierzPlikKopii(sciezka);
  const { klucz } = await stanKopii();
  const { naglowek, obiekt } = await odszyfrujKopie(plik, haslo ?? /** @type {CryptoKey} */ (klucz));
  const spr = sprawdzImport(obiekt);
  if ('blad' in spr) throw new Error(spr.blad);
  return { naglowek, ...spr };
}

/** Usuwa wszystkie kopie z konta (przy „Usuń moje dane z serwera”). */
export async function usunWszystkieKopie() {
  const lista = await listaKopii().catch(() => []);
  if (lista.length) await klient.storage.from(BUCKET).remove(lista.map((k) => k.sciezka));
  await db.ustawMetaCicho('kopieOstatnia', null);
}

/** Sól z nagłówka istniejącej kopii (to samo hasło na nowym urządzeniu). @param {string} sciezka */
export async function solKopii(sciezka) {
  return naglowekKopii(await pobierzPlikKopii(sciezka)).naglowek.sol;
}
