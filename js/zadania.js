// @ts-check
/**
 * Czyste funkcje ekranu Tydzień: rozpoznawanie szybkiego wpisu („dentysta wt 16:00”), daty tygodnia, kolejność zadań.
 */
import { ymd } from './obliczenia.js';

/** @param {string} d @param {number} n */
export const przesunDzien = (d, n) => { const [r, m, dz] = d.split('-').map(Number); return ymd(new Date(r, m - 1, dz + n)); };
/** Dzień tygodnia 1 (pon) – 7 (niedz). @param {string} d */
const dzienTyg = (d) => { const [r, m, dz] = d.split('-').map(Number); return ((new Date(r, m - 1, dz).getDay() + 6) % 7) + 1; };
/** @param {string} d */
export const poniedzialek = (d) => przesunDzien(d, 1 - dzienTyg(d));
/** 7 dat tygodnia zaczynającego się w poniedziałek. @param {string} pon */
export const dniTygodnia = (pon) => Array.from({ length: 7 }, (_, i) => przesunDzien(pon, i));

/** Bez polskich znaków, małe litery. @param {string} t */
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');

const DNI = /** @type {[RegExp, number][]} */ ([
  [/^(pon|pn|poniedzialek|poniedzialku)$/, 1], [/^(wt|wto|wtorek|wtorku)$/, 2], [/^(sr|sro|sroda|srode|srody)$/, 3],
  [/^(czw|cz|czwartek|czwartku)$/, 4], [/^(pt|pia|piatek|piatku)$/, 5], [/^(sob|so|sobota|sobote|soboty)$/, 6],
  [/^(nd|ndz|nie|niedz|niedziela|niedziele|niedzieli)$/, 7],
]);
const MIESIACE = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paz', 'lis', 'gru'];
/** Słowa łączące, które znikają z tytułu, gdy stoją przy dacie lub godzinie. */
const LACZNIKI = new Set(['o', 'w', 'we', 'na', 'od', 'do', 'godz', 'godz.', 'g.', 'przez', 'za']);

