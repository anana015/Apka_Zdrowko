// @ts-check
/**
 * Ogród: łąka, na której każdy aktywny nawyk jest rośliną. Roślina rośnie z serią
 * (nasiono → kiełek → listki → pąk → kwiat → krzew z kwiatami), a lekko więdnie po dwóch opuszczonych dniach.
 * Czysto dekoracyjny SVG; ta sama informacja jest w tekście (opis pod ogrodem i atrybut aria-label).
 */
import { h, s } from './utils.js';
import { ymd } from './obliczenia.js';
import { seria, wartosciNawyku, zaplanowany } from './postepy.js';

/** Próg serii dla kolejnych etapów wzrostu. */
const ETAPY = [0, 1, 3, 7, 30, 66];
const NAZWY_ETAPOW = ['nasiono', 'kiełek', 'listki', 'pąk', 'kwiat', 'kwitnący krzew'];
/** @param {number} sr */
export const etapRosliny = (sr) => ETAPY.reduce((e, prog, i) => (sr >= prog ? i : e), 0);

/** Rośliny, które już widziano (żeby nowa roślina „wyrosła” tylko raz). */
const widziane = new Set();

/** Liść jako elipsa obrócona względem łodygi. @param {number} x @param {number} y @param {number} kat */
const lisc = (x, y, kat) => s('ellipse', { class: 'lisc', cx: x, cy: y, rx: 6, ry: 2.8, transform: `rotate(${kat} ${x} ${y})` });

/** Kwiat z 5 płatków. @param {number} x @param {number} y @param {number} r */
function kwiat(x, y, r) {
  const g = s('g', {});
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    g.append(s('circle', { class: 'platek', cx: (x + Math.cos(a) * r).toFixed(1), cy: (y + Math.sin(a) * r).toFixed(1), r: (r * 0.85).toFixed(1) }));
  }
  g.append(s('circle', { class: 'srodek', cx: x, cy: y, r: (r * 0.7).toFixed(1) }));
  return g;
}

/** Rysunek rośliny w danym etapie, u podstawy w (0, 0). @param {number} etap */
function rysujRosline(etap) {
  const g = s('g', { class: 'roslina__wnetrze' });
  if (etap === 0) {
    g.append(s('ellipse', { class: 'kopczyk', cx: 0, cy: 0, rx: 9, ry: 3.5 }), s('circle', { class: 'lisc', cx: 0, cy: -3, r: 1.8 }));
    return g;
  }
  const wys = [0, 12, 22, 32, 38, 40][etap];
  g.append(s('path', { class: 'lodyga', d: `M0 0 C ${etap > 2 ? -3 : -1} ${-wys / 2} ${etap > 2 ? 3 : 1} ${-wys / 1.4} 0 ${-wys}` }));
  g.append(lisc(-5, -wys * 0.45, -25), lisc(5, -wys * 0.55, 25));
  if (etap >= 2) g.append(lisc(-5, -wys * 0.78, -35), lisc(5, -wys * 0.25, 30));
  if (etap === 3) g.append(s('ellipse', { class: 'platek', cx: 0, cy: -wys - 3, rx: 3.5, ry: 5 }));
  if (etap === 4) g.append(kwiat(0, -wys - 4, 4.5));
  if (etap === 5) {
    g.append(s('path', { class: 'lodyga', d: `M0 ${-wys * 0.4} Q -10 ${-wys * 0.6} -12 ${-wys * 0.8}` }), s('path', { class: 'lodyga', d: `M0 ${-wys * 0.5} Q 10 ${-wys * 0.7} 12 ${-wys * 0.9}` }));
    g.append(kwiat(-12, -wys * 0.8 - 3, 3.6), kwiat(12, -wys * 0.9 - 3, 3.6), kwiat(0, -wys - 4, 5));
  }
  return g;
}

/**
 * Rysuje ogród w kontenerze.
 * @param {HTMLElement} kontener @param {any[]} nawyki aktywne nawyki @param {any[]} logi @param {{ maly?: boolean }} [o]
 */
