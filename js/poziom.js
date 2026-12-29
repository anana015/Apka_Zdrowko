// @ts-check
/** Pasek poziomu i komunikat o awansie. XP liczy js/postepy.js z danych. */
import * as db from './db.js';
import { h, toast } from './utils.js';
import { poziom, XP } from './postepy.js';
import { plynnie, konfetti } from './animacje.js';

/** @param {number} x */
const tys = (x) => x.toLocaleString('pl-PL');

/**
 * Wypełnia kontener paskiem poziomu.
 * @param {HTMLElement} el @param {{ suma: number, wDniu: number, rozbicie: Record<string, number> }} wynik @param {{ dzienEtykieta?: string }} [o]
 */
export function pasekPoziomu(el, wynik, { dzienEtykieta = 'dziś' } = {}) {
  const p = poziom(wynik.suma);
  const wypelnienie = h('span');
  plynnie(wypelnienie, `poziom:${el.id}`, 'width', `${Math.round(p.ulamek * 100)}%`);
  const r = wynik.rozbicie;
  el.replaceChildren(h('div', { class: 'poziom' },
    h('div', { class: 'poziom__odznaka', 'aria-hidden': 'true', text: String(p.poziom) }),
    h('div', { class: 'poziom__tresc' },
      h('p', { class: 'poziom__nazwa' }, h('strong', { text: `Poziom ${p.poziom} · ${p.nazwa}` }),
        wynik.wDniu ? h('span', { class: 'poziom__dzis', text: `${dzienEtykieta} +${tys(wynik.wDniu)} XP` }) : null),
      h('span', {
        class: 'poziom__pasek', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': p.naPoziom, 'aria-valuenow': p.wPoziomie,
        'aria-label': `${tys(p.wPoziomie)} z ${tys(p.naPoziom)} XP do poziomu ${p.poziom + 1}`,
      }, wypelnienie),
      h('details', { class: 'poziom__szczegoly' },
        h('summary', { text: `${tys(p.wPoziomie)} / ${tys(p.naPoziom)} XP do poziomu ${p.poziom + 1}` }),
        h('p', { class: 'drobny', text: `Razem ${tys(wynik.suma)} XP: nawyki ${tys(r.nawyki)}, serie ${tys(r.serie)}, wpisy dnia ${tys(r.wpisy)}, zadania ${tys(r.zadania ?? 0)}, książki ${tys(r.ksiazki ?? 0)}, koło życia ${tys(r.kolo ?? 0)}, kamienie milowe ${tys(r.kamienie)}, cele ${tys(r.cele)}.` }),
        h('p', { class: 'drobny', text: `Za co: nawyk wykonany +${XP.nawyk} (częściowo +${XP.nawykCzesc}), wpis dnia o śnie lub samopoczuciu +${XP.wpisDnia}, zadanie +${XP.zadanie}, kamień milowy +${XP.kamien}, cel osiągnięty +${XP.cel} (główny +${XP.celGlowny}), serie ${XP.serie.map(([d, x]) => `${d} dni +${x}`).join(', ')}. Za leki punktów nie ma.` })))));
  sprawdzAwans(p.poziom, el);
}

let sprawdzanie = Promise.resolve();
/** Komunikat, gdy poziom wzrósł od ostatniego razu (zapamiętany na urządzeniu). @param {number} L @param {HTMLElement} el */
function sprawdzAwans(L, el) {
  sprawdzanie = sprawdzanie.then(async () => {
    const byl = await db.meta('poziom', null);
    if (byl === L) return;
    await db.ustawMetaCicho('poziom', L);
    if (byl != null && L > byl) {
      toast(`Nowy poziom ${L}: ${poziom(50 * L * (L - 1)).nazwa}!`);
      el.querySelector('.poziom__odznaka')?.classList.add('poziom__odznaka--awans');
      konfetti();
    }
  }).catch(() => {});
}
