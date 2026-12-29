// @ts-check
/**
 * Półka z książkami: „Czytam teraz” z postępem stron, półka przeczytanych w roku (grzbiety na deskach),
 * lista „Chcę przeczytać”, cel czytelniczy (cel roczny w trybie „books”). Strony dopisują się do nawyku czytania.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { $, h, s, toast, bezPowtorzen, dwaDotkniecia, pokazBlad } from './utils.js';
import { XP } from './postepy.js';
import { pasek } from './nawyki.js';
import { konfetti, dymekXP, bezRuchu } from './animacje.js';
import { okno, zamknijOkno, pole } from './okno.js';
import { otworzCel } from './rok.js';
import { OKLADKI, NAZWY_KOLOROW, kolor, barwy, okladka, hashuj, otworzKsiege, ustawStrone } from './ksiega.js';
import { przygotujZdjecie, adresZdjecia } from './tablica.js';
import { zmienStan, zdarzenia, historia } from './czytanie.js';
import { usunCytatyKsiazki } from './cytaty.js';
import { statystykiRoku } from './statystyki-czytania.js';
import { kolorZdjecia, wyslijOkladke, usunOkladke, daneZLinku, linkLubimy, okladkaZDanych } from './lubimyczytac.js';

export const tytul = 'Książki';

const FORMATY = [['', '—'], ['paper', 'Papier'], ['ebook', 'E-book'], ['audio', 'Audiobook']];
/** Podpowiedzi gatunku (można wpisać własny); nazwy jak w kategoriach Lubimyczytać. */
const GATUNKI = ['literatura piękna', 'literatura obyczajowa, romans', 'kryminał, sensacja, thriller', 'fantasy, science fiction', 'horror', 'literatura młodzieżowa',
  'reportaż', 'biografia, autobiografia, pamiętnik', 'historia', 'poradnik', 'psychologia', 'rozwój osobisty', 'zdrowie, medycyna', 'popularnonaukowa', 'biznes, finanse',
  'literatura faktu', 'poezja', 'komiks', 'literatura dziecięca', 'kuchnia, kulinaria', 'religia', 'filozofia, etyka'];
/** Numer tomu do pokazania: „2”, „2,5”. @param {number|null|undefined} x */
const tom = (x) => (x == null ? '' : String(x).replace('.', ','));

let rok = Number(ymd().slice(0, 4));
/** Książka, która przed chwilą trafiła na półkę (animacja „wsunięcia”). */
let nowoOdlozona = '';
/** Regał wszystkich lat zamiast półki jednego roku (0.22.0). */
let regal = false;

export function init() {
  $('#ks-dodaj').addEventListener('click', () => otworzKsiazke(null, 'want'));
  $('#ks-dodaj-czytam').addEventListener('click', () => otworzKsiazke(null, 'reading'));
  $('#ks-dodaj-chce').addEventListener('click', () => otworzKsiazke(null, 'want'));
  $('#ks-poprzedni').addEventListener('click', () => { rok--; render(); });
  $('#ks-nastepny').addEventListener('click', () => { rok++; render(); });
  $('#ks-regal').addEventListener('click', () => { regal = !regal; render(); });
  // Grzbiety mają inny rozmiar na komputerze: po przejściu przez 1024 px (obrót tabletu, zmiana okna) półka rysuje się od nowa.
  window.matchMedia?.('(min-width: 1024px)').addEventListener?.('change', () => { if (location.hash.split('?')[0] === '#ksiazki') render(); });
}

