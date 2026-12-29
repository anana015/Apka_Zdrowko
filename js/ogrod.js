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
const NAZWY_WODNE = ['kałuża', 'pierwszy liść', 'liście na wodzie', 'pąk lilii', 'kwiat lotosu', 'kwitnący staw'];
/** @param {number} sr */
export const etapRosliny = (sr) => ETAPY.reduce((e, prog, i) => (sr >= prog ? i : e), 0);

/** Rośliny, które już widziano (żeby nowa roślina „wyrosła” tylko raz). */
const widziane = new Set();

/** Zdarzenia do pokazania przy najbliższym rysowaniu (widoki przerysowują się po zapisie). */
const zaplanowane = { podlej: '', opada: '', rozkwit: false };
/** Po odhaczeniu nawyku: konewka nad jego rośliną i podrastanie. @param {string} id */
export const zaplanujPodlewanie = (id) => { zaplanowane.podlej = id; };
/** Po cofnięciu: roślina lekko opada. @param {string} id */
export const zaplanujOpadanie = (id) => { zaplanowane.opada = id; };
/** Wszystko na dziś zrobione: ogród na chwilę rozkwita. */
export const zaplanujRozkwit = () => { zaplanowane.rozkwit = true; };

/** @param {string} s */
const hash = (s) => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };

/** Pora dnia z godziny. @param {number} g */
export const poraDnia = (g) => (g >= 5 && g < 8 ? 'swit' : g >= 8 && g < 17 ? 'dzien' : g >= 17 && g < 20 ? 'zachod' : 'noc');
/** Pora roku z miesiąca (1–12). @param {number} m */
export const poraRoku = (m) => (m >= 3 && m <= 5 ? 'wiosna' : m >= 6 && m <= 8 ? 'lato' : m >= 9 && m <= 11 ? 'jesien' : 'zima');
/** Pogoda dnia (stała dla daty): ok. 1 dzień na 5 opady (zimą śnieg), poza tym pogodnie. @param {string} data @param {string} pora */
export const pogoda = (data, pora) => (hash(data) % 5 === 0 ? (pora === 'zima' ? 'snieg' : 'deszcz') : pora === 'zima' && hash(data) % 3 === 0 ? 'snieg' : 'pogodnie');

/** Krople, płatki śniegu, liście, motyle albo świetliki (czysto dekoracyjne). @param {string} rodzaj @param {number} W @param {number} H @param {number} ile */
function czastki(rodzaj, W, H, ile) {
  const g = s('g', { class: `czastki czastki--${rodzaj}` });
  for (let i = 0; i < ile; i++) {
    const x = ((i * 97 + 13) % W), opoznienie = `${((i * 37) % 30) / 10}s`, czas = `${2 + ((i * 53) % 20) / 10}s`;
    let el;
    if (rodzaj === 'deszcz') el = s('line', { x1: x, y1: -10, x2: x - 3, y2: -2 });
    else if (rodzaj === 'snieg') el = s('circle', { cx: x, cy: -4, r: 1.2 + (i % 3) * 0.5 });
    else if (rodzaj === 'liscie') el = s('ellipse', { cx: x, cy: -6, rx: 3, ry: 1.6, class: `lisc-jesien lisc-jesien--${i % 3}` });
    else if (rodzaj === 'motyle') el = s('g', { class: 'motyl' }, s('ellipse', { cx: x - 2, cy: 40 + (i * 13) % (H / 3), rx: 2.6, ry: 1.8 }), s('ellipse', { cx: x + 2, cy: 40 + (i * 13) % (H / 3), rx: 2.6, ry: 1.8 }));
    else el = s('circle', { cx: x, cy: H * 0.45 + ((i * 29) % (H / 3)), r: 1.3, class: 'swietlik' });
    /** @type {SVGElement} */ (el).style.animationDelay = opoznienie;
    /** @type {SVGElement} */ (el).style.animationDuration = rodzaj === 'motyle' || rodzaj === 'swietliki' ? `${4 + (i % 3)}s` : czas;
    g.append(el);
  }
  return g;
}

