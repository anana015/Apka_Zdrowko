// @ts-check
/**
 * Statystyki czytania w roku (0.22.0): książki i strony na miesiąc (wg miesiąca skończenia), ulubiony autor,
 * gatunek i forma, najdłuższa i najszybciej przeczytana, średni czas i tempo (z historii czytania).
 */
import { historia } from './czytanie.js';

const dni = (/** @type {string} */ a, /** @type {string} */ b) => Math.round((Date.parse(`${b}T12:00`) - Date.parse(`${a}T12:00`)) / 864e5) + 1;

/** Dni czytania książki: suma okresów z historii (przerwy się nie liczą). @param {any} k @returns {number|null} */
export function dniCzytania(k) {
  const okresy = historia(k).filter((o) => o.od && o.do);
  if (okresy.length) return okresy.reduce((s, o) => s + Math.max(1, dni(o.od, /** @type {string} */ (o.do))), 0);
  if (k.started_on && k.finished_on) return Math.max(1, dni(k.started_on, k.finished_on));
  return null;
}

/** Najczęstsza wartość (przy remisie: ta, która pojawiła się pierwsza). @param {(string|null|undefined)[]} lista */
function najczestsza(lista) {
  /** @type {Map<string, number>} */ const m = new Map();
  for (const x of lista) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  let naj = null, ile = 0;
  for (const [k, v] of m) if (v > ile) { naj = k; ile = v; }
  return naj ? { nazwa: naj, ile } : null;
}

/** @param {any[]} ksiazki @param {number} rok */
export function statystykiRoku(ksiazki, rok) {
  const przeczytane = ksiazki.filter((k) => k.status === 'done' && String(k.finished_on ?? '').startsWith(String(rok)));
  const miesiace = Array.from({ length: 12 }, () => ({ ksiazki: 0, strony: 0 }));
  for (const k of przeczytane) {
    const m = Number(String(k.finished_on).slice(5, 7)) - 1;
    if (m >= 0 && m < 12) { miesiace[m].ksiazki++; miesiace[m].strony += Number(k.pages_total) || 0; }
  }
  const zCzasem = przeczytane.map((k) => ({ k, d: dniCzytania(k) })).filter((x) => x.d != null);
  const strony = przeczytane.reduce((s, k) => s + (Number(k.pages_total) || 0), 0);
  const dniRazem = zCzasem.reduce((s, x) => s + /** @type {number} */ (x.d), 0);
  const stronyZCzasem = zCzasem.reduce((s, x) => s + (Number(x.k.pages_total) || 0), 0);
  const zeStronami = przeczytane.filter((k) => Number(k.pages_total) > 0);
  return {
    ile: przeczytane.length,
    strony,
    miesiace,
    autor: najczestsza(przeczytane.flatMap((k) => String(k.author ?? '').split(/\s*,\s*/))),
    gatunek: najczestsza(przeczytane.map((k) => k.genre)),
    format: najczestsza(przeczytane.map((k) => k.format)),
    najdluzsza: zeStronami.sort((a, b) => Number(b.pages_total) - Number(a.pages_total))[0] ?? null,
    najszybsza: zCzasem.sort((a, b) => /** @type {number} */ (a.d) - /** @type {number} */ (b.d))[0] ?? null,
    srednioDni: zCzasem.length ? Math.round(dniRazem / zCzasem.length) : null,
    stronDziennie: dniRazem && stronyZCzasem ? Math.round((stronyZCzasem / dniRazem) * 10) / 10 : null,
    ocena: (() => { const o = przeczytane.map((k) => k.rating).filter(Boolean); return o.length ? o.reduce((a, b) => a + b, 0) / o.length : null; })(),
    ulubiona: przeczytane.filter((k) => k.rating).sort((a, b) => b.rating - a.rating || String(a.finished_on).localeCompare(String(b.finished_on)))[0] ?? null,
  };
}
