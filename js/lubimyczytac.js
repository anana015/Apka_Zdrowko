// @ts-check
/**
 * Książki a Lubimyczytać i zdjęcia okładek (0.19.1): pobieranie danych z linku przez funkcję Supabase
 * „ksiazka-z-linku”, wysyłanie i usuwanie okładek, kolor grzbietu z okładki. Wspólne dla okna książki i otwartej książki.
 */
import * as db from './db.js';
import { uuid } from './utils.js';
import { klient, biezacyUzytkownik, skonfigurowano } from './auth.js';
import { przygotujZdjecie } from './tablica.js';

export const zalogowany = () => Boolean(skonfigurowano && klient && biezacyUzytkownik());

/** Średni kolor zdjęcia okładki (do grzbietu na półce): #rrggbb. @param {Blob} blob */
export async function kolorZdjecia(blob) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = 24; c.height = 36;
  const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  ctx.drawImage(bmp, 0, 0, 24, 36);
  const d = ctx.getImageData(0, 0, 24, 36).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const jasn = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (jasn > 235 || jasn < 18) continue; // pomijamy białe tło i czerń
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  if (!n) return null;
  return `#${[r, g, b].map((x) => Math.round(x / n).toString(16).padStart(2, '0')).join('')}`;
}

/** Wysyła okładkę do prywatnego bucketu (ten sam co tablica marzeń) i zapamiętuje na urządzeniu. @param {Blob} blob */
export async function wyslijOkladke(blob) {
  const u = biezacyUzytkownik();
  if (!zalogowany() || !u || !navigator.onLine) throw new Error('Do dodania okładki potrzebne jest połączenie z internetem i zalogowanie.');
  const sciezka = `${u.id}/okladka-${uuid()}.jpg`;
  const { error } = await klient.storage.from('tablica').upload(sciezka, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(/bucket|not found/i.test(error.message) ? 'Brak miejsca na zdjęcia w bazie. Administrator musi uruchomić migrację 0014_storage_tablica.sql.' : `Nie udało się wysłać okładki: ${error.message}`);
  await db.zapiszObraz(sciezka, blob);
  return sciezka;
}

/** Usuwa okładkę z bucketu i z urządzenia (cicho). @param {string|null|undefined} sciezka */
export async function usunOkladke(sciezka) {
  if (!sciezka) return;
  if (zalogowany()) await klient.storage.from('tablica').remove([sciezka]).catch(() => {});
  await db.usunObraz(sciezka).catch(() => {});
}

/**
 * Dane z linku do Lubimyczytać przez funkcję Supabase „ksiazka-z-linku”.
 * @param {string} url
 * @returns {Promise<{ tytul: string, autor: string|null, strony: number|null, opis: string|null, url: string, zrodlo?: string, uwaga?: string|null, okladka: { mime: string, base64: string }|null }>}
 */
export async function daneZLinku(url) {
  if (!zalogowany() || !navigator.onLine) throw new Error('Do pobrania danych potrzebne jest połączenie z internetem i zalogowanie.');
  const { data, error } = await klient.functions.invoke('ksiazka-z-linku', { body: { url } });
  if (error) {
    const tresc = await error.context?.json?.().catch(() => null);
    if (tresc?.blad) throw new Error(tresc.blad);
    throw new Error(/not found|404|Failed to send/i.test(String(error.message)) ? 'Funkcja „ksiazka-z-linku” nie jest jeszcze wdrożona w Supabase (instrukcja w docs/CHANGELOG.md, wersja 0.19.0).' : `Nie udało się pobrać danych: ${error.message}`);
  }
  return data;
}


/** Czy to link do książki w Lubimyczytać. @param {string} url */
export const linkLubimy = (url) => /^https:\/\/(www\.)?lubimyczytac\.pl\/ksiazka\//.test(url.trim());

/** Okładka z odpowiedzi funkcji jako zmniejszony JPEG. @param {{ mime: string, base64: string }} o */
export async function okladkaZDanych(o) {
  const bajty = Uint8Array.from(atob(o.base64), (c) => c.charCodeAt(0));
  return przygotujZdjecie(new File([bajty], 'okladka', { type: o.mime }));
}

/**
 * Uzupełnia istniejącą książkę danymi z linku: link i opis zawsze, autor i liczba stron tylko gdy puste,
 * okładka tylko gdy jej nie ma. Zwraca zapisaną książkę i opis tego, co dodano.
 * @param {any} k @param {string} url
 */
export async function uzupelnijZLinku(k, url) {
  const d = await daneZLinku(url);
  const zmiany = /** @type {Record<string, any>} */ ({ url: d.url ?? url });
  /** @type {string[]} */ const co = [];
  if (d.opis) { zmiany.description = d.opis; co.push('opis'); }
  if (!k.author && d.autor) { zmiany.author = d.autor; co.push('autor'); }
  if (!k.pages_total && d.strony) { zmiany.pages_total = d.strony; co.push('liczba stron'); }
  if (!k.cover_path && d.okladka?.base64) {
    const blob = await okladkaZDanych(d.okladka);
    zmiany.cover_path = await wyslijOkladke(blob);
    zmiany.color = (await kolorZdjecia(blob).catch(() => null)) ?? k.color;
    co.push('okładka');
  }
  const zapisana = await db.zapisz('books', { ...k, ...zmiany });
  return { ksiazka: zapisana, co, uwaga: d.uwaga ?? null };
}