/** Konewka podlewająca roślinę w (x, y). @param {number} x @param {number} y */
function konewka(x, y) {
  return s('g', { class: 'konewka', transform: `translate(${x} ${y})` },
    s('g', { class: 'konewka__cialo' },
      s('path', { class: 'konewka__zbiornik', d: 'M-4 -50 h18 l-2 16 h-14 z' }),
      s('path', { class: 'konewka__dziob', d: 'M-4 -46 L-18 -56 L-20 -53 L-6 -42 z' }),
      s('path', { class: 'konewka__ucho', d: 'M14 -48 q8 2 2 12' })),
    ...[0, 1, 2, 3, 4].map((i) => { const k = s('circle', { class: 'konewka__kropla', cx: -18 + (i % 3) * 3, cy: -50, r: 1.4 }); /** @type {SVGElement} */ (k).style.animationDelay = `${0.45 + i * 0.12}s`; return k; }));
}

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
 * Roślina nawyku picia wody (0.23.0): staw z lilią wodną. Rośnie jak inne: kałuża, liście na wodzie, pąk, kwiat lotosu.
 * @param {number} etap
 */
function rysujWodna(etap) {
  const g = s('g', { class: 'roslina__wnetrze roslina--wodna' });
  const r = [7, 10, 12, 13, 14, 15][etap];
  g.append(s('ellipse', { class: 'staw', cx: 0, cy: -1, rx: r, ry: r * 0.32 }), s('ellipse', { class: 'staw__blask', cx: -r * 0.35, cy: -1.6, rx: r * 0.3, ry: 0.7 }));
  const lisc = (/** @type {number} */ x, /** @type {number} */ w) => s('path', { class: 'lisc-wodny', d: `M${x} -1.5 m${-w} 0 a${w} ${w * 0.38} 0 1 0 ${w * 2} 0 l${-w} 0 z` });
  if (etap >= 1) g.append(lisc(-4, 4));
  if (etap >= 2) g.append(lisc(5, 3.4));
  if (etap >= 5) g.append(lisc(-10, 3), s('path', { class: 'lodyga', d: 'M11 -1 C 11 -10 13 -16 12 -24' }), s('ellipse', { class: 'palka', cx: 12, cy: -25, rx: 1.4, ry: 3.6 }));
  if (etap === 3) g.append(s('path', { class: 'lodyga', d: 'M0 -2 C -1 -6 1 -9 0 -12' }), s('ellipse', { class: 'platek', cx: 0, cy: -14, rx: 2.6, ry: 4 }));
  if (etap >= 4) {
    const lotos = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ k) => s('g', { class: 'lotos', transform: `translate(${x} ${y}) scale(${k})` },
      ...[-50, -25, 0, 25, 50].map((kat) => s('ellipse', { class: 'lotos__platek', cx: 0, cy: -4, rx: 2.2, ry: 5, transform: `rotate(${kat})` })),
      s('circle', { class: 'lotos__srodek', cx: 0, cy: -1.5, r: 1.6 }));
    g.append(lotos(0, -2.5, 1));
    if (etap >= 5) g.append(lotos(-8, -1.5, 0.7));
  }
  return g;
}

/**
 * Okno rośliny nawyku: obecny etap, seria, dni do następnego etapu i ścieżka wzrostu (0.24.0).
 * @param {any} n @param {number} sr seria @param {number} etap @param {boolean} zwiedla
 */