export async function render() {
  const [ksiazki, cele] = await Promise.all([db.wszystkie('books'), db.wszystkie('goals')]);
  const dzis = ymd();
  const teraz = ksiazki.filter((k) => k.status === 'reading').sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  const chce = ksiazki.filter((k) => k.status === 'want').sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const przeczytane = ksiazki.filter((k) => k.status === 'done' && String(k.finished_on ?? '').startsWith(String(rok)))
    .sort((a, b) => String(a.finished_on).localeCompare(String(b.finished_on)));
  const odlozone = ksiazki.filter((k) => k.status === 'dropped');

  // Cel czytelniczy.
  const cel = cele.find((c) => c.progress_mode === 'books' && c.year === rok && c.status !== 'dropped');
  $('#ks-cel').replaceChildren(cel
    ? h('div', { class: 'cel-czytania' },
      h('p', { class: 'cel-czytania__liczba' }, h('strong', { text: String(przeczytane.length) }), ` z ${cel.metric_target} książek w ${rok}`),
      pasek(przeczytane.length / Number(cel.metric_target || 1), 'pasek-celu', `ks-cel:${rok}`),
      h('p', { class: 'drobny', text: tempo(przeczytane.length, Number(cel.metric_target), rok, dzis) }))
    : h('div', { class: 'cel-czytania cel-czytania--pusty' },
      h('p', { text: `Przeczytane w ${rok}: ${przeczytane.length}.` }),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Ustaw cel czytelniczy', on: { click: () => otworzCel(null, { year: rok, area: 'rozwoj', progress_mode: 'books', metric_target: 12, title: `Przeczytać 12 książek w ${rok}` }) } })));

  // Czytam teraz.
  $('#ks-teraz').replaceChildren(...(teraz.length ? teraz.map((k) => kartaCzytanej(k))
    : [h('p', { class: 'pusty pusty--maly', text: chce.length ? 'Nic teraz nie czytasz. Wybierz coś z listy „Chcę przeczytać”.' : 'Dodaj książkę, którą czytasz, albo taką, którą chcesz przeczytać.' })]));

  // Biblioteka: czytane teraz (z zakładką) i przeczytane w roku, na drewnianych półkach.
  $('#ks-rok').textContent = String(rok);
  const strony = przeczytane.reduce((s, k) => s + Number(k.pages_total ?? 0), 0);
  const oceny = przeczytane.map((k) => k.rating).filter(Boolean);
  $('#ks-statystyki').textContent = przeczytane.length
    ? `${przeczytane.length} ${odmiana(przeczytane.length)}${strony ? ` · ${strony.toLocaleString('pl-PL')} stron` : ''}${oceny.length ? ` · średnia ocena ${(oceny.reduce((a, b) => a + b, 0) / oceny.length).toFixed(1).replace('.', ',')}` : ''}`
    : '';
  const naPolce = [...(rok === Number(dzis.slice(0, 4)) ? teraz : []), ...przeczytane];
  const brakuje = Math.max(0, (cel ? Number(cel.metric_target) : 0) - przeczytane.length);
  const przelacz = $('#ks-regal');
  przelacz.textContent = regal ? 'Pokaż jeden rok' : 'Regał wszystkich lat';
  przelacz.setAttribute('aria-pressed', String(regal));
  $('#ks-polka-tytul').classList.toggle('ks-regal-tytul', regal);
  /** @type {HTMLElement} */ ($('.ks-polka .przyciski-roku')).hidden = regal;
  if (regal) {
    // Regał: półka na każdy rok z przeczytanymi książkami, od najnowszego, podpisana rokiem i liczbą książek.
    const lata = [...new Set(ksiazki.filter((k) => k.status === 'done' && k.finished_on).map((k) => Number(String(k.finished_on).slice(0, 4))))].sort((a, b) => b - a);
    $('#ks-rok').textContent = lata.length ? `${lata[lata.length - 1]}–${lata[0]}` : String(rok);
    $('#ks-statystyki').textContent = `${lata.length} ${lata.length === 1 ? 'rok' : lata.length < 5 && lata.length > 1 ? 'lata' : 'lat'} czytania`;
    $('#ks-polka').replaceChildren(...(lata.length ? lata.map((r) => {
      const wRoku = ksiazki.filter((k) => k.status === 'done' && String(k.finished_on ?? '').startsWith(String(r))).sort((a, b) => String(a.finished_on).localeCompare(String(b.finished_on)));
      return h('div', { class: 'regal__rok' },
        h('h3', { class: 'regal__podpis' }, h('button', { type: 'button', class: 'link', text: String(r), 'aria-label': `Pokaż półkę ${r}`, on: { click: () => { rok = r; regal = false; render(); } } }),
          ` · ${wRoku.length} ${odmiana(wRoku.length)}`),
        biblioteka(wRoku, 0, r));
    }) : [h('p', { class: 'drobny', text: 'Na regale staną przeczytane książki ze wszystkich lat.' })]));
  } else {
    $('#ks-polka').replaceChildren(biblioteka(naPolce, Math.min(brakuje, 18)),
      naPolce.length ? '' : h('p', { class: 'drobny', text: 'Przeczytane książki staną tu na półce. Dotknij książki, żeby ją otworzyć.' }));
  }
  renderStatystyki(ksiazki);

  // Chcę przeczytać.
  $('#ks-chce').replaceChildren(...(chce.length
    ? [h('ul', { class: 'lista-ksiazek' }, chce.map((k) => h('li', { class: 'ksiazka-wiersz' },
      okladka(k, 'okladka okladka--mala'),
      h('button', { type: 'button', class: 'ksiazka-wiersz__opis', 'aria-label': `Otwórz: ${k.title}`, on: { click: (/** @type {Event} */ e) => otworz(k, /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.currentTarget).previousElementSibling)) } },
        h('span', { class: 'ksiazka-wiersz__tytul', text: k.title }), k.author ? h('span', { class: 'drobny', text: k.author }) : null),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Zaczynam', on: { click: bezPowtorzen(async () => {
        await db.zapisz('books', { ...k, ...zmienStan(k, 'reading'), pages_read: k.pages_read ?? 0 });
        toast(`Miłego czytania: „${k.title}”`);
      }) } }))))]
    : [h('p', { class: 'drobny', text: 'Lista pusta. Zapisuj tu książki, które ktoś Ci polecił.' })]));

  // Odłożone (0.20.0): lista jak „Chcę przeczytać”, zwinięta; przy każdej historia i „Wznów czytanie”.
  const przerwana = (/** @type {any} */ k) => historia(k).at(-1)?.do ?? '';
  odlozone.sort((a, b) => przerwana(b).localeCompare(przerwana(a)));
  $('#ks-odlozone').replaceChildren(odlozone.length ? h('details', { class: 'rozwijane rozwin odlozone' },
    h('summary', {}, h('span', { text: `⏸ Odłożone (${odlozone.length})` }), h('span', { class: 'drobny', text: 'zaczęte, ale przerwane' })),
    h('ul', { class: 'lista-ksiazek' }, odlozone.map((k) => h('li', { class: 'ksiazka-wiersz' },
      okladka(k, 'okladka okladka--mala'),
      h('button', { type: 'button', class: 'ksiazka-wiersz__opis', 'aria-label': `Otwórz: ${k.title}`, on: { click: (/** @type {Event} */ e) => otworz(k, /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.currentTarget).previousElementSibling)) } },
        h('span', { class: 'ksiazka-wiersz__tytul', text: k.title }), k.author ? h('span', { class: 'drobny', text: k.author }) : null,
        Number(k.pages_read) ? h('span', { class: 'drobny', text: `Strona ${k.pages_read}${k.pages_total ? ` z ${k.pages_total}` : ''}` }) : null,
        h('span', { class: 'ksiazka-wiersz__historia' }, ...zdarzenia(k).map((z) => h('span', { class: `historia-czytania__${z.rodzaj}` }, h('strong', { text: z.co }), ` ${z.kiedy}`)))),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: '▶ Wznów czytanie', on: { click: bezPowtorzen(async () => {
        await db.zapisz('books', { ...k, ...zmienStan(k, 'reading') });
        toast(`Wracasz do „${k.title}”. Miłego czytania!`);
      }) } }))))) : '');
}

/** @param {number} n */
const odmiana = (n) => (n === 1 ? 'książka' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'książki' : 'książek');

/** Tempo względem celu. @param {number} ile @param {number} cel @param {number} r @param {string} dzis */
function tempo(ile, cel, r, dzis) {
  if (ile >= cel) return 'Cel osiągnięty. Brawo!';
  const rokDzis = Number(dzis.slice(0, 4));
  if (r < rokDzis) return 'Rok zakończony.';
  if (r > rokDzis) return `Brakuje ${cel - ile}.`;
  const dzien = Math.floor((Date.parse(`${dzis}T12:00`) - Date.parse(`${r}-01-01T12:00`)) / 864e5) + 1;
  const wedlugPlanu = Math.floor((cel * dzien) / 365);
  return ile >= wedlugPlanu ? `Idziesz zgodnie z planem (wg planu ${wedlugPlanu} do dziś).` : `Według planu ${wedlugPlanu} do dziś; brakuje ${wedlugPlanu - ile}. Bez presji.`;
}

/** Otwiera książkę z animacją z elementu na półce. @param {any} k @param {HTMLElement|null} zrodlo */
function otworz(k, zrodlo) {
  otworzKsiege(k, zrodlo, { onEdytuj: (x) => otworzKsiazke(x), onSkonczona: (x, miejsce) => skonczona(x, miejsce) });
}

