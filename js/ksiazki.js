// @ts-check
/**
 * Półka z książkami: „Czytam teraz” z postępem stron, półka przeczytanych w roku (grzbiety na deskach),
 * lista „Chcę przeczytać”, cel czytelniczy (cel roczny w trybie „books”). Strony dopisują się do nawyku czytania.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { $, h, s, uuid, toast, bezPowtorzen, dwaDotkniecia, pokazBlad } from './utils.js';
import { XP } from './postepy.js';
import { pasek } from './nawyki.js';
import { konfetti, dymekXP, bezRuchu } from './animacje.js';
import { okno, zamknijOkno, pole } from './okno.js';
import { otworzCel } from './rok.js';
import { OKLADKI, NAZWY_KOLOROW, kolor, barwy, okladka, hashuj, otworzKsiege, ustawStrone } from './ksiega.js';
import { przygotujZdjecie, adresZdjecia } from './tablica.js';
import { klient, biezacyUzytkownik, skonfigurowano } from './auth.js';

export const tytul = 'Książki';

const FORMATY = [['', '—'], ['paper', 'Papier'], ['ebook', 'E-book'], ['audio', 'Audiobook']];

let rok = Number(ymd().slice(0, 4));
/** Książka, która przed chwilą trafiła na półkę (animacja „wsunięcia”). */
let nowoOdlozona = '';

export function init() {
  $('#ks-dodaj').addEventListener('click', () => otworzKsiazke(null, 'want'));
  $('#ks-dodaj-czytam').addEventListener('click', () => otworzKsiazke(null, 'reading'));
  $('#ks-dodaj-chce').addEventListener('click', () => otworzKsiazke(null, 'want'));
  $('#ks-poprzedni').addEventListener('click', () => { rok--; render(); });
  $('#ks-nastepny').addEventListener('click', () => { rok++; render(); });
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
  $('#ks-polka').replaceChildren(biblioteka(naPolce, Math.min(brakuje, 18)),
    naPolce.length ? '' : h('p', { class: 'drobny', text: 'Przeczytane książki staną tu na półce. Dotknij książki, żeby ją otworzyć.' }));

  // Chcę przeczytać.
  $('#ks-chce').replaceChildren(...(chce.length
    ? [h('ul', { class: 'lista-ksiazek' }, chce.map((k) => h('li', { class: 'ksiazka-wiersz' },
      okladka(k, 'okladka okladka--mala'),
      h('button', { type: 'button', class: 'ksiazka-wiersz__opis', 'aria-label': `Otwórz: ${k.title}`, on: { click: (/** @type {Event} */ e) => otworz(k, /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.currentTarget).previousElementSibling)) } },
        h('span', { class: 'ksiazka-wiersz__tytul', text: k.title }), k.author ? h('span', { class: 'drobny', text: k.author }) : null),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Zaczynam', on: { click: bezPowtorzen(async () => {
        await db.zapisz('books', { ...k, status: 'reading', started_on: k.started_on ?? ymd(), pages_read: k.pages_read ?? 0 });
        toast(`Miłego czytania: „${k.title}”`);
      }) } }))))]
    : [h('p', { class: 'drobny', text: 'Lista pusta. Zapisuj tu książki, które ktoś Ci polecił.' })]));

  $('#ks-odlozone').replaceChildren(odlozone.length ? h('details', { class: 'rozwijane' }, h('summary', { text: `Odłożone (${odlozone.length})` }),
    h('ul', { class: 'punkty' }, odlozone.map((k) => h('li', {}, h('button', { type: 'button', class: 'link', text: k.title, on: { click: () => otworzKsiazke(k) } }))))) : '');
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

/**
 * Biblioteka: rzędy na deskach, grzbiety różnej wysokości i grubości, co któraś ulubiona książka okładką do przodu,
 * pochylona książka na końcu rzędu, roślinka i podpórka. Puste miejsca (do celu) jako kontury.
 * @param {any[]} ksiazki @param {number} puste
 */