export function rysujOgrod(kontener, nawyki, logi, { maly = false } = {}) {
  const dzis = ymd();
  const W = 360, H = maly ? 110 : 150, Y = H - 22;
  const godz = new Date().getHours();
  const noc = godz < 6 || godz >= 20;
  const lista = nawyki.slice(0, 14).map((n) => {
    const w = wartosciNawyku(logi, n.id);
    const sr = seria(n, w, dzis);
    const [r, m, d] = dzis.split('-').map(Number);
    const wczoraj = ymd(new Date(r, m - 1, d - 1)), przedwczoraj = ymd(new Date(r, m - 1, d - 2));
    const cel = Number(n.target ?? 1);
    const zwiedla = sr === 0 && [wczoraj, przedwczoraj].every((x) => zaplanowany(n, x) && (w.get(x) ?? 0) < cel) && n.frequency?.type !== 'weekly';
    return { n, sr, etap: etapRosliny(sr), zwiedla };
  });

  const gradId = `niebo-${maly ? 'm' : 'd'}`;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true', focusable: 'false' },
    s('defs', {}, s('linearGradient', { id: gradId, x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: '0', class: 'niebo-1' }), s('stop', { offset: '1', class: 'niebo-2' }))),
    s('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${gradId})` }),
    s('circle', { class: 'slonce', cx: noc ? 300 : 290, cy: maly ? 26 : 34, r: noc ? 11 : 15 }),
    s('g', { class: 'chmura' }, s('ellipse', { cx: 40, cy: 30, rx: 22, ry: 7 }), s('ellipse', { cx: 56, cy: 26, rx: 14, ry: 7 })),
    s('g', { class: 'chmura chmura--2' }, s('ellipse', { cx: 150, cy: maly ? 18 : 22, rx: 18, ry: 5.5 })),
    s('path', { class: 'wzgorze-1', d: `M0 ${Y - 22} Q 70 ${Y - 52} 150 ${Y - 26} T 360 ${Y - 30} V ${H} H 0 Z` }),
    s('path', { class: 'wzgorze-2', d: `M0 ${Y - 6} Q 110 ${Y - 30} 220 ${Y - 10} T 360 ${Y - 12} V ${H} H 0 Z` }),
    s('rect', { class: 'ziemia', x: 0, y: Y, width: W, height: H - Y }));

  const krok = lista.length ? Math.min(52, (W - 40) / lista.length) : 0;
  const start = (W - krok * (lista.length - 1)) / 2;
  lista.forEach(({ n, etap, zwiedla, sr }, i) => {
    const nowa = !widziane.has(`${n.id}:${etap}`);
    widziane.add(`${n.id}:${etap}`);
    const g = s('g', {
      class: `roslina roslina--${n.color ?? 'lawenda'}${zwiedla ? ' roslina--zwiedla' : ''}${nowa ? ' roslina--nowa' : ''}`,
      transform: `translate(${(start + i * krok).toFixed(1)} ${Y + 2}) scale(${maly ? 0.9 : 1.15})`,
    }, s('title', { text: `${n.name}: ${NAZWY_ETAPOW[etap]}, seria ${sr}` }), rysujRosline(etap));
    g.style.setProperty('--t', `${4 + (i % 4) * 0.7}s`);
    svg.append(g);
  });

  const najwyzsza = [...lista].sort((a, b) => b.sr - a.sr)[0];
  const opis = !lista.length
    ? 'Każdy nawyk zasadzi tu roślinę, która rośnie razem z serią.'
    : `${lista.length} ${lista.length === 1 ? 'roślina' : lista.length < 5 ? 'rośliny' : 'roślin'}. ${najwyzsza.sr ? `Najwyżej rośnie ${najwyzsza.n.name} (${NAZWY_ETAPOW[najwyzsza.etap]}, seria ${najwyzsza.sr}).` : 'Pierwsze wykonanie zamieni nasiono w kiełek.'}`
      + (lista.some((x) => x.zwiedla) ? ' Część roślin trochę przywiędła — wystarczy jeden dzień, żeby odżyły.' : '');
  kontener.replaceChildren(h('figure', { class: `ogrod${maly ? ' ogrod--maly' : ''}`, 'aria-label': `Ogród nawyków. ${opis}` },
    maly ? '' : h('p', { class: 'ogrod__podpis', 'aria-hidden': 'true' }, 'Twój ', h('em', { text: 'ogród' })),
    svg, h('figcaption', { class: 'ogrod__opis', text: opis })));
}
