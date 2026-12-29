// @ts-check
/**
 * Formy zależne od płci (0.27.0). Płeć z ankiety „O Tobie” (ustawienia konta, synchronizowane).
 * Bez odpowiedzi: forma neutralna. Większość tekstów jest napisana neutralnie — tu tylko te, których nie da się ładnie.
 */
import { ustawienia } from './tryb.js';

/** @returns {'k'|'m'|null} */
export const plec = () => ustawienia().osoba?.plec ?? null;

/**
 * Forma według płci. @param {string} kobieta @param {string} mezczyzna @param {string} [neutralna] domyślnie „kobieta/mężczyzna”
 */
export function wg(kobieta, mezczyzna, neutralna) {
  const p = plec();
  return p === 'k' ? kobieta : p === 'm' ? mezczyzna : neutralna ?? `${kobieta}/${mezczyzna}`;
}

/** Treść tylko dla jednej płci (np. pytanie o ciążę): widoczna, gdy płeć pasuje albo nie jest podana. @param {'k'|'m'|undefined} dla */
export const dlaMnie = (dla) => !dla || !plec() || plec() === dla;
