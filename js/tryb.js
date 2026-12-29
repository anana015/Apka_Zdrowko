// @ts-check
/**
 * Co śledzę (0.21.0): działy aplikacji i elementy wpisu dnia, wybierane na starcie i w Ustawieniach.
 * Wybór jest zapisany na koncie (profiles.preferences, migracja 0018) i obowiązuje na wszystkich urządzeniach.
 * Wyłączony dział znika z menu i ekranu Dziś; dane zostają i wracają po ponownym włączeniu.
 * Klasa `bez-planu` (wszystkie działy planu wyłączone) zostaje dla zgodności z resztą kodu.
 */
import * as db from './db.js';

export const DZIALY = Object.freeze([
  { id: 'zdrowie', nazwa: 'Zdrowie', ikona: '♡', opis: 'Wpis dnia: sen, samopoczucie, leki, dolegliwości i wyniki badań, z wykresami i zależnościami.' },
  { id: 'nawyki', nazwa: 'Nawyki i ogród', ikona: '🌱', opis: 'Codzienne nawyki z seriami. Każdy nawyk to roślina w Twoim ogrodzie, za postępy rośnie poziom.' },
  { id: 'tydzien', nazwa: 'Tydzień i zadania', ikona: '🗓', opis: 'Plan tygodnia, zadania na dziś i krótki przegląd tygodnia.' },
  { id: 'cele', nazwa: 'Cele roczne', ikona: '🎯', opis: '3 najważniejsze cele roku, kamienie milowe, projekty i przeglądy kwartalne.' },
  { id: 'ksiazki', nazwa: 'Książki', ikona: '📚', opis: 'Półka przeczytanych, czytane teraz, lista „Chcę przeczytać” i cel czytelniczy.' },
  { id: 'kolo', nazwa: 'Koło życia', ikona: '◔', opis: 'Co jakiś czas ocena 8 obszarów życia i małe kroki tam, gdzie chcesz zmiany.' },
  { id: 'tablica', nazwa: 'Tablica marzeń', ikona: '✨', opis: 'Zdjęcia, cytaty i słowo na rok. Codziennie jedna inspiracja na ekranie Dziś.' },
  { id: 'wdziecznosc', nazwa: 'Dziennik wdzięczności', ikona: '🙏', opis: 'Codziennie 3 rzeczy, za które czujesz wdzięczność. Z pytaniami pomocniczymi na dni bez weny.' },
]);
/** Działy planu (bez zdrowia). */
const PLAN = ['nawyki', 'tydzien', 'cele', 'ksiazki', 'kolo', 'tablica', 'wdziecznosc'];

export const ELEMENTY_ZDROWIA = Object.freeze([
  { id: 'sen', nazwa: 'Sen', opis: 'Godziny snu, jakość, wybudzenia' },
  { id: 'samopoczucie', nazwa: 'Samopoczucie', opis: 'Nastrój, energia, stres' },
  { id: 'leki', nazwa: 'Leki i suplementy', opis: 'Plan dawek, doraźne, „czy pomogło?”' },
  { id: 'dolegliwosci', nazwa: 'Dolegliwości i ból', opis: 'Bóle, infekcje, objawy' },
  { id: 'badania', nazwa: 'Wyniki badań', opis: 'Wyniki z laboratorium, dokumenty' },
  { id: 'waga', nazwa: 'Masa ciała', opis: 'Waga co jakiś czas i wykres zmian' },
  { id: 'znaczniki', nazwa: 'Znaczniki i notatka', opis: 'Np. kawa, trening, okres; notatka z dnia' },
]);

/** Ekran → dział (i element zdrowia), którego wymaga. */
const EKRAN_DZIAL = /** @type {Record<string, [string, string?]>} */ ({
  nawyki: ['nawyki'], tydzien: ['tydzien'], rok: ['cele'], ksiazki: ['ksiazki'], kolo: ['kolo'], tablica: ['tablica'],
  historia: ['zdrowie'], wykresy: ['zdrowie'], leki: ['zdrowie', 'leki'], badania: ['zdrowie', 'badania'],
});

/**
 * @typedef {{ dzialy: Record<string, boolean>, zdrowie: Record<string, boolean>, zmieniono: string|null,
 *   ankieta: string|null, samouczek: string|null, roslina: string|null, osoba: Osoba|null }} Ustawienia
 * @typedef {{ plec: 'k'|'m'|null, rokUrodzenia: number|null, wzrost: number|null, cele: string[], zapytano: string|null }} Osoba
 */

