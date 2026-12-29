// @ts-check
/** Pasek poziomu i komunikat o awansie. XP liczy js/postepy.js z danych. */
import * as db from './db.js';
import { h, toast } from './utils.js';
import { poziom, XP } from './postepy.js';
import { plynnie, konfetti, bezRuchu } from './animacje.js';

import { rysujRoslinePoziomu, GATUNKI, gatunek, PELNY_ROZKWIT } from './roslina-poziomu.js';
import { zapiszTryb } from './tryb.js';
import { odznaki, noweOdznaki, postep, NAZWY_GRUP } from './odznaki.js';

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
        h('p', { class: 'drobny', text: `Razem ${tys(wynik.suma)} XP: nawyki ${tys(r.nawyki)}, serie ${tys(r.serie)}, wpisy dnia ${tys(r.wpisy)}, wdzięczność ${tys(r.wdziecznosc ?? 0)}, zadania ${tys(r.zadania ?? 0)}, książki ${tys(r.ksiazki ?? 0)}, koło życia ${tys(r.kolo ?? 0)}, kamienie milowe ${tys(r.kamienie)}, cele ${tys(r.cele)}.` }),
        h('p', { class: 'drobny', text: `Za co: nawyk wykonany +${XP.nawyk} (częściowo +${XP.nawykCzesc}), wpis dnia o śnie lub samopoczuciu +${XP.wpisDnia}, Dziennik wdzięczności +${XP.wdziecznosc}, zadanie +${XP.zadanie}, kamień milowy +${XP.kamien}, cel osiągnięty +${XP.cel} (główny +${XP.celGlowny}), serie ${XP.serie.map(([d, x]) => `${d} dni +${x}`).join(', ')}. Za leki punktów nie ma.` })))));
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
  const rysunek = rysujRoslinePoziomu(nowy, 'awans');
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
  // Ścieżka (0.25.0): roślinka rośnie na każdym poziomie — dwa poprzednie, obecny i trzy następne (zarysy).
  const od = Math.max(1, Math.min(p.poziom - 2, PELNY_ROZKWIT - 5));
  const sciezka = h('ol', { class: 'roslinka__sciezka', 'aria-label': 'Ścieżka wzrostu' },
    ...Array.from({ length: 6 }, (_, i) => od + i).map((L) => {
      const stan = L < p.poziom ? 'za' : L === p.poziom ? 'teraz' : 'przed';
      return h('li', { class: `roslinka__etap roslinka__etap--${stan}`, 'aria-current': stan === 'teraz' ? 'step' : null },
        rysujRoslinePoziomu(L, 'rosl', stan === 'przed' ? 'rosl--zarys' : ''),
        h('span', { class: 'roslinka__od', text: `poziom ${L}` }), h('span', { class: 'roslinka__etap-nazwa', text: poziom(50 * L * (L - 1)).nazwa }));
    }));
  const nazwaGatunku = GATUNKI.find((g) => g.id === gatunek())?.nazwa ?? '';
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
      rysujRoslinePoziomu(p.poziom, 'rosl', 'roslinka__duza'),
      h('p', { class: 'awans__napis', text: `Poziom ${p.poziom}` }),
      h('h2', { id: 'roslinka-tytul', class: 'awans__nazwa', text: p.nazwa })),
    h('div', { class: 'roslinka__dol', id: 'roslinka-panel-roslinka', role: 'tabpanel', 'aria-labelledby': 'roslinka-tab-roslinka' },
      pasek,
      h('p', { class: 'roslinka__xp' }, h('strong', { text: `${tys(p.wPoziomie)} / ${tys(p.naPoziom)} XP` }), ` · do poziomu ${p.poziom + 1} brakuje ${tys(p.naPoziom - p.wPoziomie)} XP`),
      h('p', { class: 'drobny', text: p.poziom < PELNY_ROZKWIT ? `${nazwaGatunku} urośnie z każdym poziomem, pełny rozkwit na poziomie ${PELNY_ROZKWIT}. Razem masz ${tys(wynik.suma)} XP.` : `${nazwaGatunku} jest w pełnym rozkwicie. Razem masz ${tys(wynik.suma)} XP.` }),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Zmień roślinkę', on: { click: async () => { d.close(); if (await wyborRosliny()) pokazRosline(wynik); } } }),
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

/**
 * Wybór roślinki poziomu (0.25.0): kilka gatunków, każdy rośnie z każdym poziomem. Zwraca true po zapisie.
 * @param {{ pierwszyRaz?: boolean }} [o]
 */
export function wyborRosliny({ pierwszyRaz = false } = {}) {
  return new Promise((rozwiaz) => {
    const L = 14;
    let wybrany = gatunek();
    const lista = h('div', { class: 'wybor-rosliny', role: 'radiogroup', 'aria-label': 'Roślinka' },
      ...GATUNKI.map((g) => {
        const pole = /** @type {HTMLInputElement} */ (h('input', { type: 'radio', name: 'gatunek', id: `gat-${g.id}`, value: g.id }));
        pole.checked = g.id === wybrany;
        pole.addEventListener('change', () => { wybrany = g.id; });
        return h('label', { class: 'wybor-rosliny__opcja', for: `gat-${g.id}` }, pole, rysujRoslinePoziomu(L, 'rosl', 'wybor-rosliny__rys', g.id),
          h('strong', { text: g.nazwa }), h('span', { class: 'drobny', text: g.opis }));
      }));
    const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog dialog--rosliny', 'aria-labelledby': 'rosliny-tytul' },
      h('div', { class: 'dialog__tresc' },
        h('h2', { id: 'rosliny-tytul', text: pierwszyRaz ? 'Jaką roślinkę chcesz wyhodować?' : 'Zmień roślinkę' }),
        h('p', { class: 'drobny', text: 'Roślinka rośnie z każdym Twoim poziomem: wyższa łodyga, nowe liście, pąki, kwiaty albo owoce. Zmienisz ją w każdej chwili, dotykając poziomu.' }),
        lista,
        h('div', { class: 'dialog__stopka' },
          h('button', { type: 'button', class: 'btn btn-drugorzedny', text: pierwszyRaz ? 'Zostaw słonecznik' : 'Anuluj', on: { click: async () => { if (pierwszyRaz) await zapiszTryb({ roslina: 'slonecznik' }); d.close(); rozwiaz(pierwszyRaz); } } }),
          h('button', { type: 'button', class: 'btn btn-glowny', text: 'Wybieram', on: { click: async () => { await zapiszTryb({ roslina: wybrany }); d.close(); rozwiaz(true); } } })))));
    d.addEventListener('cancel', (e) => { if (pierwszyRaz) e.preventDefault(); });
    d.addEventListener('close', () => { d.remove(); rozwiaz(false); });
    document.body.append(d);
    d.showModal();
  });
}