export function pokazRoslineNawyku(n, sr, etap, zwiedla) {
  const woda = n.special === 'water';
  const nazwy = woda ? NAZWY_WODNE : NAZWY_ETAPOW;
  const rysuj = (/** @type {number} */ e) => s('svg', { viewBox: '-26 -52 52 58', class: 'roslina-okno__rys', 'aria-hidden': 'true' },
    s('g', { class: `roslina roslina--${n.color ?? 'lawenda'}` }, woda ? rysujWodna(e) : rysujRosline(e)));
  const nastepny = ETAPY[etap + 1];
  const tygodniowy = n.frequency?.type === 'weekly';
  // Mianownik („seria 3 dni”) i dopełniacz („brakuje 1 dnia”, „od 7 dni”).
  const [mian, dop] = tygodniowy ? [['tydzień', 'tygodnie', 'tygodni'], ['tygodnia', 'tygodni', 'tygodni']] : [['dzień', 'dni', 'dni'], ['dnia', 'dni', 'dni']];
  const forma = (/** @type {string[]} */ f, /** @type {number} */ x) => (x === 1 ? f[0] : [2, 3, 4].includes(x % 10) && ![12, 13, 14].includes(x % 100) ? f[1] : f[2]);
  const odm = (/** @type {number} */ x) => forma(mian, x);
  const odmD = (/** @type {number} */ x) => forma(dop, x);
  const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'roslina-okno', 'aria-labelledby': 'roslina-okno-tytul' },
    h('div', { class: 'roslina-okno__scena' }, rysuj(etap)),
    h('div', { class: 'roslina-okno__tresc' },
      h('h2', { id: 'roslina-okno-tytul', text: `${n.icon ?? ''} ${n.name}`.trim() }),
      h('p', { class: 'roslina-okno__etap' }, 'Etap: ', h('strong', { text: nazwy[etap] }), ` · seria ${sr} ${odm(sr)}`),
      zwiedla ? h('p', { class: 'drobny', text: 'Roślina trochę przywiędła po dwóch dniach przerwy. Wystarczy jedno wykonanie, żeby odżyła.' }) : null,
      nastepny ? h('p', {}, 'Do etapu „', h('strong', { text: nazwy[etap + 1] }), `” brakuje `, h('strong', { text: `${nastepny - sr} ${odmD(nastepny - sr)}` }), ' serii.')
        : h('p', { text: 'To najwyższy etap. Pilnuj serii, żeby roślina dalej kwitła.' }),
      nastepny ? (() => { const p = h('span', { class: 'poziom__pasek', role: 'progressbar', 'aria-valuemin': ETAPY[etap], 'aria-valuemax': nastepny, 'aria-valuenow': sr, 'aria-label': `Postęp do etapu ${nazwy[etap + 1]}` }, h('span'));
        /** @type {HTMLElement} */ (p.firstChild).style.width = `${Math.round(((sr - ETAPY[etap]) / (nastepny - ETAPY[etap])) * 100)}%`; return p; })() : null,
      h('ol', { class: 'roslina-okno__sciezka', 'aria-label': 'Etapy rośliny' }, ...ETAPY.map((prog, e) => h('li', { class: `roslina-okno__krok${e < etap ? ' za' : e === etap ? ' teraz' : ' przed'}`, 'aria-current': e === etap ? 'step' : null },
        rysuj(e), h('span', { class: 'roslina-okno__nazwa', text: nazwy[e] }), h('span', { class: 'roslina-okno__od', text: prog ? `od ${prog} ${odmD(prog)}` : 'start' })))),
      h('div', { class: 'dialog__stopka' }, h('button', { type: 'button', class: 'btn btn-glowny', text: 'Zamknij', on: { click: () => d.close() } })))));
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
}

/**
 * Rysuje ogród w kontenerze.
 * @param {HTMLElement} kontener @param {any[]} nawyki aktywne nawyki @param {any[]} logi @param {{ maly?: boolean }} [o]
 */