/** @returns {Ustawienia} */
export function domyslne() {
  return { dzialy: Object.fromEntries(DZIALY.map((d) => [d.id, true])), zdrowie: Object.fromEntries(ELEMENTY_ZDROWIA.map((e) => [e.id, true])), zmieniono: null, ankieta: null, samouczek: null, roslina: null, osoba: null };
}

/** Uzupełnia brakujące pola (nowe działy w kolejnych wersjach są domyślnie włączone). @param {any} u @returns {Ustawienia} */
export function normalizuj(u) {
  const d = domyslne();
  if (!u || typeof u !== 'object') return d;
  return {
    dzialy: { ...d.dzialy, ...(u.dzialy ?? {}) }, zdrowie: { ...d.zdrowie, ...(u.zdrowie ?? {}) },
    zmieniono: u.zmieniono ?? null, ankieta: u.ankieta ?? null, samouczek: u.samouczek ?? null, roslina: u.roslina ?? null,
    osoba: u.osoba && typeof u.osoba === 'object' ? { plec: ['k', 'm'].includes(u.osoba.plec) ? u.osoba.plec : null, rokUrodzenia: Number(u.osoba.rokUrodzenia) || null,
      wzrost: Number(u.osoba.wzrost) || null, cele: Array.isArray(u.osoba.cele) ? u.osoba.cele.map(String) : [], zapytano: u.osoba.zapytano ?? null } : null,
  };
}

/** @type {Ustawienia} */
let biezace = domyslne();
export const ustawienia = () => biezace;
/** @param {string} id */
export const wlaczony = (id) => biezace.dzialy[id] !== false;
/** @param {string} id */
export const elementZdrowia = (id) => wlaczony('zdrowie') && biezace.zdrowie[id] !== false;
export const bezPlanu = () => PLAN.every((id) => !wlaczony(id));
export const zdarzeniaTrybu = new EventTarget();

/** Czy ekran jest dostępny przy obecnym wyborze. @param {string} ekran */
export function ekranDostepny(ekran) {
  const w = EKRAN_DZIAL[ekran];
  if (!w) return true;
  return w[1] ? elementZdrowia(w[1]) : wlaczony(w[0]);
}

/** Klasy na body: `bez-dz-<dział>`, `bez-el-<element>`, `bez-planu`, `bez-roku`, `bez-wpisu`. */
function zastosuj(zSerwera = false) {
  const b = document.body.classList;
  for (const d of DZIALY) b.toggle(`bez-dz-${d.id}`, !wlaczony(d.id));
  for (const e of ELEMENTY_ZDROWIA) b.toggle(`bez-el-${e.id}`, !elementZdrowia(e.id));
  b.toggle('bez-planu', bezPlanu());
  b.toggle('bez-roku', ['cele', 'ksiazki', 'kolo', 'tablica'].every((id) => !wlaczony(id)));
  b.toggle('bez-wpisu', ['sen', 'samopoczucie', 'znaczniki'].every((id) => !elementZdrowia(id)));
  const ekran = location.hash.slice(1).split('?')[0];
  if (ekran && !ekranDostepny(ekran)) location.hash = '#dzis';
  zdarzeniaTrybu.dispatchEvent(new CustomEvent('zmiana', { detail: { zSerwera } }));
}

/** Wczytanie przy starcie. Bez zapisanych ustawień: ze starego przełącznika „Cele, nawyki i punkty XP” (do 0.20). */
export async function wczytajTryb() {
  const zapisane = await db.meta('coSledze', null);
  if (zapisane) biezace = normalizuj(zapisane);
  else {
    biezace = domyslne();
    if ((await db.meta('modulPlanu', true)) === false) for (const id of PLAN) biezace.dzialy[id] = false;
  }
  zastosuj();
}

/**
 * Zapis zmiany (na urządzeniu; synchronizacja wysyła na konto). Co najmniej jeden dział musi zostać włączony.
 * @param {Partial<Ustawienia>} zmiany @param {{ zSerwera?: boolean }} [o]
 */
export async function zapiszTryb(zmiany, { zSerwera = false } = {}) {
  const nowe = normalizuj({ ...biezace, ...zmiany });
  if (!zSerwera) nowe.zmieniono = new Date().toISOString();
  if (!DZIALY.some((d) => nowe.dzialy[d.id] !== false)) nowe.dzialy.zdrowie = true;
  biezace = nowe;
  await db.ustawMeta('coSledze', nowe);
  zastosuj(zSerwera);
}