const MIESIACE = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const NAZWY_FORMATOW = /** @type {Record<string, string>} */ ({ paper: 'papier', ebook: 'e-book', audio: 'audiobook' });

/** Statystyki czytania w wybranym roku (0.22.0). @param {any[]} ksiazki */
function renderStatystyki(ksiazki) {
  const st = statystykiRoku(ksiazki, rok);
  $('#ks-staty-rok').textContent = String(rok);
  if (!st.ile) { $('#ks-staty').replaceChildren(h('p', { class: 'drobny', text: `Statystyki pojawią się, gdy skończysz pierwszą książkę w ${rok}.` })); return; }
  const tys = (/** @type {number} */ x) => x.toLocaleString('pl-PL');
  const zeStronami = st.miesiace.some((m) => m.strony);
  const max = Math.max(1, ...st.miesiace.map((m) => (zeStronami ? m.strony : m.ksiazki)));
  const W = 336, H = 150, dol = 128, krok = W / 12;
  const wykres = s('svg', { class: 'ks-wykres', viewBox: `0 0 ${W} ${H}`, role: 'img',
    'aria-label': `${zeStronami ? 'Strony' : 'Książki'} w miesiącach ${rok}: ${st.miesiace.map((m, i) => `${MIESIACE[i]} ${zeStronami ? m.strony : m.ksiazki}`).join(', ')}` },
    s('line', { class: 'ks-wykres__os', x1: 0, y1: dol, x2: W, y2: dol }),
    ...st.miesiace.flatMap((m, i) => {
      const v = zeStronami ? m.strony : m.ksiazki;
      const wys = Math.round((v / max) * 96);
      const x = i * krok + krok * 0.2;
      return [
        s('rect', { class: `ks-wykres__slupek${v ? '' : ' ks-wykres__slupek--pusty'}`, x: x.toFixed(1), y: dol - Math.max(wys, 2), width: (krok * 0.6).toFixed(1), height: Math.max(wys, 2), rx: 3 }),
        m.ksiazki ? s('text', { class: 'ks-wykres__liczba', x: (x + krok * 0.3).toFixed(1), y: dol - Math.max(wys, 2) - 5, 'text-anchor': 'middle', text: String(m.ksiazki) }) : null,
        s('text', { class: 'ks-wykres__miesiac', x: (x + krok * 0.3).toFixed(1), y: H - 6, 'text-anchor': 'middle', text: MIESIACE[i] }),
      ].filter((e) => e != null);
    }));
  const kafel = (/** @type {string} */ etykieta, /** @type {string} */ wartosc, /** @type {string[]} */ [podpis] = []) => h('div', { class: 'ks-kafel' },
    h('span', { class: 'ks-kafel__etykieta', text: etykieta }), h('strong', { class: 'ks-kafel__wartosc', text: wartosc }), podpis ? h('span', { class: 'drobny', text: podpis }) : null);
  $('#ks-staty').replaceChildren(
    h('p', { class: 'drobny', text: zeStronami ? 'Słupki: strony w miesiącu skończenia książki. Liczba nad słupkiem: ile książek.' : 'Słupki: książki skończone w miesiącu.' }),
    wykres,
    h('div', { class: 'ks-kafle' },
      kafel('Przeczytane', `${st.ile} ${odmiana(st.ile)}`, st.strony ? [`${tys(st.strony)} stron`] : []),
      st.srednioDni != null ? kafel('Średni czas', `${st.srednioDni} ${st.srednioDni === 1 ? 'dzień' : 'dni'}`, ['na książkę, bez przerw']) : null,
      st.stronDziennie != null ? kafel('Tempo', `${String(st.stronDziennie).replace('.', ',')} str./dzień`, ['w dni czytania']) : null,
      st.autor ? kafel('Ulubiony autor', st.autor.nazwa, [`${st.autor.ile} ${odmiana(st.autor.ile)}`]) : null,
      st.gatunek ? kafel('Najczęstszy gatunek', st.gatunek.nazwa, [`${st.gatunek.ile} ${odmiana(st.gatunek.ile)}`]) : null,
      st.format ? kafel('Najczęstsza forma', NAZWY_FORMATOW[st.format.nazwa] ?? st.format.nazwa, [`${st.format.ile} ${odmiana(st.format.ile)}`]) : null,
      st.najdluzsza ? kafel('Najdłuższa', st.najdluzsza.title, [`${tys(Number(st.najdluzsza.pages_total))} stron`]) : null,
      st.najszybsza ? kafel('Najszybciej przeczytana', st.najszybsza.k.title, [`${st.najszybsza.d} ${st.najszybsza.d === 1 ? 'dzień' : 'dni'}`]) : null,
      st.ulubiona ? kafel('Najwyżej oceniona', st.ulubiona.title, ['★'.repeat(st.ulubiona.rating)]) : null,
    ));
}

/**
 * Biblioteka: rzędy na deskach, grzbiety różnej wysokości i grubości, co któraś ulubiona książka okładką do przodu,
 * pochylona książka na końcu rzędu i podpórka. Puste miejsca (do celu) jako kontury. Rośliny rozstawia
 * `rozstawRosliny` po ułożeniu rzędów: na każdej półce z książkami inna (0.20.0).
 * @param {any[]} ksiazki @param {number} puste @param {number} [rokPolki]
 */
function biblioteka(ksiazki, puste, rokPolki = rok) {
  /** @type {HTMLElement[]} */ const elementy = [];
  ksiazki.forEach((k) => {
    const frontem = k.status === 'done' && (k.rating === 5 ? hashuj(k.id) % 2 === 0 : hashuj(k.id) % 7 === 0);
    elementy.push(frontem ? okladkaNaPolce(k) : grzbiet(k));
  });
  for (let i = 0; i < puste; i++) elementy.push(h('span', { class: 'grzbiet grzbiet--miejsce', 'aria-hidden': 'true' }));
  if (ksiazki.length) {
    // Ostatnia książka lekko oparta o sąsiadkę, za nią podpórka.
    const ost = elementy.filter((e) => e.classList.contains('grzbiet') && !e.classList.contains('grzbiet--miejsce')).pop();
    ost?.classList.add('grzbiet--pochylony');
    elementy.push(h('span', { class: 'podporka', 'aria-hidden': 'true' }));
  }
  const ruch = !bezRuchu();
  elementy.forEach((e, i) => { if (ruch) e.style.animationDelay = `${Math.min(i, 20) * 40}ms`; });
  const polka = h('div', { class: 'polka', role: 'group', 'aria-label': `Książki na półce: ${rokPolki}` }, ...elementy);
  {
    let szerokosc = 0;
    // Rzędy zależą od szerokości ekranu, więc rośliny rozstawiamy po ułożeniu i po każdej zmianie szerokości.
    const obserwator = new ResizeObserver(([w]) => {
      if (!polka.isConnected) { obserwator.disconnect(); return; } // półka zastąpiona nową (audyt 0.24.0)
      const nowa = Math.round(w.contentRect.width);
      if (!nowa || nowa === szerokosc) return;
      szerokosc = nowa;
      rozstawRosliny(polka);
    });
    obserwator.observe(polka);
  }
  return h('div', { class: 'biblioteka' }, polka);
}