export function rysujOgrod(kontener, nawyki, logi, { maly = false } = {}) {
  const dzis = ymd();
  const W = 360, H = maly ? 110 : 150, Y = H - 22;
  const teraz = new Date();
  const pora = poraDnia(teraz.getHours());
  const noc = pora === 'noc';
  const rokPora = poraRoku(teraz.getMonth() + 1);
  const pogodaDnia = pogoda(dzis, rokPora);
  const { podlej, opada, rozkwit } = zaplanowane;
  zaplanowane.podlej = ''; zaplanowane.opada = ''; zaplanowane.rozkwit = false;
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
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMax slice', role: 'group', 'aria-label': 'Rośliny nawyków: dotknij rośliny, żeby zobaczyć jej etap',
    class: `ogrod__scena ogrod--${pora} ogrod--${rokPora} ogrod--${pogodaDnia}${rozkwit ? ' ogrod--rozkwit' : ''}` },
    s('defs', {}, s('linearGradient', { id: gradId, x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: '0', class: 'niebo-1' }), s('stop', { offset: '1', class: 'niebo-2' }))),
    s('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${gradId})` }),
    ...(noc ? Array.from({ length: 16 }, (_, i) => { const g = s('circle', { class: 'gwiazda', cx: (i * 73 + 11) % W, cy: 6 + ((i * 41) % (H / 2.4)), r: i % 4 ? 0.8 : 1.3 }); /** @type {SVGElement} */ (g).style.animationDelay = `${(i % 7) * 0.4}s`; return g; }) : []),
    s('circle', { class: 'slonce', cx: noc ? 300 : pora === 'swit' ? 60 : pora === 'zachod' ? 310 : 290, cy: pora === 'swit' || pora === 'zachod' ? Y - 30 : maly ? 26 : 34, r: noc ? 11 : 15 }),
    noc ? s('circle', { class: 'ksiezyc-cien', cx: 305, cy: (maly ? 26 : 34) - 3, r: 10 }) : null,
    s('g', { class: 'chmura' }, s('ellipse', { cx: 40, cy: 30, rx: 22, ry: 7 }), s('ellipse', { cx: 56, cy: 26, rx: 14, ry: 7 })),
    s('g', { class: 'chmura chmura--2' }, s('ellipse', { cx: 150, cy: maly ? 18 : 22, rx: 18, ry: 5.5 })),
    s('path', { class: 'wzgorze-1', d: `M0 ${Y - 22} Q 70 ${Y - 52} 150 ${Y - 26} T 360 ${Y - 30} V ${H} H 0 Z` }),
    s('path', { class: 'wzgorze-2', d: `M0 ${Y - 6} Q 110 ${Y - 30} 220 ${Y - 10} T 360 ${Y - 12} V ${H} H 0 Z` }),
    s('rect', { class: 'ziemia', x: 0, y: Y, width: W, height: H - Y }),
    rokPora === 'wiosna' ? s('g', { class: 'kwiatki' }, ...Array.from({ length: 12 }, (_, i) => s('circle', { cx: (i * 31 + 9) % W, cy: Y - 4 - ((i * 17) % 18), r: 1.4, class: `kwiatek kwiatek--${i % 3}` }))) : null,
    rokPora === 'zima' ? s('path', { class: 'snieg-warstwa', d: `M0 ${Y - 1} Q 90 ${Y - 5} 180 ${Y - 1} T 360 ${Y - 2} V ${Y + 3} H 0 Z` }) : null);
  // Pogoda i życie: deszcz albo śnieg; motyle w dzień (wiosna, lato), świetliki nocą latem, liście jesienią.
  if (pogodaDnia === 'deszcz') svg.append(czastki('deszcz', W, H, maly ? 18 : 28));
  else if (pogodaDnia === 'snieg') svg.append(czastki('snieg', W, H, maly ? 16 : 26));
  else if (rokPora === 'jesien') svg.append(czastki('liscie', W, H, maly ? 6 : 10));
  if (pogodaDnia === 'pogodnie' && !noc && (rokPora === 'wiosna' || rokPora === 'lato')) svg.append(czastki('motyle', W, H, 3));
  if (noc && rokPora === 'lato') svg.append(czastki('swietliki', W, H, 10));

  const krok = lista.length ? Math.min(52, (W - 40) / lista.length) : 0;
  const start = (W - krok * (lista.length - 1)) / 2;
  lista.forEach(({ n, etap, zwiedla, sr }, i) => {
    const nowa = !widziane.has(`${n.id}:${etap}`);
    widziane.add(`${n.id}:${etap}`);
    const g = s('g', {
      class: `roslina roslina--${n.color ?? 'lawenda'}${zwiedla ? ' roslina--zwiedla' : ''}${nowa ? ' roslina--nowa' : ''}${podlej === n.id ? ' roslina--podlana' : ''}${opada === n.id ? ' roslina--opada' : ''}`,
      transform: `translate(${(start + i * krok).toFixed(1)} ${Y + 2}) scale(${maly ? 0.9 : 1.15})`,
      role: 'button', tabindex: 0, 'aria-label': `${n.name}: ${(n.special === 'water' ? NAZWY_WODNE : NAZWY_ETAPOW)[etap]}, seria ${sr}. Pokaż etap rośliny.`,
    }, s('title', { text: `${n.name}: ${n.special === 'water' ? NAZWY_WODNE[etap] : NAZWY_ETAPOW[etap]}, seria ${sr}` }),
    s('rect', { class: 'roslina__cel', x: -18, y: -58, width: 36, height: 62 }), n.special === 'water' ? rysujWodna(etap) : rysujRosline(etap));
    // Dotknięcie rośliny (0.24.0): okno z etapem, serią i tym, ile brakuje do następnego etapu.
    g.addEventListener('click', () => pokazRoslineNawyku(n, sr, etap, zwiedla));
    g.addEventListener('keydown', (e) => { if (/** @type {KeyboardEvent} */ (e).key === 'Enter' || /** @type {KeyboardEvent} */ (e).key === ' ') { e.preventDefault(); pokazRoslineNawyku(n, sr, etap, zwiedla); } });
    g.style.setProperty('--t', `${4 + (i % 4) * 0.7}s`);
    g.style.setProperty('--i', String(i));
    svg.append(g);
    if (podlej === n.id) svg.append(konewka(start + i * krok + 10, Y - (maly ? 6 : 14)));
  });

  const najwyzsza = [...lista].sort((a, b) => b.sr - a.sr)[0];
  const opis = !lista.length
    ? 'Każdy nawyk zasadzi tu roślinę, która rośnie razem z serią.'
    : `${lista.length} ${lista.length === 1 ? 'roślina' : lista.length < 5 ? 'rośliny' : 'roślin'}. ${najwyzsza.sr ? `Najwyżej rośnie ${najwyzsza.n.name} (${najwyzsza.n.special === 'water' ? NAZWY_WODNE[najwyzsza.etap] : NAZWY_ETAPOW[najwyzsza.etap]}, seria ${najwyzsza.sr}).` : 'Pierwsze wykonanie zamieni nasiono w kiełek.'}`
      + (lista.some((x) => x.zwiedla) ? ' Część roślin trochę przywiędła — wystarczy jeden dzień, żeby odżyły.' : '');
  kontener.replaceChildren(h('figure', { class: `ogrod${maly ? ' ogrod--maly' : ''}`, 'aria-label': `Ogród nawyków. ${opis}` },
    maly ? '' : h('p', { class: 'ogrod__podpis', 'aria-hidden': 'true' }, 'Twój ', h('em', { text: 'ogród' })),
    svg, rozkwit ? h('div', { class: 'ogrod__platki', 'aria-hidden': 'true' }, ...Array.from({ length: 14 }, (_, i) => { const p = h('span'); p.style.left = `${(i * 7.3) % 100}%`; p.style.animationDelay = `${(i % 7) * 0.15}s`; return p; })) : '',
    h('figcaption', { class: 'ogrod__opis', text: opis })));
}
