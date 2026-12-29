// @ts-check
/**
 * Drobne animacje: płynne paski mimo przerysowania widoku, „+XP” nad kafelkiem, konfetti przy awansie.
 * Wszystko respektuje „ogranicz ruch” w systemie (wtedy tylko stan końcowy).
 */
import { h } from './utils.js';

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