/** Rośliny na kolejnych półkach: każda inna. */
const ROSLINY = ['roslina', 'saguaro', 'lawenda', 'pnacze', 'storczyk', 'sukulent'];

/**
 * Jedna roślina na każdej półce (rzędzie): na pierwszej zawsze, na kolejnych, gdy stoją na nich co najmniej 3 książki.
 * Rzędy liczy po dolnej krawędzi elementów (książki stoją do dołu), po każdym wstawieniu mierzy od nowa.
 * @param {HTMLElement} polka
 */
function rozstawRosliny(polka) {
  polka.querySelectorAll(':scope > .ozdoba').forEach((e) => e.remove());
  for (const e of /** @type {HTMLElement[]} */ ([...polka.children])) e.style.marginTop = '';
  const ksiazki = () => /** @type {HTMLElement[]} */ ([...polka.children]).filter((e) => !e.matches('.ozdoba, .podporka, .grzbiet--miejsce'));
  if (!polka.children.length) {
    // Pusta półka (rok bez książek): sama roślinka, stojąca na desce.
    polka.append(h('span', { class: 'ozdoba ozdoba--roslina ozdoba--roslina-sama', 'aria-hidden': 'true' }));
  }
  for (let r = 0; r < 30 && ksiazki().length; r++) {
    /** @type {HTMLElement[][]} */ const rzedy = [];
    let dol = -Infinity;
    for (const e of ksiazki()) {
      const d = e.offsetTop + e.offsetHeight;
      if (Math.abs(d - dol) > 40) { rzedy.push([]); dol = d; }
      rzedy[rzedy.length - 1].push(e);
    }
    const rzad = rzedy[r];
    if (!rzad || (r > 0 && rzad.length < 3)) break;
    const roslina = h('span', { class: `ozdoba ozdoba--roslina ozdoba--${ROSLINY[r % ROSLINY.length]}`, 'aria-hidden': 'true' });
    roslina.style.animationDelay = bezRuchu() ? '' : `${Math.min(r * 4 + 4, 20) * 40}ms`;
    const dolRzedu = rzad[0].offsetTop + rzad[0].offsetHeight;
    // Najpierw po 3.–6. książce; jeśli roślina nie mieści się w tym rzędzie (spadłaby na następną półkę), przesuwamy ją wcześniej.
    for (let i = Math.min(rzad.length - 1, 2 + ((r * 3) % 4)); i >= -1; i--) {
      if (i >= 0) rzad[i].after(roslina); else rzad[0].before(roslina);
      if (Math.abs(roslina.offsetTop + roslina.offsetHeight - dolRzedu) <= 40) break;
    }
  }
  wyrownajDoDesek(polka);
}

/**
 * Deski są narysowane co `--rzad` (tło półki), a rząd ma wysokość najwyższej rzeczy na nim. Niższy rząd „unosiłby”
 * kolejne nad deskami, więc pierwszy element każdego rzędu dostaje margines od góry: każdy rząd ma dokładnie
 * wysokość jednej półki i wszystko stoi na swojej desce (0.21.0).
 * @param {HTMLElement} polka
 */
function wyrownajDoDesek(polka) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const rzad = parseFloat(getComputedStyle(polka).getPropertyValue('--rzad')) * rem;
  if (!rzad) return;
  /** @type {HTMLElement[][]} */ const rzedy = [];
  let dol = -Infinity;
  for (const e of /** @type {HTMLElement[]} */ ([...polka.children])) {
    const d = e.offsetTop + e.offsetHeight;
    if (Math.abs(d - dol) > 40) { rzedy.push([]); dol = d; }
    rzedy[rzedy.length - 1].push(e);
  }
  const wysokosc = (/** @type {HTMLElement} */ e) => e.offsetHeight + parseFloat(getComputedStyle(e).marginBottom || '0');
  for (const r of rzedy) {
    const max = Math.max(...r.map(wysokosc));
    if (max < rzad) r[0].style.marginTop = `${(rzad - wysokosc(r[0])).toFixed(1)}px`;
  }
}

/** Grzbiet: wysokość z długości tytułu i stron, grubość ze stron; pasy i tytuł; zakładka przy czytanej. @param {any} k */
function grzbiet(k) {
  const strony = Number(k.pages_total) || 280;
  const el = h('button', {
    type: 'button', class: `grzbiet grzbiet--w${hashuj(k.id) % 3}${nowoOdlozona === k.id ? ' grzbiet--nowy' : ''}${k.status === 'reading' ? ' grzbiet--czytam' : ''}`,
    'aria-label': `${k.title}${k.author ? `, ${k.author}` : ''}${k.status === 'reading' ? ', czytasz teraz' : ''}${k.rating ? `, ocena ${k.rating} z 5` : ''}. Otwórz.`,
    title: k.title, on: { click: (/** @type {Event} */ e) => otworz(k, /** @type {HTMLElement} */ (e.currentTarget)) },
  }, h('span', { class: 'grzbiet__tytul', text: k.title }),
  k.author ? h('span', { class: 'grzbiet__autor', text: k.author.split(' ').pop() ?? '' }) : null,
  k.status === 'reading' ? h('span', { class: 'grzbiet__wstazka', 'aria-hidden': 'true' }) : null);
  barwy(el, k);
  const L = k.title.length;
  // Na komputerze (od 1024 px) półka jest szersza, a grzbiety o 1/4 większe, żeby tytuły były czytelne (0.23.0).
  const duzy = !!window.matchMedia?.('(min-width: 1024px)').matches;
  const skala = duzy ? 1.25 : 1;
  const szer = Math.round(skala * Math.min(52, Math.max(26, 16 + strony / 20 + (L > 22 ? 8 : L > 14 ? 4 : 0))));
  const wys = Math.round(skala * Math.min(132, Math.max(96, 92 + (hashuj(k.title) % 5) * 6 + strony / 80 + Math.min(12, L / 2))));
  el.style.width = `${szer}px`;
  el.style.height = `${wys}px`;
  // Nazwisko autora zawsze poziomo, na szerokość grzbietu: czcionka zmniejsza się do długości nazwiska,
  // a gdy musiałaby być mniejsza niż 6 px (nieczytelna), autora na grzbiecie nie ma (0.23.0).
  const autorEl = /** @type {HTMLElement|null} */ (el.querySelector('.grzbiet__autor'));
  let miejsceAutora = 0;
  if (autorEl) {
    const rozmiar = rozmiarAutora(autorEl.textContent ?? '', szer, duzy ? 10.5 : 8.5);
    if (rozmiar == null) autorEl.remove();
    else { autorEl.style.fontSize = `${rozmiar.toFixed(1)}px`; miejsceAutora = rozmiar + 10; }
  }
  dopasujTytul(/** @type {HTMLElement} */ (el.querySelector('.grzbiet__tytul')), L, wys - 30 - miejsceAutora, szer, Math.max(...k.title.split(/\s+/).map((/** @type {string} */ w) => w.length)), duzy ? 15 : 12);
  if (nowoOdlozona === k.id) nowoOdlozona = '';
  return el;
}