function biblioteka(ksiazki, puste) {
  /** @type {HTMLElement[]} */ const elementy = [];
  ksiazki.forEach((k, i) => {
    const frontem = k.status === 'done' && (k.rating === 5 ? hashuj(k.id) % 2 === 0 : hashuj(k.id) % 7 === 0);
    elementy.push(frontem ? okladkaNaPolce(k) : grzbiet(k));
    if (i === 3 || (i > 3 && (i - 3) % 9 === 0)) elementy.push(ozdoba(i));
  });
  for (let i = 0; i < puste; i++) elementy.push(h('span', { class: 'grzbiet grzbiet--miejsce', 'aria-hidden': 'true' }));
  if (ksiazki.length) {
    // Ostatnia książka lekko oparta o sąsiadkę, za nią podpórka.
    const ost = elementy.filter((e) => e.classList.contains('grzbiet') && !e.classList.contains('grzbiet--miejsce')).pop();
    ost?.classList.add('grzbiet--pochylony');
    elementy.push(h('span', { class: 'podporka', 'aria-hidden': 'true' }));
  }
  if (ksiazki.length < 4) elementy.push(ozdoba(0));
  const ruch = !bezRuchu();
  elementy.forEach((e, i) => { if (ruch) e.style.animationDelay = `${Math.min(i, 20) * 40}ms`; });
  return h('div', { class: 'biblioteka' }, h('div', { class: 'polka', role: 'list', 'aria-label': `Książki w ${rok}` }, ...elementy));
}

/** Ozdoba półki: roślinka w doniczce albo stosik / świeczka. @param {number} i */
function ozdoba(i) {
  const rodzaj = ['roslina', 'kaktus', 'swieca'][i % 3];
  if (rodzaj === 'roslina') {
    // Roślinka w doniczce rysowana w SVG: liście wyrastają z jednego miejsca i lekko się kołyszą (0.19.0).
    const lisc = (/** @type {string} */ d, /** @type {string} */ klasa) => s('path', { d, class: `roslina-polka__lisc ${klasa}` });
    return h('span', { class: 'ozdoba ozdoba--roslina', 'aria-hidden': 'true' },
      s('svg', { viewBox: '0 0 56 96', class: 'roslina-polka' },
        s('g', { class: 'roslina-polka__liscie' },
          lisc('M28 62 C 14 54 4 40 6 22 C 18 30 26 44 28 62 Z', 'roslina-polka__lisc--1'),
          lisc('M28 62 C 42 54 52 40 50 22 C 38 30 30 44 28 62 Z', 'roslina-polka__lisc--2'),
          lisc('M28 62 C 20 46 20 22 28 6 C 36 22 36 46 28 62 Z', 'roslina-polka__lisc--3'),
          lisc('M28 62 C 18 58 10 52 4 44 C 14 42 22 50 28 62 Z', 'roslina-polka__lisc--4'),
          lisc('M28 62 C 38 58 46 52 52 44 C 42 42 34 50 28 62 Z', 'roslina-polka__lisc--4'),
          s('path', { d: 'M28 62 C 27 48 28 30 28 14', class: 'roslina-polka__zylka' })),
        s('path', { d: 'M11 66 H45 L41 94 H15 Z', class: 'roslina-polka__doniczka' }),
        s('rect', { x: 8, y: 60, width: 40, height: 8, rx: 2.5, class: 'roslina-polka__rant' }),
        s('ellipse', { cx: 28, cy: 61, rx: 17, ry: 2.5, class: 'roslina-polka__ziemia' })));
  }
  return h('span', { class: `ozdoba ozdoba--${rodzaj}`, 'aria-hidden': 'true' }, h('span', { class: 'ozdoba__a' }), h('span', { class: 'ozdoba__b' }), h('span', { class: 'ozdoba__c' }));
}

