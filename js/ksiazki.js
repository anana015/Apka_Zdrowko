// @ts-check
/**
 * Półka z książkami: „Czytam teraz” z postępem stron, półka przeczytanych w roku (grzbiety na deskach),
 * lista „Chcę przeczytać”, cel czytelniczy (cel roczny w trybie „books”). Strony dopisują się do nawyku czytania.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { $, h, toast, bezPowtorzen, dwaDotkniecia, pokazBlad } from './utils.js';
import { XP } from './postepy.js';
import { pasek } from './nawyki.js';
import { konfetti, dymekXP, bezRuchu } from './animacje.js';
import { okno, zamknijOkno, pole } from './okno.js';
import { otworzCel } from './rok.js';
import { OKLADKI, NAZWY_KOLOROW, kolor, barwy, okladka, hashuj, otworzKsiege, ustawStrone } from './ksiega.js';

export const tytul = 'Książki';

const STATUSY = [['reading', 'Czytam'], ['want', 'Chcę przeczytać'], ['done', 'Przeczytana'], ['dropped', 'Odłożona']];
const FORMATY = [['', '—'], ['paper', 'Papier'], ['ebook', 'E-book'], ['audio', 'Audiobook']];

let rok = Number(ymd().slice(0, 4));
/** Książka, która przed chwilą trafiła na półkę (animacja „wsunięcia”). */
let nowoOdlozona = '';

export function init() {
  $('#ks-dodaj').addEventListener('click', () => otworzKsiazke(null));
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
  el.style.width = `${Math.round(Math.min(48, Math.max(26, 16 + strony / 20)))}px`;
  el.style.height = `${Math.round(Math.min(128, Math.max(96, 92 + (hashuj(k.title) % 5) * 6 + strony / 80)))}px`;
  if (nowoOdlozona === k.id) nowoOdlozona = '';
  return el;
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

/** Okno dodawania i edycji książki. @param {any|null} k */
export function otworzKsiazke(k) {
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const we = (/** @type {Record<string, any>} */ a) => /** @type {HTMLInputElement} */ (h('input', a));
  const tytulP = we({ id: 'ks-tytul', type: 'text', maxlength: 200, value: k?.title ?? '' });
  const autor = we({ id: 'ks-autor', type: 'text', maxlength: 160, value: k?.author ?? '', autocomplete: 'off' });
  const status = /** @type {HTMLSelectElement} */ (h('select', { id: 'ks-status' }, STATUSY.map(([v, t]) => h('option', { value: v, text: t, selected: (k?.status ?? 'reading') === v }))));
  const format = /** @type {HTMLSelectElement} */ (h('select', { id: 'ks-format' }, FORMATY.map(([v, t]) => h('option', { value: v, text: t, selected: (k?.format ?? '') === v }))));
  const stron = we({ id: 'ks-stron', type: 'number', min: 1, max: 9999, inputmode: 'numeric', value: k?.pages_total ? String(k.pages_total) : '' });
  const strona = we({ id: 'ks-strona', type: 'number', min: 0, max: 9999, inputmode: 'numeric', value: k?.pages_read != null ? String(k.pages_read) : '' });
  const od = we({ id: 'ks-od', type: 'date', value: k?.started_on ?? '' });
  const do_ = we({ id: 'ks-do', type: 'date', value: k?.finished_on ?? '' });
  const notatka = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'ks-notatka', rows: 3, maxlength: 2000 }));
  notatka.value = k?.note ?? '';
  const gw = STARS(k?.rating ?? null);
  const obecny = k ? kolor(k) : null;
  const nazwaKoloru = 'ks-kolor';
  const kolory = h('fieldset', { class: 'kolory' }, h('legend', { text: 'Kolor grzbietu' }),
    ...Object.entries(OKLADKI).map(([v, [a]]) => {
      const kropka = h('span', { class: 'kolory__kropka', 'aria-hidden': 'true' });
      kropka.style.background = a;
      return h('label', { class: 'kolory__opcja' }, h('input', { type: 'radio', name: nazwaKoloru, value: v, checked: (k?.color ?? obecny ?? 'sliwka') === v }), kropka, h('span', { class: 'sr-only', text: /** @type {any} */ (NAZWY_KOLOROW)[v] }));
    }));
  const usun = k ? /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly', text: 'Usuń' })) : null;
  if (k && usun) dwaDotkniecia(usun, async () => { await db.usun('books', k.id); zamknijOkno(); toast('Książka usunięta'); });
  const terminy = h('div', { class: 'pola-2' }, pole('ks-od', 'Zaczęta', od), pole('ks-do', 'Skończona', do_));
  const pokazTerminy = () => { do_.closest('.pole')?.toggleAttribute('hidden', status.value !== 'done'); };
  status.addEventListener('change', pokazTerminy);
  okno(k ? 'Książka' : 'Nowa książka', [
    pole('ks-tytul', 'Tytuł', tytulP), pole('ks-autor', 'Autor (opcjonalnie)', autor),
    h('div', { class: 'pola-2' }, pole('ks-status', 'Stan', status), pole('ks-format', 'Forma', format)),
    h('div', { class: 'pola-2' }, pole('ks-stron', 'Liczba stron', stron), pole('ks-strona', 'Jestem na stronie', strona)),
    terminy, h('div', { class: 'pole' }, h('span', { class: 'etykieta', text: 'Ocena' }), gw.el), kolory,
    pole('ks-notatka', 'Notatki, cytaty, wrażenia', notatka), blad,
  ], async () => {
    const t = tytulP.value.trim();
    if (!t) { pokazBlad(blad, 'Wpisz tytuł.'); tytulP.focus(); return; }
    const liczba = (/** @type {HTMLInputElement} */ p) => (p.value === '' ? null : Math.round(Number(p.value)));
    const razem = liczba(stron), na = liczba(strona);
    if (razem != null && !(razem >= 1 && razem <= 9999)) { pokazBlad(blad, 'Liczba stron: od 1 do 9999.'); stron.focus(); return; }
    if (na != null && !(na >= 0 && na <= 9999)) { pokazBlad(blad, 'Strona: od 0 do 9999.'); strona.focus(); return; }
    const st = status.value;
    const nowoSkonczona = st === 'done' && k?.status !== 'done';
    if (nowoSkonczona) nowoOdlozona = k?.id ?? '';
    const zapisana = await db.zapisz('books', {
      ...(k ?? {}), title: t, author: autor.value.trim() || null, status: st, format: format.value || null,
      pages_total: razem, pages_read: st === 'done' && razem ? razem : na,
      started_on: od.value || (st === 'reading' || st === 'done' ? k?.started_on ?? ymd() : null),
      finished_on: st === 'done' ? (do_.value || k?.finished_on || ymd()) : null,
      rating: gw.wartosc(), color: /** @type {HTMLInputElement|null} */ (document.querySelector(`input[name="${nazwaKoloru}"]:checked`))?.value ?? null,
      note: notatka.value.trim() || null,
    });
    if (nowoSkonczona) { nowoOdlozona = zapisana.id; rok = Number(String(zapisana.finished_on).slice(0, 4)); }
    zamknijOkno();
    if (nowoSkonczona) { if (!bezRuchu()) konfetti(40); toast('Na półce! +100 XP'); }
  }, { usun });
  pokazTerminy();
  tytulP.focus();
}