/**
 * Tytuł na grzbiecie zawsze czytelny: czcionka zmniejsza się do długości tytułu, a długi tytuł przechodzi
 * do dwóch linii, jeśli grzbiet jest dość gruby. Czcionka nie schodzi poniżej 7 px.
 * @param {HTMLElement} el @param {number} L liczba znaków @param {number} miejsce dostępna wysokość (px) @param {number} szer szerokość grzbietu (px) @param {number} [najdluzszeSlowo]
 */
export function dopasujTytul(el, L, miejsce, szer, najdluzszeSlowo = L, maks = 12) {
  const naZnak = 0.56; // średnia szerokość znaku względem rozmiaru czcionki (szeryfowa, pogrubiona)
  let rozmiar = Math.min(maks, miejsce / (L * naZnak));
  let linie = 1;
  if (rozmiar < 9 && szer >= 30 && L > najdluzszeSlowo) {
    // Dwie linie łamane tylko między słowami: najdłuższe słowo musi zmieścić się w jednej linii.
    const dwie = Math.min(maks - 1, (2 * miejsce) / (L * naZnak) * 0.9, (szer - 8) / 2.3, miejsce / (najdluzszeSlowo * naZnak));
    if (dwie > rozmiar) { rozmiar = dwie; linie = 2; }
  }
  el.style.fontSize = `${Math.max(7, rozmiar).toFixed(1)}px`;
  el.classList.toggle('grzbiet__tytul--2', linie === 2);
}

/**
 * Rozmiar czcionki nazwiska na grzbiecie (wielkie litery, poziomo) albo null, gdy byłoby nieczytelne (< 6 px).
 * @param {string} tekst @param {number} szer szerokość grzbietu (px) @param {number} maks największy rozmiar
 */
export function rozmiarAutora(tekst, szer, maks) {
  const n = tekst.length;
  if (!n) return null;
  const rozmiar = Math.min(maks, (szer - 6) / (n * 0.68)); // 0,68 em: średnia szerokość wielkiej litery
  return rozmiar >= 6 ? rozmiar : null;
}

/** Ulubiona książka postawiona okładką do przodu. @param {any} k */
function okladkaNaPolce(k) {
  const el = h('button', {
    type: 'button', class: `na-polce-frontem${nowoOdlozona === k.id ? ' grzbiet--nowy' : ''}`, 'aria-label': `${k.title}${k.author ? `, ${k.author}` : ''}${k.rating ? `, ocena ${k.rating} z 5` : ''}. Otwórz.`,
    on: { click: (/** @type {Event} */ e) => otworz(k, /** @type {HTMLElement} */ (e.currentTarget)) },
  }, okladka(k, 'okladka okladka--polka'));
  if (nowoOdlozona === k.id) nowoOdlozona = '';
  return el;
}

/** Karta „Czytam teraz”: okładka (otwiera książkę), postęp, szybkie +10. @param {any} k */
function kartaCzytanej(k) {
  const razem = Number(k.pages_total) || 0;
  const przeczytane = Number(k.pages_read) || 0;
  const okl = okladka(k);
  const dodaj = bezPowtorzen(async (/** @type {Event} */ e) => {
    const miejsce = /** @type {HTMLElement} */ (e.currentTarget).getBoundingClientRect();
    if (!bezRuchu()) okl.classList.add('okladka--kartkuje');
    const { nowa, roznica, nawyk } = await ustawStrone(k, przeczytane + 10);
    if (roznica) toast(`+${roznica} str.${nawyk ? ` · dopisane do nawyku „${nawyk.name}”` : ''}`);
    if (razem && nowa >= razem) await skonczona(k, miejsce);
  }, 300);
  return h('article', { class: 'ksiazka-teraz' },
    h('button', { type: 'button', class: 'ksiazka-teraz__okladka', 'aria-label': `Otwórz: ${k.title}`, on: { click: () => otworz(k, okl) } }, okl),
    h('div', { class: 'ksiazka-teraz__opis' },
      h('h3', { class: 'ksiazka-teraz__tytul', text: k.title }),
      k.author ? h('p', { class: 'drobny', text: k.author }) : null,
      razem ? h('div', { class: 'ksiazka-teraz__postep' }, pasek(przeczytane / razem, 'pasek-celu', `ks:${k.id}`), h('span', { class: 'drobny', text: `${przeczytane} / ${razem} str. · ${Math.round((przeczytane / razem) * 100)}%` }))
        : h('p', { class: 'drobny', text: przeczytane ? `Strona ${przeczytane}` : 'Dodaj liczbę stron, żeby widzieć postęp.' }),
      h('div', { class: 'ksiazka-teraz__akcje' },
        h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: '+10 str.', on: { click: dodaj } }),
        h('button', { type: 'button', class: 'btn btn-glowny btn-maly', text: 'Otwórz', on: { click: () => otworz(k, okl) } }))));
}