/** @param {number} g @param {number} m */
const hhmm = (g, m) => `${String(g).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

/**
 * Rozpoznaje datę, godzinę i czas trwania w krótkim tekście. Reszta to tytuł.
 * Przykłady: „dentysta wt 16:00”, „basen jutro 7-8”, „urodziny mamy 12.01”, „trening sob o 10 1,5h”, „spacer 30 min”.
 * @param {string} tekst @param {string} [dzis] RRRR-MM-DD
 * @returns {{ title: string, due_date: string|null, due_time: string|null, duration_min: number|null }}
 */
export function parsujWpis(tekst, dzis = ymd()) {
  const slowa = tekst.trim().split(/\s+/).filter(Boolean);
  /** @type {boolean[]} */ const uzyte = slowa.map(() => false);
  let due_date = /** @type {string|null} */ (null), due_time = /** @type {string|null} */ (null), duration_min = /** @type {number|null} */ (null);
  const rok = Number(dzis.slice(0, 4));
  /** Data w przyszłości (albo dziś): dzień i miesiąc bez roku przechodzą na następny rok, jeśli już minęły. @param {number} d @param {number} m */
  const dataDM = (d, m) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    let x = ymd(new Date(rok, m - 1, d));
    if (x < dzis) x = ymd(new Date(rok + 1, m - 1, d));
    return x;
  };

  for (let i = 0; i < slowa.length; i++) {
    const w = norm(slowa[i]).replace(/[,;]$/, '');
    const nast = norm(slowa[i + 1] ?? '');
    let m;
    if (!due_date) {
      if (w === 'dzis' || w === 'dzisiaj') { due_date = dzis; uzyte[i] = true; continue; }
      if (w === 'jutro') { due_date = przesunDzien(dzis, 1); uzyte[i] = true; continue; }
      if (w === 'pojutrze') { due_date = przesunDzien(dzis, 2); uzyte[i] = true; continue; }
      const dzien = DNI.find(([re]) => re.test(w.replace(/\.$/, '')));
      if (dzien) { due_date = przesunDzien(dzis, (dzien[1] - dzienTyg(dzis) + 7) % 7); uzyte[i] = true; continue; }
      if ((m = w.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?$/))) {
        const r = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null;
        const x = r ? ymd(new Date(r, Number(m[2]) - 1, Number(m[1]))) : dataDM(Number(m[1]), Number(m[2]));
        if (x) { due_date = x; uzyte[i] = true; continue; }
      }
      if (/^\d{1,2}$/.test(w) && MIESIACE.some((mc) => nast.startsWith(mc))) {
        const x = dataDM(Number(w), MIESIACE.findIndex((mc) => nast.startsWith(mc)) + 1);
        if (x) { due_date = x; uzyte[i] = uzyte[i + 1] = true; i++; continue; }
      }
    }
    if (!duration_min) {
      const godzinyPo = /^(h|godz|godzina|godziny|godzin)$/.test(nast), minutyPo = /^(min|minut|minuty)$/.test(nast);
      if ((m = w.match(/^(\d+(?:[,.]\d+)?)(h|godz)$/))) { duration_min = Math.round(Number(m[1].replace(',', '.')) * 60); uzyte[i] = true; continue; }
      if ((m = w.match(/^(\d+)(min|m)$/))) { duration_min = Number(m[1]); uzyte[i] = true; continue; }
      if ((m = w.match(/^(\d+(?:[,.]\d+)?)$/)) && (godzinyPo || minutyPo)) {
        const ile = Number(m[1].replace(',', '.'));
        duration_min = Math.round(godzinyPo ? ile * 60 : ile); uzyte[i] = uzyte[i + 1] = true; i++; continue;
      }
    }
    if (!due_time) {
      if ((m = w.match(/^(\d{1,2})[:.](\d{2})(?:-(\d{1,2})(?:[:.](\d{2}))?)?$/)) && Number(m[1]) < 24 && Number(m[2]) < 60) {
        due_time = hhmm(Number(m[1]), Number(m[2]));
        if (m[3]) duration_min = Math.max(5, (Number(m[3]) * 60 + Number(m[4] ?? 0)) - (Number(m[1]) * 60 + Number(m[2])));
        uzyte[i] = true; continue;
      }
      // Sama liczba jako godzina tylko po „o”/„godz.” albo jako przedział „7-8”.
      if ((m = w.match(/^(\d{1,2})-(\d{1,2})$/)) && Number(m[1]) < 24 && Number(m[2]) <= 24) {
        due_time = hhmm(Number(m[1]), 0); duration_min = Math.max(5, (Number(m[2]) - Number(m[1])) * 60 || 60); uzyte[i] = true; continue;
      }
      if (/^\d{1,2}$/.test(w) && Number(w) < 24 && i > 0 && /^(o|godz\.?|g\.)$/.test(norm(slowa[i - 1]))) { due_time = hhmm(Number(w), 0); uzyte[i] = true; continue; }
    }
  }
  // Łączniki przy rozpoznanych elementach („o 16”, „we wtorek”) też znikają z tytułu.
  slowa.forEach((s, i) => {
    if (!uzyte[i] && LACZNIKI.has(norm(s)) && (uzyte[i + 1] || (i === slowa.length - 1 && uzyte[i - 1]))) uzyte[i] = true;
  });
  const title = slowa.filter((_, i) => !uzyte[i]).join(' ').replace(/[\s,;–-]+$/, '').trim();
  return { title: title ? title[0].toUpperCase() + title.slice(1) : '', due_date, due_time, duration_min };
}

/** Zadania dnia: najpierw z godziną (rosnąco), potem bez, zrobione na końcu. @param {any[]} zadania */
export function posortujZadania(zadania) {
  return [...zadania].sort((a, b) => (Number(Boolean(a.done_at)) - Number(Boolean(b.done_at)))
    || ((a.due_time ?? '99') < (b.due_time ?? '99') ? -1 : (a.due_time ?? '99') > (b.due_time ?? '99') ? 1 : 0)
    || String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
}

/** „16:00–17:30” albo „16:00” albo „30 min”. @param {any} z */
export function opisCzasu(z) {
  const t = z.due_time ? String(z.due_time).slice(0, 5) : null;
  if (t && z.duration_min) {
    const [g, m] = t.split(':').map(Number), k = g * 60 + m + z.duration_min;
    return k < 24 * 60 ? `${t}–${hhmm(Math.floor(k / 60), k % 60)}` : t;
  }
  if (t) return t;
  if (z.duration_min) return z.duration_min >= 60 ? `${String(Math.round(z.duration_min / 6) / 10).replace('.', ',')} h` : `${z.duration_min} min`;
  return null;
}
