// @ts-check
/**
 * Gotowe nawyki z animacją (0.26.0): po jednym na każdą scenę, pogrupowane. Wybór wypełnia formularz nowego nawyku —
 * wszystko (nazwę, cel, częstotliwość) można potem zmienić. Nazwa i ikona są tak dobrane, żeby rozpoznała się scena.
 */
import { h } from './utils.js';
import { scenaNawyku, rodzajSceny } from './sceny-nawykow.js';

/** @typedef {{ name: string, icon: string, color: string, target?: number, unit?: string, frequency?: any, special?: string }} Szablon */

const tyg = (/** @type {number} */ times) => ({ type: 'weekly', times });

export const KATALOG = /** @type {{ grupa: string, nawyki: Szablon[] }[]} */ ([
  { grupa: 'Ruch', nawyki: [
    { name: 'Spacer', icon: '🚶', color: 'mieta', target: 30, unit: 'min' },
    { name: 'Bieganie', icon: '🏃', color: 'brzoskwinia', frequency: tyg(3) },
    { name: 'Trening siłowy', icon: '🏋', color: 'brzoskwinia', frequency: tyg(3) },
    { name: 'Joga', icon: '🧘‍♀️', color: 'lawenda', target: 15, unit: 'min' },
    { name: 'Rower', icon: '🚲', color: 'mieta', frequency: tyg(2) },
    { name: 'Pływanie', icon: '🏊', color: 'niebo', frequency: tyg(2) },
    { name: 'Taniec', icon: '💃', color: 'roz', target: 15, unit: 'min' },
    { name: 'Spacer z psem', icon: '🐕', color: 'piasek' },
    { name: 'Świeże powietrze', icon: '🌳', color: 'mieta', target: 20, unit: 'min' },
  ] },
  { grupa: 'Zdrowie i ciało', nawyki: [
    { name: 'Woda', icon: '💧', color: 'niebo', target: 8, unit: 'szkl.', special: 'water' },
    { name: 'Sen przed 23:00', icon: '🌙', color: 'lawenda' },
    { name: 'Wczesne wstawanie', icon: '⏰', color: 'brzoskwinia' },
    { name: 'Witaminy', icon: '💊', color: 'piasek' },
    { name: 'Warzywa i owoce', icon: '🥗', color: 'mieta', target: 5, unit: 'porcji' },
    { name: 'Nitkowanie zębów', icon: '🦷', color: 'niebo' },
    { name: 'Pielęgnacja skóry', icon: '🧴', color: 'roz' },
    { name: 'Medytacja', icon: '🧘', color: 'lawenda', target: 10, unit: 'min' },
  ] },
  { grupa: 'Umysł i rozwój', nawyki: [
    { name: 'Czytanie', icon: '📖', color: 'piasek', target: 20, unit: 'stron' },
    { name: 'Nauka języka', icon: '🎓', color: 'niebo', target: 15, unit: 'min' },
    { name: 'Dziennik', icon: '📓', color: 'lawenda' },
    { name: 'Planowanie dnia', icon: '📋', color: 'piasek' },
    { name: 'Podcast lub audiobook', icon: '🎧', color: 'roz', target: 20, unit: 'min' },
    { name: 'Rysowanie', icon: '🎨', color: 'brzoskwinia' },
    { name: 'Robótki ręczne', icon: '🧶', color: 'roz' },
  ] },
  { grupa: 'Dom i finanse', nawyki: [
    { name: 'Sprzątanie 15 min', icon: '🧹', color: 'mieta' },
    { name: 'Podlewanie kwiatów', icon: '🪴', color: 'mieta', frequency: tyg(2) },
    { name: 'Odkładanie pieniędzy', icon: '🐷', color: 'piasek' },
  ] },
  { grupa: 'Rzucam i ograniczam', nawyki: [
    { name: 'Bez telefonu w łóżku', icon: '📵', color: 'roz' },
    { name: 'Bez słodyczy', icon: '🍬', color: 'brzoskwinia' },
    { name: 'Bez alkoholu', icon: '🍷', color: 'lawenda' },
    { name: 'Bez papierosów', icon: '🚭', color: 'mieta' },
  ] },
  { grupa: 'Relacje', nawyki: [
    { name: 'Kontakt z bliskimi', icon: '📞', color: 'roz' },
  ] },
]);

/**
 * Galeria gotowych nawyków. Kafelek pokazuje zrobioną scenę; nawyk, który już masz (ta sama scena), ma znaczek ✓.
 * @param {(s: Szablon) => void} wybierz @param {any[]} [obecne] nawyki użytkownika
 */
export function galeriaGotowych(wybierz, obecne = []) {
  const masz = new Set(obecne.filter((n) => n.active !== false).map((n) => (n.special === 'water' ? 'woda' : rodzajSceny(n))));
  return h('div', { class: 'gotowe' }, ...KATALOG.map(({ grupa, nawyki }) => h('section', { class: 'gotowe__grupa' },
    h('h3', { class: 'gotowe__tytul', text: grupa }),
    h('ul', { class: 'gotowe__lista' }, ...nawyki.map((sz) => {
      const rodzaj = sz.special === 'water' ? 'woda' : rodzajSceny(sz);
      const juz = masz.has(rodzaj);
      return h('li', {}, h('button', {
        type: 'button', class: `gotowy${juz ? ' gotowy--masz' : ''}`, 'aria-label': `${sz.name}${juz ? ' (masz już podobny nawyk)' : ''}`,
        on: { click: () => wybierz(sz) },
      }, rodzaj === 'woda' ? h('span', { class: 'gotowy__emoji', 'aria-hidden': 'true', text: '💧' }) : scenaNawyku(rodzaj, 1),
      h('span', { class: 'gotowy__nazwa', text: sz.name }), juz ? h('span', { class: 'gotowy__masz', 'aria-hidden': 'true', text: '✓' }) : null));
    })))));
}

/** Wszystkie szablony w jednej liście (testy). */
export const WSZYSTKIE = KATALOG.flatMap((g) => g.nawyki);