/** Książka przeczytana: ocena, potem odstawienie na półkę z animacją. @param {any} k @param {DOMRect} miejsce @param {number} [strona] */
async function skonczona(k, miejsce, strona) {
  const radio = STARS();
  okno(`Przeczytana: „${k.title}”`, [
    h('p', { text: 'Jak oceniasz tę książkę? (możesz pominąć)' }), radio.el,
    pole('ks-koniec-notatka', 'Jedno zdanie na pamiątkę (opcjonalnie)', h('textarea', { id: 'ks-koniec-notatka', rows: 2, maxlength: 2000 })),
  ], async () => {
    const notatka = /** @type {HTMLTextAreaElement} */ ($('#ks-koniec-notatka')).value.trim();
    nowoOdlozona = k.id;
    rok = Number(ymd().slice(0, 4));
    await db.zapisz('books', {
      ...k, ...zmienStan(k, 'done'), finished_on: ymd(), pages_read: k.pages_total ?? strona ?? k.pages_read ?? null,
      rating: radio.wartosc() ?? k.rating ?? null, note: notatka ? [k.note, notatka].filter(Boolean).join('\n') : k.note ?? null,
    });
    zamknijOkno();
    dymekXP(miejsce, XP.ksiazka);
    if (!bezRuchu()) konfetti(40);
    toast('Na półce! +100 XP');
    setTimeout(() => kolejnyTom(k), 900);
  }, { przycisk: 'Na półkę' });
}

/**
 * Po skończeniu tomu serii (0.22.0): podpowiedź następnego. Jeśli jest już w bibliotece — „Zaczynam”,
 * jeśli nie — dodanie „Seria, tom N” do „Chcę przeczytać”.
 * @param {any} k
 */
async function kolejnyTom(k) {
  if (!k?.series) return;
  const ksiazki = await db.wszystkie('books');
  const wSerii = ksiazki.filter((x) => x.series && x.series.toLowerCase() === k.series.toLowerCase());
  const nr = Number(k.series_no) || 0;
  const nastepna = wSerii.filter((x) => (Number(x.series_no) || 0) > nr && x.status !== 'done').sort((a, b) => (Number(a.series_no) || 0) - (Number(b.series_no) || 0))[0];
  const nrNastepnego = nr ? Math.floor(nr) + 1 : null;
  if (!nastepna && wSerii.some((x) => Math.floor(Number(x.series_no) || 0) === nrNastepnego && x.status === 'done')) return;
  okno('Następny tom?', [
    h('p', {}, 'Skończona „', h('strong', { text: k.title }), `”${nr ? `, tom ${tom(nr)}` : ''} z serii „${k.series}”.`),
    nastepna
      ? h('p', {}, 'Następny w Twojej bibliotece: ', h('strong', { text: nastepna.title }), nastepna.series_no ? ` (tom ${tom(nastepna.series_no)})` : '', '.')
      : h('p', { text: `Dodać ${nrNastepnego ? `tom ${nrNastepnego}` : 'kolejny tom'} do „Chcę przeczytać”? Tytuł i link uzupełnisz potem.` }),
  ], async () => {
    if (nastepna) {
      await db.zapisz('books', { ...nastepna, ...zmienStan(nastepna, 'reading'), pages_read: nastepna.pages_read ?? 0 });
      toast(`Miłego czytania: ${nastepna.title}`);
    } else {
      await db.zapisz('books', { title: `${k.series}${nrNastepnego ? `, tom ${nrNastepnego}` : ' (kolejny tom)'}`, author: k.author ?? null, status: 'want',
        series: k.series, series_no: nrNastepnego, genre: k.genre ?? null, format: k.format ?? null, history: [] });
      toast('Dodano do „Chcę przeczytać”.');
    }
    zamknijOkno();
  }, { przycisk: nastepna ? 'Zaczynam' : 'Dodaj', anuluj: 'Nie teraz' });
}

/** Pięć gwiazdek jako radio. @param {number|null} [start] */
function STARS(start = null) {
  const nazwa = `gw-${Math.random().toString(36).slice(2, 7)}`;
  const el = h('fieldset', { class: 'gwiazdki' }, h('legend', { class: 'sr-only', text: 'Ocena' }),
    ...[1, 2, 3, 4, 5].map((n) => h('label', { class: 'gwiazdki__opcja' },
      h('input', { type: 'radio', name: nazwa, value: String(n), checked: start === n, class: 'sr-only' }),
      h('span', { 'aria-hidden': 'true', text: '★' }), h('span', { class: 'sr-only', text: `${n} z 5` }))));
  const odswiez = () => {
    const v = Number(/** @type {HTMLInputElement|null} */ (el.querySelector('input:checked'))?.value ?? 0);
    el.querySelectorAll('.gwiazdki__opcja').forEach((l, i) => l.classList.toggle('gwiazdki__opcja--wl', i < v));
  };
  el.addEventListener('change', odswiez);
  odswiez();
  return { el, wartosc: () => { const v = /** @type {HTMLInputElement|null} */ (el.querySelector('input:checked'))?.value; return v ? Number(v) : null; } };
}

/**
 * Okno dodawania i edycji książki.
 * @param {any|null} k @param {'want'|'reading'|'done'|'dropped'} [domyslnyStan] przy dodawaniu: gdzie trafi książka
 */
