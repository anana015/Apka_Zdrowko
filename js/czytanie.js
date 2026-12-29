// Historia czytania książki (0.20.0): okresy [{od, do}] — zaczęta, przerwana (odłożona), wznowiona, skończona.
// Książkę można zaczynać i odkładać wiele razy. Książki sprzed 0.20.0 nie mają historii: odtwarzamy ją
// z dat rozpoczęcia i zakończenia (dla odłożonej datą przerwania jest data ostatniej zmiany).

import { ymd } from './obliczenia.js';

/** @typedef {{ od: string, do?: string|null }} Okres */

/** Okresy czytania (kopia), z odtworzeniem dla starszych książek. @param {any} k @returns {Okres[]} */
export function historia(k) {
  if (Array.isArray(k?.history) && k.history.length) return k.history.map((/** @type {Okres} */ o) => ({ ...o }));
  if (!k?.started_on) return [];
  const koniec = k.status === 'done' ? k.finished_on ?? null : k.status === 'dropped' ? String(k.updated_at ?? '').slice(0, 10) || null : null;
  return [{ od: k.started_on, do: koniec }];
}

/**
 * Pola książki po zmianie stanu: dopisuje albo zamyka okres czytania.
 * @param {any} k @param {'want'|'reading'|'done'|'dropped'} nowy @param {string} [dzis]
 */
export function zmienStan(k, nowy, dzis = ymd()) {
  const h = historia(k);
  const ost = h.at(-1);
  const trwa = !!ost && !ost.do;
  if (nowy === 'reading' && !trwa) h.push({ od: dzis });
  if ((nowy === 'done' || nowy === 'dropped') && k?.status !== nowy) {
    if (trwa) ost.do = dzis;
    else if (!h.length) h.push({ od: k?.started_on ?? dzis, do: dzis });
  }
  return { status: nowy, history: h, started_on: k?.started_on ?? h[0]?.od ?? null };
}

/** Krótka data po polsku: „3 lutego 2026”. @param {string} d */
const data = (d) => new Date(`${d}T12:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Historia jako lista zdarzeń do pokazania: „Zaczęta 2 stycznia 2026”, „Przerwana…”, „Wznowiona…”, „Skończona…”.
 * @param {any} k @returns {{ co: string, kiedy: string, rodzaj: 'start'|'stop'|'wznow'|'koniec' }[]}
 */
export function zdarzenia(k) {
  const h = historia(k);
  /** @type {{ co: string, kiedy: string, rodzaj: 'start'|'stop'|'wznow'|'koniec' }[]} */ const wynik = [];
  h.forEach((o, i) => {
    wynik.push(i === 0 ? { co: 'Zaczęta', kiedy: data(o.od), rodzaj: 'start' } : { co: 'Wznowiona', kiedy: data(o.od), rodzaj: 'wznow' });
    if (o.do) wynik.push(i === h.length - 1 && k.status === 'done' ? { co: 'Skończona', kiedy: data(o.do), rodzaj: 'koniec' } : { co: 'Przerwana', kiedy: data(o.do), rodzaj: 'stop' });
  });
  return wynik;
}