/** Grzbiet: wysokość z długości tytułu i stron, grubość ze stron; pasy i tytuł; zakładka przy czytanej. @param {any} k */
function grzbiet(k) {
  const strony = Number(k.pages_total) || 280;
  const el = h('button', {
    type: 'button', role: 'listitem', class: `grzbiet grzbiet--w${hashuj(k.id) % 3}${nowoOdlozona === k.id ? ' grzbiet--nowy' : ''}${k.status === 'reading' ? ' grzbiet--czytam' : ''}`,
    'aria-label': `${k.title}${k.author ? `, ${k.author}` : ''}${k.status === 'reading' ? ', czytasz teraz' : ''}${k.rating ? `, ocena ${k.rating} z 5` : ''}. Otwórz.`,
    title: k.title, on: { click: (/** @type {Event} */ e) => otworz(k, /** @type {HTMLElement} */ (e.currentTarget)) },
  }, h('span', { class: 'grzbiet__tytul', text: k.title }),
  k.author ? h('span', { class: 'grzbiet__autor', text: k.author.split(' ').pop() ?? '' }) : null,
  k.status === 'reading' ? h('span', { class: 'grzbiet__wstazka', 'aria-hidden': 'true' }) : null);
  barwy(el, k);
  const L = k.title.length;
  const szer = Math.round(Math.min(52, Math.max(26, 16 + strony / 20 + (L > 22 ? 8 : L > 14 ? 4 : 0))));
  const wys = Math.round(Math.min(132, Math.max(96, 92 + (hashuj(k.title) % 5) * 6 + strony / 80 + Math.min(12, L / 2))));
  el.style.width = `${szer}px`;
  el.style.height = `${wys}px`;
  dopasujTytul(/** @type {HTMLElement} */ (el.querySelector('.grzbiet__tytul')), L, wys - (k.author ? 46 : 30), szer, Math.max(...k.title.split(/\s+/).map((/** @type {string} */ w) => w.length)));
  if (nowoOdlozona === k.id) nowoOdlozona = '';
  return el;
}

/**
 * Tytuł na grzbiecie zawsze czytelny: czcionka zmniejsza się do długości tytułu, a długi tytuł przechodzi
 * do dwóch linii, jeśli grzbiet jest dość gruby. Czcionka nie schodzi poniżej 7 px.
 * @param {HTMLElement} el @param {number} L liczba znaków @param {number} miejsce dostępna wysokość (px) @param {number} szer szerokość grzbietu (px) @param {number} [najdluzszeSlowo]
 */
export function dopasujTytul(el, L, miejsce, szer, najdluzszeSlowo = L) {
  const naZnak = 0.56; // średnia szerokość znaku względem rozmiaru czcionki (szeryfowa, pogrubiona)
  let rozmiar = Math.min(12, miejsce / (L * naZnak));
  let linie = 1;
  if (rozmiar < 9 && szer >= 30 && L > najdluzszeSlowo) {
    // Dwie linie łamane tylko między słowami: najdłuższe słowo musi zmieścić się w jednej linii.
    const dwie = Math.min(11, (2 * miejsce) / (L * naZnak) * 0.9, (szer - 8) / 2.3, miejsce / (najdluzszeSlowo * naZnak));
    if (dwie > rozmiar) { rozmiar = dwie; linie = 2; }
  }
  el.style.fontSize = `${Math.max(7, rozmiar).toFixed(1)}px`;
  el.classList.toggle('grzbiet__tytul--2', linie === 2);
}

/** Ulubiona książka postawiona okładką do przodu. @param {any} k */
function okladkaNaPolce(k) {
  const el = h('button', {
    type: 'button', role: 'listitem', class: `na-polce-frontem${nowoOdlozona === k.id ? ' grzbiet--nowy' : ''}`, 'aria-label': `${k.title}${k.author ? `, ${k.author}` : ''}${k.rating ? `, ocena ${k.rating} z 5` : ''}. Otwórz.`,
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
      ...k, status: 'done', finished_on: ymd(), pages_read: k.pages_total ?? strona ?? k.pages_read ?? null,
      rating: radio.wartosc() ?? k.rating ?? null, note: notatka ? [k.note, notatka].filter(Boolean).join('\n') : k.note ?? null,
    });
    zamknijOkno();
    dymekXP(miejsce, XP.ksiazka);
    if (!bezRuchu()) konfetti(40);
    toast('Na półce! +100 XP');
  }, { przycisk: 'Na półkę' });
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

const zalogowany = () => Boolean(skonfigurowano && klient && biezacyUzytkownik());

