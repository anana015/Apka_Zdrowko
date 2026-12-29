// @ts-check
/**
 * Drobne animacje: płynne paski mimo przerysowania widoku, „+XP” nad kafelkiem, konfetti przy awansie.
 * Wszystko respektuje „ogranicz ruch” w systemie (wtedy tylko stan końcowy).
 */
import { h, s } from './utils.js';

export const bezRuchu = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Ostatnie wartości pasków. Widoki przerysowują elementy, więc przejście CSS startuje od zapamiętanej wartości. */
const ostatnie = new Map();

/**
 * Ustawia właściwość stylu z przejściem od poprzedniej wartości o tym samym kluczu.
 * @param {HTMLElement|SVGElement} el @param {string} klucz @param {string} wlasciwosc np. 'width', 'transform' @param {string} cel
 */
export function plynnie(el, klucz, wlasciwosc, cel) {
  const style = /** @type {any} */ (el).style;
  const poprzednia = ostatnie.get(klucz);
  ostatnie.set(klucz, cel);
  if (poprzednia == null || poprzednia === cel || bezRuchu()) { style[wlasciwosc] = cel; return; }
  style[wlasciwosc] = poprzednia;
  requestAnimationFrame(() => requestAnimationFrame(() => { style[wlasciwosc] = cel; }));
}

/** Napis „+10 XP” unoszący się z danego punktu ekranu. @param {DOMRect} miejsce @param {number} xp */
export function dymekXP(miejsce, xp) {
  if (!xp || bezRuchu()) return;
  const el = h('div', { class: 'xp-dym', 'aria-hidden': 'true', text: `+${xp} XP` });
  el.style.left = `${miejsce.left + miejsce.width / 2}px`;
  el.style.top = `${miejsce.top + miejsce.height / 3}px`;
  document.body.append(el);
  setTimeout(() => el.remove(), 1300);
}

const KOLORY_KONFETTI = ['#9C8CE0', '#EE8DB4', '#F6C76A', '#6CC59A', '#7DB6EA', '#F2A27A'];
/** Płatki spadające przez ekran (awans, osiągnięty cel). */
export function konfetti(ile = 36) {
  if (bezRuchu()) return;
  const warstwa = h('div', { class: 'konfetti', 'aria-hidden': 'true' });
  for (let i = 0; i < ile; i++) {
    const p = h('span');
    const ust = (/** @type {string} */ k, /** @type {string} */ v) => p.style.setProperty(k, v);
    ust('--x', `${Math.random() * 100}%`);
    ust('--dx', `${(Math.random() - 0.5) * 160}px`);
    ust('--r', `${(Math.random() - 0.5) * 900}deg`);
    ust('--d', `${1.6 + Math.random() * 1.4}s`);
    ust('--o', `${Math.random() * 0.4}s`);
    ust('--k', KOLORY_KONFETTI[i % KOLORY_KONFETTI.length]);
    warstwa.append(p);
  }
  document.body.append(warstwa);
  setTimeout(() => warstwa.remove(), 3600);
}

/**
 * Dzbanek nad szklanką: wjeżdża, przechyla się, leje strumień wody i odjeżdża (ok. 1,7 s).
 * Działa w osobnej warstwie, więc przerysowanie licznika w trakcie mu nie przeszkadza.
 * @param {DOMRect} szklanka położenie szklanki na ekranie
 */
export function dzbanek(szklanka) {
  if (bezRuchu() || !szklanka.width) return;
  const sx = szklanka.left + szklanka.width * 0.56, sy = szklanka.top - 6;
  const warstwa = h('div', { class: 'nalewanie', 'aria-hidden': 'true' });
  const dzb = h('div', { class: 'dzbanek' });
  dzb.style.left = `${sx - 8}px`;
  dzb.style.top = `${sy - 14}px`;
  dzb.append(s('svg', { viewBox: '0 0 84 80', width: 84, height: 80 },
    s('path', { class: 'dzbanek__ucho', d: 'M62 26 Q 79 27 79 42 Q 79 57 62 58' }),
    s('path', { class: 'dzbanek__korpus', d: 'M8 14 L 24 11 H 58 Q 63 11 63 17 V 64 Q 63 75 52 75 H 28 Q 17 75 17 64 V 25 Q 17 18 8 14 Z' }),
    s('path', { class: 'dzbanek__woda', d: 'M18 40 Q 30 36 40 40 T 62 40 V 64 Q 62 74 52 74 H 28 Q 18 74 18 64 Z' }),
    s('path', { class: 'dzbanek__blysk', d: 'M25 24 V 60' })));
  const strumien = h('div', { class: 'strumien' });
  strumien.style.left = `${sx - 3}px`;
  strumien.style.top = `${sy}px`;
  strumien.style.height = `${szklanka.height * 0.82}px`;
  warstwa.append(strumien, dzb);
  for (let i = 0; i < 6; i++) {
    const b = h('span', { class: 'babelek' });
    b.style.left = `${szklanka.left + szklanka.width * (0.3 + Math.random() * 0.4)}px`;
    b.style.top = `${szklanka.top + szklanka.height * 0.8}px`;
    b.style.setProperty('--o', `${0.75 + Math.random() * 0.5}s`);
    b.style.setProperty('--dy', `${-szklanka.height * (0.35 + Math.random() * 0.3)}px`);
    warstwa.append(b);
  }
  document.body.append(warstwa);
  setTimeout(() => warstwa.remove(), 2000);
}

/** Rozbłysk płatków z miejsca na ekranie (odhaczony nawyk, zrobione zadanie). @param {DOMRect} miejsce @param {string} [kolor] */
export function rozblysk(miejsce, kolor = '') {
  if (bezRuchu()) return;
  const warstwa = h('div', { class: 'rozblysk', 'aria-hidden': 'true' });
  warstwa.style.left = `${miejsce.left + miejsce.width / 2}px`;
  warstwa.style.top = `${miejsce.top + miejsce.height / 2}px`;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, r = 40 + Math.random() * 36;
    const p = h('span');
    p.style.setProperty('--dx', `${Math.cos(a) * r}px`);
    p.style.setProperty('--dy', `${Math.sin(a) * r}px`);
    p.style.setProperty('--r', `${Math.round(Math.random() * 360)}deg`);
    p.style.setProperty('--k', kolor || KOLORY_KONFETTI[i % KOLORY_KONFETTI.length]);
    warstwa.append(p);
  }
  document.body.append(warstwa);
  setTimeout(() => warstwa.remove(), 1000);
}
