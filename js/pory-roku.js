// @ts-check
/**
 * Wygląd zależny od pory roku (0.26.0): delikatny odcień tła i kilka powoli spadających (albo unoszących się)
 * drobinek — zimą płatki śniegu, wiosną płatki kwiatów, latem iskierki słońca, jesienią liście.
 * Pory meteorologiczne (zima: grudzień–luty). Bez ruchu przy systemowym „ogranicz ruch”; do wyłączenia w Ustawieniach.
 */
import * as db from './db.js';
import { h } from './utils.js';

/** @typedef {'zima'|'wiosna'|'lato'|'jesien'} Pora */

/** @param {Date} [d] @returns {Pora} */
export function poraRoku(d = new Date()) {
  const m = d.getMonth() + 1;
  return m === 12 || m <= 2 ? 'zima' : m <= 5 ? 'wiosna' : m <= 8 ? 'lato' : 'jesien';
}

export const NAZWY_POR = Object.freeze({ zima: 'zima', wiosna: 'wiosna', lato: 'lato', jesien: 'jesień' });

/** Drobinki: znak i liczba. */
const DROBINKI = /** @type {Record<Pora, { znaki: string[], ile: number }>} */ ({
  zima: { znaki: ['❄', '❅', '•'], ile: 14 },
  wiosna: { znaki: ['🌸', '•'], ile: 9 },
  lato: { znaki: ['✦', '•'], ile: 9 },
  jesien: { znaki: ['🍂', '🍁'], ile: 8 },
});

/** Prosty, powtarzalny generator (te same pozycje przy każdym uruchomieniu). @param {number} n */
const losowa = (n) => { const x = Math.sin(n * 9301 + 49297) * 233280; return x - Math.floor(x); };

/** Włącza albo wyłącza wygląd pory roku. @param {boolean} wlaczony @param {Date} [d] */
export function zastosujPore(wlaczony, d = new Date()) {
  document.querySelector('.pora-roku')?.remove();
  for (const p of Object.keys(DROBINKI)) document.body.classList.remove(`pora--${p}`);
  if (!wlaczony) return;
  const pora = poraRoku(d);
  document.body.classList.add(`pora--${pora}`);
  const { znaki, ile } = DROBINKI[pora];
  const warstwa = h('div', { class: `pora-roku pora-roku--${pora}`, 'aria-hidden': 'true' });
  for (let i = 0; i < ile; i++) {
    const el = h('span', { class: 'pora-roku__drobinka', text: znaki[i % znaki.length] });
    el.style.setProperty('--x', `${Math.round(losowa(i + 1) * 100)}vw`);
    el.style.setProperty('--opoznienie', `${(-losowa(i + 7) * 24).toFixed(1)}s`);
    el.style.setProperty('--czas', `${(18 + losowa(i + 13) * 14).toFixed(1)}s`);
    el.style.setProperty('--rozmiar', `${(0.6 + losowa(i + 19) * 0.7).toFixed(2)}rem`);
    el.style.setProperty('--dryf', `${Math.round((losowa(i + 23) - 0.5) * 18)}vw`);
    warstwa.append(el);
  }
  document.body.prepend(warstwa);
}

export async function wczytajPore() {
  zastosujPore((await db.meta('poraRoku', true)) !== false);
}