/** Średni kolor zdjęcia okładki (do grzbietu na półce): #rrggbb. @param {Blob} blob */
async function kolorZdjecia(blob) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = 24; c.height = 36;
  const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  ctx.drawImage(bmp, 0, 0, 24, 36);
  const d = ctx.getImageData(0, 0, 24, 36).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const jasn = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (jasn > 235 || jasn < 18) continue; // pomijamy białe tło i czerń
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  if (!n) return null;
  return `#${[r, g, b].map((x) => Math.round(x / n).toString(16).padStart(2, '0')).join('')}`;
}

/** Wysyła okładkę do prywatnego bucketu (ten sam co tablica marzeń) i zapamiętuje na urządzeniu. @param {Blob} blob */
async function wyslijOkladke(blob) {
  const u = biezacyUzytkownik();
  if (!zalogowany() || !u || !navigator.onLine) throw new Error('Do dodania okładki potrzebne jest połączenie z internetem i zalogowanie.');
  const sciezka = `${u.id}/okladka-${uuid()}.jpg`;
  const { error } = await klient.storage.from('tablica').upload(sciezka, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(/bucket|not found/i.test(error.message) ? 'Brak miejsca na zdjęcia w bazie. Administrator musi uruchomić migrację 0014_storage_tablica.sql.' : `Nie udało się wysłać okładki: ${error.message}`);
  await db.zapiszObraz(sciezka, blob);
  return sciezka;
}

/** Usuwa okładkę z bucketu i z urządzenia (cicho). @param {string|null|undefined} sciezka */
async function usunOkladke(sciezka) {
  if (!sciezka) return;
  if (zalogowany()) await klient.storage.from('tablica').remove([sciezka]).catch(() => {});
  await db.usunObraz(sciezka).catch(() => {});
}

/**
 * Dane z linku do Lubimyczytać przez funkcję Supabase „ksiazka-z-linku”.
 * @param {string} url
 * @returns {Promise<{ tytul: string, autor: string|null, strony: number|null, opis: string|null, url: string, okladka: { mime: string, base64: string }|null }>}
 */
async function daneZLinku(url) {
  if (!zalogowany() || !navigator.onLine) throw new Error('Do pobrania danych potrzebne jest połączenie z internetem i zalogowanie.');
  const { data, error } = await klient.functions.invoke('ksiazka-z-linku', { body: { url } });
  if (error) {
    const tresc = await error.context?.json?.().catch(() => null);
    if (tresc?.blad) throw new Error(tresc.blad);
    throw new Error(/not found|404|Failed to send/i.test(String(error.message)) ? 'Funkcja „ksiazka-z-linku” nie jest jeszcze wdrożona w Supabase (instrukcja w docs/CHANGELOG.md, wersja 0.19.0).' : `Nie udało się pobrać danych: ${error.message}`);
  }
  return data;
}

/**
 * Okno dodawania i edycji książki.
 * @param {any|null} k @param {'want'|'reading'|'done'|'dropped'} [domyslnyStan] przy dodawaniu: gdzie trafi książka
 */
export function otworzKsiazke(k, domyslnyStan = 'want') {
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const info = h('p', { class: 'drobny', role: 'status' });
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
    if (!/^https:\/\/(www\.)?lubimyczytac\.pl\//.test(url)) { pokazBlad(blad, 'Wklej link do książki z lubimyczytac.pl.'); link.focus(); return; }
    pobierz.disabled = true; pobierz.textContent = 'Pobieram…'; blad.hidden = true;
    try {
      const d = await daneZLinku(url);
      if (d.tytul) tytulP.value = d.tytul;
      if (d.autor) autor.value = d.autor;
      if (d.strony) stron.value = String(d.strony);
      if (d.opis) opis.value = d.opis;
      if (d.okladka?.base64) {
        const bajty = Uint8Array.from(atob(d.okladka.base64), (c) => c.charCodeAt(0));
        await ustawNowaOkladke(await przygotujZdjecie(new File([bajty], 'okladka', { type: d.okladka.mime })));
      }
      info.textContent = `Pobrano: ${[d.tytul && 'tytuł', d.autor && 'autor', d.strony && 'liczba stron', d.opis && 'opis', d.okladka && 'okładka'].filter(Boolean).join(', ')}. Sprawdź i zapisz.`;
    } catch (e) { pokazBlad(blad, /** @type {Error} */ (e).message); }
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
  if (k && usun) dwaDotkniecia(usun, async () => { await usunOkladke(k.cover_path); await db.usun('books', k.id); zamknijOkno(); toast('Książka usunięta'); });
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
    stan,
    h('div', { class: 'pole' }, h('label', { for: 'ks-link', text: 'Link do Lubimyczytać (opcjonalnie)' }),
      h('div', { class: 'szybki__wiersz' }, link, pobierz), h('p', { class: 'drobny', text: 'Wklej link i pobierz: tytuł, autor, liczba stron, opis i okładka uzupełnią się same.' })),
    info,
    h('div', { class: 'ks-okladka-wiersz' }, podgladOkladki,
      h('div', { class: 'ks-okladka-przyciski' }, plikOkl, h('label', { for: 'ks-plik', class: 'btn btn-drugorzedny btn-maly', text: k?.cover_path ? 'Zmień zdjęcie okładki' : 'Dodaj zdjęcie okładki' }), usunOkl)),
    pole('ks-tytul', 'Tytuł', tytulP), pole('ks-autor', 'Autor (opcjonalnie)', autor),
    h('div', { class: 'pola-2' }, pole('ks-format', 'Forma', format), h('div')),
    postep, terminy, ocena,
    pole('ks-opis', 'Opis książki', opis),
    pole('ks-notatka', 'Moje notatki, cytaty, wrażenia', notatka),
    kolory, blad,
  ], async () => {
    const t = tytulP.value.trim();
    if (!t) { pokazBlad(blad, 'Wpisz tytuł.'); tytulP.focus(); return; }
    const liczba = (/** @type {HTMLInputElement} */ p) => (p.value === '' ? null : Math.round(Number(p.value)));
    const razem = liczba(stron), na = liczba(strona);
    if (razem != null && !(razem >= 1 && razem <= 9999)) { pokazBlad(blad, 'Liczba stron: od 1 do 9999.'); stron.focus(); return; }
    if (na != null && !(na >= 0 && na <= 9999)) { pokazBlad(blad, 'Strona: od 0 do 9999.'); strona.focus(); return; }
    const url = link.value.trim();
    if (url && !/^https:\/\//.test(url)) { pokazBlad(blad, 'Link musi zaczynać się od https://'); link.focus(); return; }
    let sciezka = usunietaOkladka ? null : k?.cover_path ?? null;
    if (nowaOkladka) {
      try { sciezka = await wyslijOkladke(nowaOkladka); } catch (e) { pokazBlad(blad, /** @type {Error} */ (e).message); return; }
    }
    if (k?.cover_path && k.cover_path !== sciezka) await usunOkladke(k.cover_path);
    const st = stanWartosc();
    const nowoSkonczona = st === 'done' && k?.status !== 'done';
    const wybranyKolor = /** @type {HTMLInputElement|null} */ (document.querySelector(`input[name="${nazwaKoloru}"]:checked`))?.value ?? null;
    const zapisana = await db.zapisz('books', {
      ...(k ?? {}), title: t, author: autor.value.trim() || null, status: st, format: format.value || null,
      pages_total: razem, pages_read: st === 'done' && razem ? razem : st === 'want' ? (k?.pages_read ?? null) : na,
      started_on: od.value || (st === 'reading' || st === 'done' ? k?.started_on ?? ymd() : null),
      finished_on: st === 'done' ? (do_.value || k?.finished_on || ymd()) : null,
      rating: gw.wartosc(), color: sciezka ? (kolorOkladki ?? (nowaOkladka ? null : k?.color) ?? wybranyKolor) : wybranyKolor,
      cover_path: sciezka, url: url || null, description: opis.value.trim() || null,
      note: notatka.value.trim() || null,
    });
    if (nowoSkonczona) { nowoOdlozona = zapisana.id; rok = Number(String(zapisana.finished_on).slice(0, 4)); }
    zamknijOkno();
    if (nowoSkonczona) { if (!bezRuchu()) konfetti(40); toast('Na półce! +100 XP'); }
    else if (!k) toast(st === 'want' ? `Dodano do „Chcę przeczytać”: ${t}` : st === 'reading' ? `Miłego czytania: ${t}` : `Zapisano: ${t}`);
  }, { usun });
  pokazPola();
  (k ? tytulP : link).focus();
}
