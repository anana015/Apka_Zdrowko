// @ts-check
/**
 * Rok w pikselach (0.26.0): każdy dzień roku jako kratka w kolorze nastroju, energii, snu albo wykonania nawyków.
 * Kolumny to miesiące, wiersze to dni miesiąca. Dotknięcie kratki pokazuje wartość i otwiera ten dzień.
 */
import { ymd, snuZWpisu } from './obliczenia.js';
import { h } from './utils.js';
import { wartosciNawyku, zaplanowany, odpuszczone } from './postepy.js';
import { wlaczony, elementZdrowia } from './tryb.js';

const MIESIACE = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const MIESIACE_D = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

/** Tryby: poziomy 1–5 i ich opisy w legendzie. */
export const TRYBY = Object.freeze({
  nastroj: { nazwa: 'Nastrój', skala: 'roz', legenda: ['Bardzo zły', '2', '3', '4', 'Bardzo dobry'] },
  energia: { nazwa: 'Energia', skala: 'sek', legenda: ['Bardzo mało', '2', '3', '4', 'Dużo'] },
  sen: { nazwa: 'Sen', skala: 'sek', legenda: ['< 5 h', '5–6 h', '6–7 h', '7–8 h', '≥ 8 h'] },
  nawyki: { nazwa: 'Nawyki', skala: 'sek', legenda: ['0%', '1–39%', '40–69%', '70–99%', '100%'] },
});

/** @param {number} godz */
export const poziomSnu = (godz) => (godz < 5 ? 1 : godz < 6 ? 2 : godz < 7 ? 3 : godz < 8 ? 4 : 5);
/** @param {number} u 0–1 */
export const poziomNawykow = (u) => (u <= 0 ? 1 : u < 0.4 ? 2 : u < 0.7 ? 3 : u < 1 ? 4 : 5);

/**
 * Poziomy dni roku dla trybu.
 * @param {{ wpisy: any[], nawyki: any[], logi: any[] }} dane @param {number} rok @param {keyof typeof TRYBY} tryb
 * @param {string} [dzis]
 * @returns {Map<string, { poziom: number, opis: string }>}
 */
export function poziomyDni(dane, rok, tryb, dzis = ymd()) {
  /** @type {Map<string, { poziom: number, opis: string }>} */ const m = new Map();
  const wRoku = (/** @type {string} */ d) => d.startsWith(`${rok}-`) && d <= dzis;
  if (tryb === 'nawyki') {
    const aktywne = dane.nawyki.filter((n) => n.active !== false);
    const wartosci = new Map(aktywne.map((n) => [n.id, wartosciNawyku(dane.logi, n.id)]));
    const odp = new Map(aktywne.map((n) => [n.id, odpuszczone(dane.logi, n.id)]));
    for (let d = `${rok}-01-01`; d.startsWith(`${rok}-`) && d <= dzis; d = przesun(d)) {
      // Dni „X razy w tygodniu” nie mają obowiązku na konkretny dzień — liczymy tylko codzienne i w wybrane dni.
      const plan = aktywne.filter((n) => (n.frequency?.type ?? 'daily') !== 'weekly' && zaplanowany(n, d) && !odp.get(n.id)?.has(d));
      if (!plan.length) continue;
      const zrobione = plan.filter((n) => (wartosci.get(n.id)?.get(d) ?? 0) >= Number(n.target ?? 1)).length;
      m.set(d, { poziom: poziomNawykow(zrobione / plan.length), opis: `nawyki ${zrobione} z ${plan.length}` });
    }
    return m;
  }
  for (const w of dane.wpisy) {
    if (!wRoku(w.entry_date)) continue;
    if (tryb === 'sen') {
      const g = snuZWpisu(w);
      if (g != null && Number.isFinite(g) && g > 0) m.set(w.entry_date, { poziom: poziomSnu(g), opis: `sen ${String(Math.round(g * 10) / 10).replace('.', ',')} h` });
      continue;
    }
    const v = Number(tryb === 'nastroj' ? w.mood : w.energy);
    if (w[tryb === 'nastroj' ? 'mood' : 'energy'] != null && v >= 1 && v <= 5) m.set(w.entry_date, { poziom: v, opis: `${TRYBY[tryb].nazwa.toLowerCase()} ${v} z 5` });
  }
  return m;
}

/** @param {string} d */
function przesun(d) {
  const [r, mi, dz] = d.split('-').map(Number);
  return ymd(new Date(r, mi - 1, dz + 1));
}

/** Tryby dostępne przy obecnym „Co śledzę”. */
export function dostepneTryby() {
  return /** @type {(keyof typeof TRYBY)[]} */ (Object.keys(TRYBY)).filter((t) =>
    t === 'nawyki' ? wlaczony('nawyki') : t === 'sen' ? elementZdrowia('sen') : elementZdrowia('samopoczucie'));
}

