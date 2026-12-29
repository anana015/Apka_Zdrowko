// @ts-check
/** Pasek poziomu i komunikat o awansie. XP liczy js/postepy.js z danych. */
import * as db from './db.js';
import { h, toast } from './utils.js';
import { poziom, XP } from './postepy.js';
import { plynnie, konfetti, bezRuchu } from './animacje.js';
import { s } from './utils.js';
import { odznaki, noweOdznaki, postep, NAZWY_GRUP } from './odznaki.js';

/** @param {number} x */
const tys = (x) => x.toLocaleString('pl-PL');

/** Etap roślinki dla poziomu: 0 kiełek … 5 rozkwitła (co 2 poziomy). @param {number} L */
export const etapRosliny = (L) => Math.min(5, Math.floor((L - 1) / 2));
/** Poziomy, od których zaczyna się każdy etap. */
const POCZATKI_ETAPOW = [1, 3, 5, 7, 9, 11];

/**
 * Rysunek roślinki etapu 0–5 (0.21.0: wspólny dla sceny awansu i podglądu poziomu).
 * Z każdym etapem wyższa łodyga i więcej liści, od etapu 3 kwiaty.
 * @param {number} etap @param {'awans'|'rosl'} p prefiks klas: „awans” z animacją wzrostu, „rosl” bez animacji
 * @param {string} [dodatkowa] klasa całego rysunku
 */
export function rysujRosline(etap, p, dodatkowa = '') {
  const wys = [34, 64, 92, 118, 118, 122][etap];
  const LISCIE = [[-13, 0.24, 25], [14, 0.39, -25], [-11, 0.56, 25], [14, 0.71, -25], [-12, 0.86, 28], [13, 0.93, -28]];
  const ile = [2, 3, 4, 4, 5, 6][etap];
  const lisc = (/** @type {number[]} */ [x, y, kat], /** @type {number} */ i) => {
    const cy = -Math.round(y * wys);
    const e = s('ellipse', { class: `${p}__lisc`, cx: x, cy, rx: etap === 0 ? 10 : 14, ry: etap === 0 ? 5 : 6, transform: `rotate(${kat} ${x} ${cy})` });
    if (p === 'awans') /** @type {SVGElement} */ (e).style.animationDelay = `${1.1 + i * 0.15}s`;
    return e;
  };
  const kwiaty = etap >= 3 ? [[0, -wys], ...(etap >= 4 ? [[-34, -wys + 22], [34, -wys + 18]] : []), ...(etap >= 5 ? [[-20, -wys + 52]] : [])].map(([x, y], i) => {
    const g = s('g', { class: `${p}__kwiat`, transform: `translate(${x} ${y})` },
      ...[0, 1, 2, 3, 4].map((j) => s('circle', { class: `${p}__platek`, cx: (Math.cos((j / 5) * Math.PI * 2) * 9).toFixed(1), cy: (Math.sin((j / 5) * Math.PI * 2) * 9).toFixed(1), r: 7 })),
      s('circle', { class: `${p}__srodek`, r: 6 }));
    if (p === 'awans') /** @type {SVGElement} */ (g).style.animationDelay = `${1.8 + i * 0.2}s`;
    return g;
  }) : [];
  const pak = etap === 1 ? [s('ellipse', { class: `${p}__pak`, cx: 0, cy: -wys - 4, rx: 5, ry: 8 })] : [];
  return s('svg', { class: `${p}__roslina ${dodatkowa}`.trim(), viewBox: '-80 -150 160 170', 'aria-hidden': 'true' },
    s('ellipse', { class: `${p}__ziemia`, cx: 0, cy: 8, rx: 60, ry: 10 }),
    s('ellipse', { class: `${p}__nasiono`, cx: 0, cy: 0, rx: 9, ry: 6 }),
    s('path', { class: `${p}__lodyga`, d: `M0 0 C -8 ${-wys / 3} 8 ${(-2 * wys) / 3} 0 ${-wys}` }),
    ...LISCIE.slice(0, ile).map(lisc), ...pak, ...kwiaty);
}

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
    h('button', { type: 'button', class: 'poziom__odznaka', 'aria-label': `Poziom ${p.poziom}. Zobacz swoją roślinkę`, text: String(p.poziom), on: { click: () => pokazRosline(wynik) } }),
    h('div', { class: 'poziom__tresc' },
      h('p', { class: 'poziom__nazwa' }, h('button', { type: 'button', class: 'poziom__rosl', on: { click: () => pokazRosline(wynik) } },
        h('strong', { text: `Poziom ${p.poziom} · ${p.nazwa}` }), h('span', { class: 'poziom__zobacz', 'aria-hidden': 'true', text: ' 🌱 ›' })),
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

let ostatnieOdznaki = 0;
/** Gratulacje za nowe odznaki (0.23.0); przy pierwszym uruchomieniu krótka informacja, ile już jest.
 * Liczenie odznak czyta wszystkie dane, więc najwyżej raz na 5 s i w wolnej chwili przeglądarki (audyt 0.24.0). */
async function gratulujOdznak() {
  if (Date.now() - ostatnieOdznaki < 5000) return;
  ostatnieOdznaki = Date.now();
  await new Promise((r) => ('requestIdleCallback' in window ? window.requestIdleCallback(() => r(null), { timeout: 2000 }) : setTimeout(r, 300)));
  const { nowe, pierwszyRaz, ile } = await noweOdznaki();
  if (pierwszyRaz) { if (ile) toast(`🏅 Masz już ${ile} ${ile === 1 ? 'odznakę' : ile < 5 ? 'odznaki' : 'odznak'}. Dotknij poziomu → Osiągnięcia.`); return; }
  if (!nowe.length) return;
  toast(nowe.length === 1 ? `🏅 Nowa odznaka: ${nowe[0].nazwa}` : `🏅 Nowe odznaki (${nowe.length}): ${nowe.map((o) => o.nazwa).join(', ')}`);
  if (!bezRuchu()) setTimeout(() => konfetti(30), 200);
}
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
  }).then(gratulujOdznak).catch(() => {});
}