export function otworzKsiazke(k, domyslnyStan = 'want') {
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const info = h('p', { class: 'drobny', role: 'status' });
  const bladLinku = h('p', { class: 'blad', role: 'alert', hidden: true });
  const we = (/** @type {Record<string, any>} */ a) => /** @type {HTMLInputElement} */ (h('input', a));
  const stanStartowy = k?.status ?? domyslnyStan;
  // Stan jako duże przełączniki na samej górze: od razu widać, gdzie trafi książka.
  const STANY = [['want', 'Chcę przeczytać', '📚'], ['reading', 'Czytam', '📖'], ['done', 'Przeczytana', '✓'], ['dropped', 'Odłożona', '⏸']];
  const stan = h('fieldset', { class: 'stan-ksiazki' }, h('legend', { class: 'sr-only', text: 'Gdzie jest ta książka' }),
    ...STANY.map(([v, t, ik]) => h('label', { class: 'stan-ksiazki__opcja' },
      h('input', { type: 'radio', name: 'ks-stan', value: v, checked: stanStartowy === v }),
      h('span', { class: 'stan-ksiazki__ikona', 'aria-hidden': 'true', text: ik }), h('span', { text: t }))));
  const stanWartosc = () => /** @type {HTMLInputElement|null} */ (stan.querySelector('input:checked'))?.value ?? 'want';

  const link = we({ id: 'ks-link', type: 'url', inputmode: 'url', maxlength: 500, value: k?.url ?? '', placeholder: 'https://lubimyczytac.pl/ksiazka/…', autocomplete: 'off' });
  const pobierz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Pobierz dane' }));
  const tytulP = we({ id: 'ks-tytul', type: 'text', maxlength: 200, value: k?.title ?? '' });
  const autor = we({ id: 'ks-autor', type: 'text', maxlength: 160, value: k?.author ?? '', autocomplete: 'off' });
  const seria = we({ id: 'ks-seria', type: 'text', maxlength: 160, value: k?.series ?? '', autocomplete: 'off', list: 'ks-serie' });
  const nrTomu = we({ id: 'ks-tom', type: 'text', inputmode: 'decimal', maxlength: 5, value: tom(k?.series_no), placeholder: 'np. 2' });
  const gatunek = we({ id: 'ks-gatunek', type: 'text', maxlength: 60, value: k?.genre ?? '', autocomplete: 'off', list: 'ks-gatunki' });
  const listaGatunkow = h('datalist', { id: 'ks-gatunki' }, ...GATUNKI.map((g) => h('option', { value: g })));
  const listaSerii = h('datalist', { id: 'ks-serie' });
  db.wszystkie('books').then((ks) => listaSerii.replaceChildren(...[...new Set(ks.map((x) => x.series).filter(Boolean))].map((x) => h('option', { value: x }))));
  const format = /** @type {HTMLSelectElement} */ (h('select', { id: 'ks-format' }, FORMATY.map(([v, t]) => h('option', { value: v, text: t, selected: (k?.format ?? '') === v }))));
  const stron = we({ id: 'ks-stron', type: 'number', min: 1, max: 9999, inputmode: 'numeric', value: k?.pages_total ? String(k.pages_total) : '' });
  const strona = we({ id: 'ks-strona', type: 'number', min: 0, max: 9999, inputmode: 'numeric', value: k?.pages_read != null ? String(k.pages_read) : '' });
  const od = we({ id: 'ks-od', type: 'date', value: k?.started_on ?? '' });
  const do_ = we({ id: 'ks-do', type: 'date', value: k?.finished_on ?? '' });
  const opis = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'ks-opis', rows: 4, maxlength: 8000, placeholder: 'Opis z okładki albo z Lubimyczytać' }));
  opis.value = k?.description ?? '';
  const notatka = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'ks-notatka', rows: 3, maxlength: 2000 }));
  notatka.value = k?.note ?? '';
  const gw = STARS(k?.rating ?? null);

  // Okładka: zdjęcie z telefonu albo pobrane z Lubimyczytać; kolor grzbietu dopasowuje się do zdjęcia.
  /** @type {Blob|null} */ let nowaOkladka = null;
  /** @type {string|null} */ let kolorOkladki = null;
  let usunietaOkladka = false;
  const podgladOkladki = h('div', { class: 'ks-okladka-podglad' });
  const pokazOkladke = (/** @type {string|null} */ src) => {
    podgladOkladki.replaceChildren(src ? h('img', { src, alt: 'Okładka' }) : okladka({ ...(k ?? {}), id: k?.id ?? 'nowa', title: tytulP.value || 'Tytuł', author: autor.value }, 'okladka okladka--mini'));
    usunOkl.hidden = !src;
  };
  const plikOkl = we({ id: 'ks-plik', type: 'file', accept: 'image/*', class: 'sr-only' });
  const usunOkl = h('button', { type: 'button', class: 'link', text: 'Usuń zdjęcie', hidden: true, on: { click: () => { nowaOkladka = null; kolorOkladki = null; usunietaOkladka = true; pokazOkladke(null); } } });
  const ustawNowaOkladke = async (/** @type {Blob} */ blob) => {
    nowaOkladka = blob; usunietaOkladka = false;
    kolorOkladki = await kolorZdjecia(blob).catch(() => null);
    pokazOkladke(URL.createObjectURL(blob));
  };
  plikOkl.addEventListener('change', async () => {
    const f = plikOkl.files?.[0];
    if (!f) return;
    try { await ustawNowaOkladke(await przygotujZdjecie(f)); } catch (e) { pokazBlad(blad, /** @type {Error} */ (e).message); }
  });
  if (k?.cover_path) adresZdjecia(k.cover_path).then((u) => pokazOkladke(u)); else pokazOkladke(null);

  pobierz.addEventListener('click', async () => {
    const url = link.value.trim();
    if (!linkLubimy(url)) { pokazBlad(bladLinku, 'Wklej link do strony książki z lubimyczytac.pl (zaczyna się od https://lubimyczytac.pl/ksiazka/).'); link.focus(); return; }
    pobierz.disabled = true; pobierz.textContent = 'Pobieram…'; bladLinku.hidden = true; info.textContent = 'Pobieram dane z Lubimyczytać…';
    try {
      const d = await daneZLinku(url);
      if (d.tytul) tytulP.value = d.tytul;
      if (d.autor) autor.value = d.autor;
      if (d.strony) stron.value = String(d.strony);
      if (d.opis) opis.value = d.opis;
      if (d.seria && !seria.value) seria.value = d.seria;
      if (d.tom && !nrTomu.value) nrTomu.value = tom(d.tom);
      if (d.gatunek && !gatunek.value) gatunek.value = d.gatunek;
      if (d.okladka?.base64 && !k?.cover_path) await ustawNowaOkladke(await okladkaZDanych(d.okladka));
      info.textContent = `Pobrano: ${[d.tytul && 'tytuł', d.autor && 'autor', d.strony && 'liczba stron', d.seria && 'seria', d.gatunek && 'gatunek', d.opis && 'opis', d.okladka && !k?.cover_path && 'okładka'].filter(Boolean).join(', ')}.${d.uwaga ? ` ${d.uwaga}` : ''} Sprawdź i zapisz.`;
    } catch (e) { info.textContent = ''; pokazBlad(bladLinku, /** @type {Error} */ (e).message); console.warn('Lubimyczytać:', e); }
    finally { pobierz.disabled = false; pobierz.textContent = 'Pobierz dane'; }
  });

  const obecny = k ? kolor(k) : null;
  const nazwaKoloru = 'ks-kolor';
  const kolory = h('fieldset', { class: 'kolory' }, h('legend', { text: 'Kolor grzbietu (bez zdjęcia okładki)' }),
    ...Object.entries(OKLADKI).map(([v, [a]]) => {
      const kropka = h('span', { class: 'kolory__kropka', 'aria-hidden': 'true' });
      kropka.style.background = a;
      return h('label', { class: 'kolory__opcja' }, h('input', { type: 'radio', name: nazwaKoloru, value: v, checked: (k?.color ?? obecny ?? 'sliwka') === v }), kropka, h('span', { class: 'sr-only', text: /** @type {any} */ (NAZWY_KOLOROW)[v] }));
    }));
  const usun = k ? /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly', text: 'Usuń' })) : null;
  if (k && usun) dwaDotkniecia(usun, async () => { await usunOkladke(k.cover_path); await usunCytatyKsiazki(k.id); await db.usun('books', k.id); zamknijOkno(); toast('Książka usunięta'); });
  const postep = h('div', { class: 'pola-2' }, pole('ks-stron', 'Liczba stron', stron), pole('ks-strona', 'Jestem na stronie', strona));
  const terminy = h('div', { class: 'pola-2' }, pole('ks-od', 'Zaczęta', od), pole('ks-do', 'Skończona', do_));
  const ocena = h('div', { class: 'pole' }, h('span', { class: 'etykieta', text: 'Ocena' }), gw.el);
  const pokazPola = () => {
    const st = stanWartosc();
    strona.closest('.pole')?.toggleAttribute('hidden', st === 'want' || st === 'done');
    terminy.hidden = st === 'want';
    do_.closest('.pole')?.toggleAttribute('hidden', st !== 'done');
    ocena.hidden = st !== 'done' && st !== 'dropped';
  };
  stan.addEventListener('change', pokazPola);
  tytulP.addEventListener('input', () => { if (!nowaOkladka && !k?.cover_path) pokazOkladke(null); });

  okno(k ? 'Książka' : 'Nowa książka', [
    stan, blad,
    h('div', { class: 'pole' }, h('label', { for: 'ks-link', text: 'Link do Lubimyczytać (opcjonalnie)' }),
      h('div', { class: 'szybki__wiersz' }, link, pobierz), h('p', { class: 'drobny', text: 'Wklej link i pobierz: tytuł, autor, liczba stron, opis i okładka uzupełnią się same.' })),
    bladLinku, info,
    h('div', { class: 'ks-okladka-wiersz' }, podgladOkladki,
      h('div', { class: 'ks-okladka-przyciski' }, plikOkl, h('label', { for: 'ks-plik', class: 'btn btn-drugorzedny btn-maly', text: k?.cover_path ? 'Zmień zdjęcie okładki' : 'Dodaj zdjęcie okładki' }), usunOkl)),
    pole('ks-tytul', 'Tytuł', tytulP), pole('ks-autor', 'Autor (opcjonalnie)', autor),
    h('div', { class: 'pola-2' }, pole('ks-format', 'Forma', format), pole('ks-gatunek', 'Gatunek', gatunek)), listaGatunkow,
    h('div', { class: 'pola-2 pola-seria' }, pole('ks-seria', 'Seria (cykl)', seria), pole('ks-tom', 'Tom', nrTomu)), listaSerii,
    postep, terminy, ocena,
    pole('ks-opis', 'Opis książki', opis),
    pole('ks-notatka', 'Moje notatki, cytaty, wrażenia', notatka),
    kolory,
  ], async () => {
    const t = tytulP.value.trim();
    if (!t) { pokazBlad(blad, 'Wpisz tytuł.'); tytulP.focus(); return; }
    const liczba = (/** @type {HTMLInputElement} */ p) => (p.value === '' ? null : Math.round(Number(p.value)));
    const razem = liczba(stron), na = liczba(strona);
    if (razem != null && !(razem >= 1 && razem <= 9999)) { pokazBlad(blad, 'Liczba stron: od 1 do 9999.'); stron.focus(); return; }
    if (na != null && !(na >= 0 && na <= 9999)) { pokazBlad(blad, 'Strona: od 0 do 9999.'); strona.focus(); return; }
    const url = link.value.trim();
    if (url && !/^https:\/\//.test(url)) { pokazBlad(blad, 'Link musi zaczynać się od https://'); link.focus(); return; }
    const nrT = nrTomu.value.trim() === '' ? null : Number(nrTomu.value.trim().replace(',', '.'));
    if (nrT != null && !(nrT > 0 && nrT < 1000)) { pokazBlad(blad, 'Tom: liczba, np. 2 albo 2,5.'); nrTomu.focus(); return; }
    let sciezka = usunietaOkladka ? null : k?.cover_path ?? null;
    if (nowaOkladka) {
      try { sciezka = await wyslijOkladke(nowaOkladka); } catch (e) { pokazBlad(blad, /** @type {Error} */ (e).message); blad.scrollIntoView({ block: 'center' }); return; }
    }
    if (k?.cover_path && k.cover_path !== sciezka) await usunOkladke(k.cover_path);
    const st = stanWartosc();
    const nowoSkonczona = st === 'done' && k?.status !== 'done';
    const wybranyKolor = /** @type {HTMLInputElement|null} */ (document.querySelector(`input[name="${nazwaKoloru}"]:checked`))?.value ?? null;
    // Historia czytania: zmiana stanu dopisuje albo zamyka okres; daty z pól poprawiają pierwszy i ostatni okres.
    const stan = zmienStan(k ?? {}, /** @type {'want'|'reading'|'done'|'dropped'} */ (st));
    if (od.value && stan.history.length) stan.history[0].od = od.value;
    if (st === 'done' && do_.value && stan.history.length) stan.history[stan.history.length - 1].do = do_.value;
    const zapisana = await db.zapisz('books', {
      ...(k ?? {}), ...stan, title: t, author: autor.value.trim() || null, format: format.value || null,
      pages_total: razem, pages_read: st === 'done' && razem ? razem : st === 'want' ? (k?.pages_read ?? null) : na,
      started_on: od.value || (st === 'reading' || st === 'done' ? k?.started_on ?? ymd() : null),
      finished_on: st === 'done' ? (do_.value || k?.finished_on || ymd()) : null,
      rating: gw.wartosc(), color: sciezka ? (kolorOkladki ?? (nowaOkladka ? null : k?.color) ?? wybranyKolor) : wybranyKolor,
      cover_path: sciezka, url: url || null, description: opis.value.trim() || null,
      note: notatka.value.trim() || null,
      series: seria.value.trim() || null, series_no: seria.value.trim() && nrT != null ? Math.round(nrT * 10) / 10 : null, genre: gatunek.value.trim() || null,
    });
    if (nowoSkonczona) { nowoOdlozona = zapisana.id; rok = Number(String(zapisana.finished_on).slice(0, 4)); }
    zamknijOkno();
    if (nowoSkonczona) { if (!bezRuchu()) konfetti(40); toast('Na półce! +100 XP'); setTimeout(() => kolejnyTom(zapisana), 900); }
    else if (!k) toast(st === 'want' ? `Dodano do „Chcę przeczytać”: ${t}` : st === 'reading' ? `Miłego czytania: ${t}` : `Zapisano: ${t}`);
  }, { usun });
  pokazPola();
  (k ? tytulP : link).focus();
}
