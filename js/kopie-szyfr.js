// @ts-check
/**
 * Szyfrowanie kopii zapasowych na urządzeniu (Web Crypto, bez bibliotek).
 * Klucz: PBKDF2-HMAC-SHA256 z hasła kopii, 600 000 iteracji (zalecenie OWASP, Password Storage Cheat Sheet, 2023), sól 16 B.
 * Szyfr: AES-256-GCM, losowy IV 12 B dla każdej kopii. Treść: JSON kopii, skompresowany gzipem, jeśli przeglądarka umie.
 * Format pliku: „MRK1” | długość nagłówka (uint32, big-endian) | nagłówek JSON (jawny: format, parametry, data) | szyfrogram.
 */

const MAGIA = 'MRK1';
export const ITERACJE = 600_000;

/** @param {Uint8Array} b */
const doB64 = (b) => btoa(String.fromCharCode(...b));
/** @param {string} s */
const zB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Losowa sól do nowego hasła kopii. */
export const nowaSol = () => doB64(crypto.getRandomValues(new Uint8Array(16)));

/**
 * Klucz AES-GCM z hasła (nieeksportowalny: można go zapisać w IndexedDB, ale nie da się z niego odczytać bajtów).
 * @param {string} haslo @param {string} solB64 @param {number} [iteracje]
 */
export async function kluczZHasla(haslo, solB64, iteracje = ITERACJE) {
  const baza = await crypto.subtle.importKey('raw', new TextEncoder().encode(haslo), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: zB64(solB64), iterations: iteracje },
    baza, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** @param {Uint8Array} dane @param {'gzip'} format @param {boolean} kompresja */
async function przetworz(dane, format, kompresja) {
  const S = kompresja ? /** @type {any} */ (globalThis).CompressionStream : /** @type {any} */ (globalThis).DecompressionStream;
  const strumien = new Blob([/** @type {BlobPart} */ (/** @type {unknown} */ (dane))]).stream().pipeThrough(new S(format));
  return new Uint8Array(await new Response(strumien).arrayBuffer());
}
const moznaKompresowac = () => typeof (/** @type {any} */ (globalThis).CompressionStream) === 'function';

/**
 * Szyfruje obiekt kopii.
 * @param {any} obiekt @param {CryptoKey} klucz @param {string} solB64 @param {{ iteracje?: number, kiedy?: Date }} [o]
 * @returns {Promise<Uint8Array>}
 */
export async function zaszyfrujKopie(obiekt, klucz, solB64, { iteracje = ITERACJE, kiedy = new Date() } = {}) {
  let tresc = new TextEncoder().encode(JSON.stringify(obiekt));
  const gzip = moznaKompresowac();
  if (gzip) tresc = await przetworz(tresc, 'gzip', true);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const naglowek = { format: 'moj-rok-kopia', wersja: 1, kdf: 'PBKDF2-SHA256', iteracje, sol: solB64, szyfr: 'AES-256-GCM', iv: doB64(iv), gzip, utworzono: kiedy.toISOString() };
  const naglowekB = new TextEncoder().encode(JSON.stringify(naglowek));
  const szyfrogram = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: naglowekB }, klucz, tresc));
  const wynik = new Uint8Array(4 + 4 + naglowekB.length + szyfrogram.length);
  wynik.set(new TextEncoder().encode(MAGIA), 0);
  new DataView(wynik.buffer).setUint32(4, naglowekB.length);
  wynik.set(naglowekB, 8);
  wynik.set(szyfrogram, 8 + naglowekB.length);
  return wynik;
}

/**
 * Czyta jawny nagłówek pliku kopii (bez hasła).
 * @param {Uint8Array} plik
 */
export function naglowekKopii(plik) {
  if (plik.length < 8 || new TextDecoder().decode(plik.subarray(0, 4)) !== MAGIA) throw new Error('To nie jest plik kopii Mój rok.');
  const dl = new DataView(plik.buffer, plik.byteOffset, plik.byteLength).getUint32(4);
  const surowy = plik.subarray(8, 8 + dl);
  return { naglowek: JSON.parse(new TextDecoder().decode(surowy)), surowy, szyfrogram: plik.subarray(8 + dl) };
}

/**
 * Odszyfrowuje kopię. Nagłówek jest uwierzytelniony (AAD), więc jego zmiana też kończy się błędem.
 * @param {Uint8Array} plik @param {CryptoKey|string} kluczAlboHaslo
 */
export async function odszyfrujKopie(plik, kluczAlboHaslo) {
  const { naglowek, surowy, szyfrogram } = naglowekKopii(plik);
  const klucz = typeof kluczAlboHaslo === 'string' ? await kluczZHasla(kluczAlboHaslo, naglowek.sol, naglowek.iteracje) : kluczAlboHaslo;
  let tresc;
  try {
    tresc = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: zB64(naglowek.iv), additionalData: /** @type {BufferSource} */ (/** @type {unknown} */ (surowy)) }, klucz, /** @type {BufferSource} */ (/** @type {unknown} */ (szyfrogram))));
  } catch {
    throw new Error('Złe hasło kopii albo uszkodzony plik.');
  }
  if (naglowek.gzip) tresc = await przetworz(tresc, 'gzip', false);
  return { naglowek, obiekt: JSON.parse(new TextDecoder().decode(tresc)) };
}