let wybrany = /** @type {keyof typeof TRYBY|null} */ (null);

/**
 * Sekcja „Rok w pikselach”.
 * @param {HTMLElement} kontener @param {{ wpisy: any[], nawyki: any[], logi: any[] }} dane @param {number} rokEkranu
 */
export function renderPiksele(kontener, dane, rokEkranu) {
  const tryby = dostepneTryby();
  if (!tryby.length) { kontener.replaceChildren(); kontener.hidden = true; return; }
  kontener.hidden = false;
  const dzis = ymd();
  // W grudniu ekran Rok pokazuje kolejny rok (jeszcze pusty) — piksele zostają przy bieżącym.
  const rok = Math.min(rokEkranu, Number(dzis.slice(0, 4)));
  if (!wybrany || !tryby.includes(wybrany)) wybrany = tryby[0];
  const tryb = wybrany;
  const poziomy = poziomyDni(dane, rok, tryb, dzis);
  const info = h('p', { class: 'piksele__info drobny', role: 'status', text: 'Dotknij dnia, aby zobaczyć szczegóły.' });

  const siatka = h('div', { class: `piksele__siatka piksele--${TRYBY[tryb].skala}`, role: 'group', 'aria-label': `${TRYBY[tryb].nazwa} w ${rok} roku, dzień po dniu` });
  siatka.append(h('span', { class: 'piksele__rog', 'aria-hidden': 'true' }), ...MIESIACE.map((m) => h('span', { class: 'piksele__mies', 'aria-hidden': 'true', text: m[0].toUpperCase() })));
  for (let dzien = 1; dzien <= 31; dzien++) {
    siatka.append(h('span', { class: 'piksele__nr', 'aria-hidden': 'true', text: dzien % 5 === 0 || dzien === 1 ? String(dzien) : '' }));
    for (let mi = 0; mi < 12; mi++) {
      const data = new Date(rok, mi, dzien);
      if (data.getMonth() !== mi) { siatka.append(h('span', { class: 'piksel piksel--brak', 'aria-hidden': 'true' })); continue; }
      const d = ymd(data);
      const p = poziomy.get(d);
      const nazwa = `${dzien} ${MIESIACE_D[mi]}`;
      if (!p) { siatka.append(h('span', { class: `piksel${d > dzis ? ' piksel--przyszly' : ''}`, 'aria-hidden': 'true' })); continue; }
      siatka.append(h('button', {
        type: 'button', class: `piksel piksel--p${p.poziom}${d === dzis ? ' piksel--dzis' : ''}`, 'aria-label': `${nazwa}: ${p.opis}`,
        on: { click: () => {
          info.replaceChildren(h('strong', { text: `${nazwa}: ` }), `${p.opis} `,
            h('a', { href: d === dzis ? '#dzis' : `#dzis?data=${d}`, class: 'link', text: 'Otwórz dzień' }));
        } },
      }));
    }
  }

  const wybor = h('div', { class: 'piksele__tryby', role: 'group', 'aria-label': 'Kolor dni według' },
    ...tryby.map((t) => h('button', {
      type: 'button', class: 'btn btn-maly' + (t === tryb ? ' btn-glowny' : ' btn-drugorzedny'), 'aria-pressed': String(t === tryb), text: TRYBY[t].nazwa,
      on: { click: () => { wybrany = t; renderPiksele(kontener, dane, rokEkranu); } },
    })));
  const legenda = h('ul', { class: `piksele__legenda piksele--${TRYBY[tryb].skala}`, 'aria-label': 'Legenda' },
    ...TRYBY[tryb].legenda.map((t, i) => h('li', {}, h('span', { class: `piksel piksel--p${i + 1}`, 'aria-hidden': 'true' }), t)));
  const liczby = [1, 2, 3, 4, 5].map((p) => [...poziomy.values()].filter((x) => x.poziom === p).length);
  const ile = poziomy.size;
  const podsumowanie = h('p', { class: 'drobny', text: ile
    ? `Dni z danymi: ${ile}. ` + liczby.map((n, i) => (n ? `${TRYBY[tryb].legenda[i]}: ${n}` : '')).filter(Boolean).join(' · ')
    : 'Brak danych w tym roku — kratki zapełnią się z kolejnymi wpisami.' });
  kontener.replaceChildren(
    h('div', { class: 'sekcja__naglowek' }, h('h2', { id: 'piksele-tytul', text: `Rok w pikselach · ${rok}` })),
    wybor, siatka, legenda, info, podsumowanie);
}
