// @ts-check
/** Pasek poziomu i komunikat o awansie. XP liczy js/postepy.js z danych. */
import * as db from './db.js';
import { h, toast } from './utils.js';
import { poziom, XP } from './postepy.js';
import { plynnie, konfetti, bezRuchu } from './animacje.js';
import { s } from './utils.js';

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
      el.querySelector('.poziom__odznaka')?.classList.add('poziom__odznaka--awans');
      scenaAwansu(byl, L);
    }
  }).catch(() => {});
}

/**
 * Scena awansu na pełnym ekranie (0.18.0): nasionko pęka i wyrasta w roślinę nowego poziomu, liczba poziomu
 * obraca się ze starej na nową, konfetti. Zamyka się dotknięciem, klawiszem albo sama po 5 s.
 * @param {number} stary @param {number} nowy
 */
export function scenaAwansu(stary, nowy) {
  const nazwa = poziom(50 * nowy * (nowy - 1)).nazwa;
  if (bezRuchu()) { toast(`Nowy poziom ${nowy}: ${nazwa}!`); return; }
  const etap = Math.min(5, Math.floor((nowy - 1) / 2));
  const lisc = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ kat, /** @type {number} */ i) => {
    const e = s('ellipse', { class: 'awans__lisc', cx: x, cy: y, rx: 14, ry: 6, transform: `rotate(${kat} ${x} ${y})` });
    /** @type {SVGElement} */ (e).style.animationDelay = `${1.1 + i * 0.15}s`;
    return e;
  };
  const kwiaty = etap >= 3 ? [[0, -118], ...(etap >= 4 ? [[-34, -96], [34, -100]] : [])].map(([x, y], i) => {
    const g = s('g', { class: 'awans__kwiat', transform: `translate(${x} ${y})` },
      ...[0, 1, 2, 3, 4].map((j) => s('circle', { class: 'awans__platek', cx: (Math.cos((j / 5) * Math.PI * 2) * 9).toFixed(1), cy: (Math.sin((j / 5) * Math.PI * 2) * 9).toFixed(1), r: 7 })),
      s('circle', { class: 'awans__srodek', r: 6 }));
    /** @type {SVGElement} */ (g).style.animationDelay = `${1.8 + i * 0.2}s`;
    return g;
  }) : [];
  const rysunek = s('svg', { class: 'awans__roslina', viewBox: '-80 -150 160 170', 'aria-hidden': 'true' },
    s('ellipse', { class: 'awans__ziemia', cx: 0, cy: 8, rx: 60, ry: 10 }),
    s('ellipse', { class: 'awans__nasiono', cx: 0, cy: 0, rx: 9, ry: 6 }),
    s('path', { class: 'awans__lodyga', d: 'M0 0 C -8 -40 8 -80 0 -118' }),
    lisc(-13, -28, 25, 0), lisc(14, -46, -25, 1), lisc(-11, -66, 25, 2), lisc(14, -84, -25, 3), ...kwiaty);
  const liczba = h('div', { class: 'awans__liczba' }, h('span', { class: 'awans__stara', text: String(stary) }), h('span', { class: 'awans__nowa', text: String(nowy) }));
  const scena = h('div', { class: 'awans', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Nowy poziom ${nowy}: ${nazwa}` },
    h('div', { class: 'awans__swiatlo', 'aria-hidden': 'true' }),
    h('div', { class: 'awans__tresc' }, rysunek, h('p', { class: 'awans__napis', text: 'Nowy poziom' }), liczba, h('p', { class: 'awans__nazwa', text: nazwa }),
      h('button', { type: 'button', class: 'btn btn-glowny awans__dalej', text: 'Dalej' })));
  const zamknij = () => { clearTimeout(zegar); document.removeEventListener('keydown', zamknij); scena.classList.add('awans--znika'); setTimeout(() => scena.remove(), 400); };
  const zegar = setTimeout(zamknij, 6000);
  scena.addEventListener('click', zamknij);
  document.addEventListener('keydown', zamknij);
  document.body.append(scena);
  /** @type {HTMLElement} */ (scena.querySelector('.awans__dalej')).focus();
  setTimeout(() => konfetti(70), 1500);
}