/**
 * Scena awansu na pełnym ekranie (0.18.0): nasionko pęka i wyrasta w roślinę nowego poziomu, liczba poziomu
 * obraca się ze starej na nową, konfetti. Zamyka się dotknięciem, klawiszem albo sama po 5 s.
 * @param {number} stary @param {number} nowy
 */
export function scenaAwansu(stary, nowy) {
  const nazwa = poziom(50 * nowy * (nowy - 1)).nazwa;
  if (bezRuchu()) { toast(`Nowy poziom ${nowy}: ${nazwa}!`); return; }
  const rysunek = rysujRosline(etapRosliny(nowy), 'awans');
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

/**
 * Podgląd roślinki (0.21.0): po dotknięciu poziomu. Obecna roślinka, XP do następnego poziomu
 * i ścieżka wzrostu: etapy osiągnięte w kolorze, następne jako zarysy.
 * @param {{ suma: number, wDniu: number }} wynik
 */
export function pokazRosline(wynik, { zakladka = 'roslinka' } = {}) {
  const p = poziom(wynik.suma);
  const etap = etapRosliny(p.poziom);
  const sciezka = h('ol', { class: 'roslinka__sciezka', 'aria-label': 'Ścieżka wzrostu' },
    ...POCZATKI_ETAPOW.map((od, e) => {
      const stan = e < etap ? 'za' : e === etap ? 'teraz' : 'przed';
      const nazwa = stan === 'teraz' ? p.nazwa : poziom(50 * od * (od - 1)).nazwa;
      return h('li', { class: `roslinka__etap roslinka__etap--${stan}`, 'aria-current': stan === 'teraz' ? 'step' : null },
        rysujRosline(e, 'rosl', stan === 'przed' ? 'rosl--zarys' : ''),
        h('span', { class: 'roslinka__od', text: `od poz. ${od}` }), h('span', { class: 'roslinka__etap-nazwa', text: nazwa }));
    }));
  const nastepnyEtap = POCZATKI_ETAPOW[etap + 1];
  const doEtapu = nastepnyEtap ? 50 * nastepnyEtap * (nastepnyEtap - 1) - wynik.suma : 0;
  const pasek = h('span', { class: 'poziom__pasek', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': p.naPoziom, 'aria-valuenow': p.wPoziomie,
    'aria-label': `${tys(p.wPoziomie)} z ${tys(p.naPoziom)} XP do poziomu ${p.poziom + 1}` }, h('span'));
  /** @type {HTMLElement} */ (pasek.firstChild).style.width = `${Math.round(p.ulamek * 100)}%`;
  // Zakładki (0.23.0): Roślinka | Osiągnięcia.
  const panelOdznak = h('div', { class: 'roslinka__dol', id: 'roslinka-panel-odznaki', role: 'tabpanel', 'aria-labelledby': 'roslinka-tab-odznaki', hidden: true },
    h('p', { class: 'drobny', text: 'Liczę odznaki…' }));
  const tab = (/** @type {string} */ id, /** @type {string} */ tekst) => h('button', { type: 'button', role: 'tab', id: `roslinka-tab-${id}`, class: 'roslinka__tab', 'aria-controls': `roslinka-panel-${id}`, text: tekst });
  const tabRoslinka = tab('roslinka', 'Roślinka');
  const tabOdznaki = tab('odznaki', 'Osiągnięcia');
  const zakladki = h('div', { class: 'roslinka__zakladki', role: 'tablist', 'aria-label': 'Poziom' }, tabRoslinka, tabOdznaki);
  const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'roslinka', 'aria-labelledby': 'roslinka-tytul' },
    zakladki,
    h('div', { class: 'roslinka__scena' },
      h('div', { class: 'roslinka__swiatlo', 'aria-hidden': 'true' }),
      rysujRosline(etap, 'rosl', 'roslinka__duza'),
      h('p', { class: 'awans__napis', text: `Poziom ${p.poziom}` }),
      h('h2', { id: 'roslinka-tytul', class: 'awans__nazwa', text: p.nazwa })),
    h('div', { class: 'roslinka__dol', id: 'roslinka-panel-roslinka', role: 'tabpanel', 'aria-labelledby': 'roslinka-tab-roslinka' },
      pasek,
      h('p', { class: 'roslinka__xp' }, h('strong', { text: `${tys(p.wPoziomie)} / ${tys(p.naPoziom)} XP` }), ` · do poziomu ${p.poziom + 1} brakuje ${tys(p.naPoziom - p.wPoziomie)} XP`),
      nastepnyEtap ? h('p', { class: 'drobny', text: `Roślinka urośnie na poziomie ${nastepnyEtap} (jeszcze ${tys(doEtapu)} XP). Razem masz ${tys(wynik.suma)} XP.` })
        : h('p', { class: 'drobny', text: `Twoja roślinka jest w pełnym rozkwicie. Razem masz ${tys(wynik.suma)} XP.` }),
      h('h3', { class: 'roslinka__naglowek', text: 'Jak rośnie' }),
      sciezka),
    panelOdznak,
    h('div', { class: 'roslinka__stopka' }, h('button', { type: 'button', class: 'btn btn-glowny', text: 'Zamknij', on: { click: () => d.close() } }))));
  const scena = /** @type {HTMLElement} */ (d.querySelector('.roslinka__scena'));
  const panelRosliny = /** @type {HTMLElement} */ (d.querySelector('#roslinka-panel-roslinka'));
  const pokaz = (/** @type {string} */ z) => {
    const odz = z === 'odznaki';
    tabRoslinka.setAttribute('aria-selected', String(!odz)); tabOdznaki.setAttribute('aria-selected', String(odz));
    tabRoslinka.tabIndex = odz ? -1 : 0; tabOdznaki.tabIndex = odz ? 0 : -1;
    scena.hidden = odz; panelRosliny.hidden = odz; panelOdznak.hidden = !odz;
  };
  tabRoslinka.addEventListener('click', () => pokaz('roslinka'));
  tabOdznaki.addEventListener('click', () => pokaz('odznaki'));
  zakladki.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const z = tabRoslinka.getAttribute('aria-selected') === 'true' ? 'odznaki' : 'roslinka'; pokaz(z); (z === 'odznaki' ? tabOdznaki : tabRoslinka).focus(); } });
  pokaz(zakladka === 'odznaki' ? 'odznaki' : 'roslinka');
  odznaki().then((lista) => {
    const ile = lista.filter((o) => o.zdobyta).length;
    tabOdznaki.textContent = `Osiągnięcia ${ile}/${lista.length}`;
    const grupy = [...new Set(lista.map((o) => o.grupa))];
    panelOdznak.replaceChildren(
      h('p', { class: 'odznaki__podsumowanie' }, h('strong', { text: `${ile} z ${lista.length}` }), ' odznak zdobytych. Odznaki nie dają XP, to pamiątka po tym, co już masz za sobą.'),
      ...grupy.map((g) => h('section', { class: 'odznaki__grupa' }, h('h3', { text: NAZWY_GRUP[g] ?? g }),
        h('ul', { class: 'odznaki' }, ...lista.filter((o) => o.grupa === g).map((o) => h('li', { class: `odznaka${o.zdobyta ? ' odznaka--zdobyta' : ''}`, title: o.opis },
          h('span', { class: 'odznaka__medal', 'aria-hidden': 'true', text: o.ikona }),
          h('span', { class: 'odznaka__nazwa', text: o.nazwa }),
          h('span', { class: 'odznaka__opis', text: o.zdobyta ? o.opis : postep(o) }),
          o.zdobyta ? h('span', { class: 'sr-only', text: 'Zdobyta.' }) : h('span', { class: 'odznaka__pasek', 'aria-hidden': 'true' }, (() => { const x = h('span'); x.style.width = `${Math.round(Math.min(1, o.wartosc / o.prog) * 100)}%`; return x; })())))))));
  }).catch(() => { panelOdznak.replaceChildren(h('p', { class: 'drobny', text: 'Nie udało się policzyć odznak.' })); });
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
  /** @type {HTMLElement|null} */ (sciezka.querySelector('[aria-current]'))?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
