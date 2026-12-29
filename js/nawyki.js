// @ts-check
/**
 * Nawyki: ekran z listą i statystykami, kafelki na ekranie Dziś, licznik wody, okno edycji.
 * Wpis nawyku ma stały identyfikator (nawyk + dzień), więc odhaczenie na dwóch urządzeniach to jeden wiersz.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { $, h, s, toast, toastCofnij, bezPowtorzen, dwaDotkniecia, otworzDialog, pokazBlad } from './utils.js';
import { KOLORY, idWpisu, seria, skutecznosc, wartosciNawyku, zaplanowany, wykonaniaWTygodniu, obliczXP, odpuszczone, odpuszczonyWTygodniu } from './postepy.js';
import { pasekPoziomu } from './poziom.js';
import { plynnie, dymekXP, dzbanek, rozblysk, konfetti } from './animacje.js';

/**
 * Rodzaj ruchu ikony (0.18.0): z ikony albo nazwy nawyku. @param {any} n
 * @returns {'woda'|'kroki'|'joga'|'sen'|'medytacja'|'czytanie'|'inne'}
 */
export function rodzajIkony(n) {
  const t = `${n.icon ?? ''} ${n.name ?? ''} ${n.unit ?? ''}`.toLowerCase();
  if (/💧|🥤|🚰|wod|pić/.test(t)) return 'woda';
  if (/📖|📚|czyt|książ|ksiaz|stron/.test(t)) return 'czytanie';
  if (/😴|🌙|🛏|\bsen\b|spać|spac\b|spanie/.test(t)) return 'sen';
  if (/medyt|oddech|uważn/.test(t)) return 'medytacja';
  if (/🧘|joga|yoga|rozciąg|stretch/.test(t)) return 'joga';
  if (/👟|🚶|🏃|spacer|krok|bieg|chodz/.test(t)) return 'kroki';
  return 'inne';
}
/** Progi serii, przy których płomień wybucha iskrami. */
const PROGI_SERII = [7, 14, 21, 30, 50, 66, 100, 200, 365];
/** Zdarzenia do pokazania po przerysowaniu kafelków. */
let cofnietyNawyk = '';
let falaWszystko = false;

/** Chwila ostatniego „+ Szklanka”: woda w szklance podnosi się dopiero, gdy dzbanek zacznie lać. */
let nalanoO = 0;
const KOLOR_PLATKOW = { lawenda: '#8C86E0', mieta: '#4FA97A', brzoskwinia: '#E0824F', niebo: '#5B97CF', roz: '#D2658F', piasek: '#C9A23E' };
import { rysujOgrod, zaplanujPodlewanie, zaplanujOpadanie, zaplanujRozkwit } from './ogrod.js';
import { kartkujKafelek, nawykCzytania, ustawStrone } from './ksiega.js';
import { okno, zamknijOkno } from './okno.js';
import { rodzajSceny, scenaNawyku, SCENY } from './sceny-nawykow.js';
import { zalecanePicie } from './osoba.js';
import { plec } from './plec.js';
import { galeriaGotowych, WSZYSTKIE } from './katalog-nawykow.js';

/** Nawyk dotknięty ostatnio: jego kafelek dostaje animację po przerysowaniu. */
let ostatnioDotkniety = '';

export const tytul = 'Nawyki';

const NAZWY_DNI = ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'niedz'];
const NAZWY_KOLOROW = { lawenda: 'Lawenda', mieta: 'Mięta', brzoskwinia: 'Brzoskwinia', niebo: 'Niebo', roz: 'Róż', piasek: 'Piasek' };
/** Gotowe propozycje: wypełniają formularz, wszystko można zmienić. */
const SZABLONY = [
  { name: 'Woda', icon: '💧', color: 'niebo', target: 8, unit: 'szkl.', special: 'water' },
  { name: 'Trening', icon: '🏃', color: 'brzoskwinia', frequency: { type: 'weekly', times: 3 } },
  { name: 'Czytanie', icon: '📖', color: 'piasek', target: 20, unit: 'stron' },
  { name: 'Medytacja', icon: '🧘', color: 'lawenda', target: 10, unit: 'min' },
  { name: 'Spacer', icon: '🚶', color: 'mieta', target: 30, unit: 'min' },
  { name: 'Sen przed 23:00', icon: '🌙', color: 'lawenda' },
  { name: 'Bez telefonu w łóżku', icon: '📵', color: 'roz' },
];

/** @param {any} n */
const opisCzestotliwosci = (n) => {
  const f = n.frequency ?? { type: 'daily' };
  if (f.type === 'days') return (f.days ?? []).map((/** @type {number} */ d) => NAZWY_DNI[d - 1]).join(', ');
  if (f.type === 'weekly') return `${f.times ?? 1}× w tygodniu`;
  return 'codziennie';
};
/** @param {number} x */
const liczba = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/** Zapis wartości nawyku w dniu (0 usuwa wpis). @param {any} n @param {string} data @param {number} wartosc */
export async function ustawWartosc(n, data, wartosc) {
  const id = idWpisu(n.id, data);
  if (wartosc <= 0) { if (await db.pobierz('habit_logs', id)) await db.usun('habit_logs', id); return; }
  const istniejacy = await db.pobierz('habit_logs', id);
  await db.zapisz('habit_logs', { ...(istniejacy ?? {}), id, habit_id: n.id, log_date: data, value: Math.min(1000, wartosc), skipped: false });
}

/** „Dziś odpuszczam” (raz w tygodniu): wpis z wartością 0, który nie przerywa serii. Ponowne wywołanie cofa. @param {any} n @param {string} data @param {boolean} tak */
export async function odpusc(n, data, tak) {
  const id = idWpisu(n.id, data);
  if (!tak) { const l = await db.pobierz('habit_logs', id); if (l?.skipped) await db.usun('habit_logs', id); return; }
  await db.zapisz('habit_logs', { id, habit_id: n.id, log_date: data, value: 0, skipped: true });
}

/**
 * Okno „Ile dziś?” (0.24.0) dla nawyków z dużym celem. Przy nawyku czytania można wybrać czytaną książkę:
 * strony dopiszą się wtedy i do książki, i do nawyku.
 * @param {any} n @param {string} data @param {number} wartosc @param {HTMLElement|null} kafel
 */
async function wpiszIlosc(n, data, wartosc, kafel) {
  const cel = Number(n.target ?? 1);
  const czytanie = data === ymd() && nawykCzytania([n]) === n;
  const ksiazki = czytanie ? (await db.wszystkie('books')).filter((k) => k.status === 'reading').sort((a, b) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? ''))) : [];
  const ile = /** @type {HTMLInputElement} */ (h('input', { id: 'il-ile', type: 'number', min: 1, max: 1000, inputmode: 'numeric', required: true }));
  ile.value = String(Math.max(1, cel - wartosc) || cel);
  const wybor = ksiazki.length ? /** @type {HTMLSelectElement} */ (h('select', { id: 'il-ksiazka' },
    ...ksiazki.map((k) => h('option', { value: k.id, text: `${k.title}${k.pages_total ? ` (s. ${k.pages_read ?? 0} z ${k.pages_total})` : ''}` })),
    h('option', { value: '', text: 'Bez książki (tylko nawyk)' }))) : null;
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const szybkie = [5, 10, 20, 50].filter((x) => x <= Math.max(cel * 2, 20)).map((x) => h('button', { type: 'button', class: 'chip', text: `+${x}`, on: { click: () => { ile.value = String(x); ile.focus(); } } }));
  okno(`${n.icon ?? ''} ${n.name}`.trim(), [
    blad,
    h('p', { class: 'drobny', text: `${data === ymd() ? 'Dziś' : 'Tego dnia'}: ${liczba(wartosc)} / ${liczba(cel)} ${n.unit ?? ''}` }),
    wybor ? h('div', { class: 'pole' }, h('label', { for: 'il-ksiazka', text: 'Która książka?' }), wybor) : null,
    h('div', { class: 'pole pole--krotkie' }, h('label', { for: 'il-ile', text: `Ile ${czytanie ? 'stron dzisiaj' : `dodać (${n.unit ?? 'razy'})`}?` }), ile),
    h('div', { class: 'chipy' }, ...szybkie, cel - wartosc > 0 ? h('button', { type: 'button', class: 'chip', text: `do celu (${liczba(cel - wartosc)})`, on: { click: () => { ile.value = String(cel - wartosc); } } }) : null),
    wartosc > 0 ? h('button', { type: 'button', class: 'link', text: `Wyzeruj ${data === ymd() ? 'dzisiejszy' : 'ten'} wynik`, on: { click: async () => { await ustawWartosc(n, data, 0); zamknijOkno(); toast(`Wyzerowano: ${n.name}`); } } }) : null,
  ], async () => {
    const dodaj = Math.round(Number(ile.value));
    if (!(dodaj >= 1 && dodaj <= 1000)) { pokazBlad(blad, 'Wpisz liczbę od 1 do 1000.'); ile.focus(); return; }
    const k = wybor?.value ? ksiazki.find((x) => x.id === wybor.value) : null;
    if (k) {
      const { roznica, nawyk } = await ustawStrone(k, (Number(k.pages_read) || 0) + dodaj);
      // Gdy książka się kończy (mniej stron do końca) albo strony trafiły do innego nawyku czytania — dopisz brakujące do tego nawyku.
      if (nawyk?.id !== n.id || roznica < dodaj) await ustawWartosc(n, data, wartosc + dodaj);
    } else await ustawWartosc(n, data, wartosc + dodaj);
    zamknijOkno();
    if (kafel && czytanie) kartkujKafelek(kafel);
    if (wartosc < cel && wartosc + dodaj >= cel) zaplanujPodlewanie(n.id);
    toast(`+${liczba(dodaj)} ${n.unit ?? ''}${k ? ` · ${k.title}` : ''}`.trim());
  }, { przycisk: 'Dodaj' });
  ile.select();
}

/**
 * Kafelek nawyku: dotknięcie odhacza (cel 1) albo dodaje 1 (licznik). „−1” cofa.
 * Pod kafelkiem „Odpuść dziś” (raz w tygodniu, dla nawyków dziennych i w wybrane dni; 0.22.0).
 * @param {any} n @param {Map<string, number>} w @param {string} data @param {Set<string>} [odp]
 */
function kafelek(n, w, data, odp = new Set()) {
  const cel = Number(n.target ?? 1);
  const wartosc = w.get(data) ?? 0;
  const gotowe = wartosc >= cel;
  const dniSerii = seria(n, w, ymd(), odp);
  const odpuszczony = odp.has(data) && !gotowe;
  const wTygodniu = odpuszczonyWTygodniu(odp, data);
  const moznaOdpuscic = n.frequency?.type !== 'weekly' && data === ymd() && !gotowe && !wartosc && !odpuszczony && !wTygodniu;
  const rodzaj = rodzajIkony(n);
  const scena = rodzajSceny(n);
  const plan = n.frequency?.type === 'weekly' ? `${wykonaniaWTygodniu(w, n, data)}/${n.frequency.times ?? 1} w tym tygodniu` : null;
  const etykieta = cel === 1
    ? `${n.name}: ${gotowe ? 'zrobione' : 'do zrobienia'}`
    : `${n.name}: ${liczba(wartosc)} z ${liczba(cel)} ${n.unit ?? ''}. ${cel > 5 && n.special !== 'water' ? 'Dotknij, aby wpisać, ile.' : 'Dotknij, aby dodać 1.'}`;
  const glowny = h('button', {
    type: 'button', class: 'nawyk__glowny', 'aria-label': etykieta,
    ...(cel === 1 ? { 'aria-pressed': String(gotowe) } : {}),
    on: { click: bezPowtorzen(async (/** @type {Event} */ e) => {
      // Nawyk z dużym celem (np. 20 stron, 10 000 kroków): okno „Ile dziś?” zamiast dodawania po 1 (0.24.0).
      if (cel > 5 && n.special !== 'water') { wpiszIlosc(n, data, wartosc, /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (e.currentTarget).closest('.nawyk'))); return; }
      const nowa = cel === 1 ? (gotowe ? 0 : 1) : wartosc + 1;
      const miejsce = /** @type {HTMLElement} */ (e.currentTarget).getBoundingClientRect();
      const kafel = /** @type {HTMLElement} */ (e.currentTarget).closest('.nawyk');
      const ukonczone = nowa >= cel && wartosc < cel;
      if (ukonczone) {
        zaplanujPodlewanie(n.id);
        // Woda liczy się do „wszystko zrobione” jak inne nawyki (audyt 0.24.0).
        const pozostale = [.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#dzis-nawyki .nawyk'))].filter((x) => !x.classList.contains('nawyk--gotowe') && x !== kafel).length
          + (document.querySelector('#dzis-nawyki .woda:not(.woda--gotowa)') ? 1 : 0);
        if (!pozostale) { falaWszystko = true; zaplanujRozkwit(); }
      }
      if (nowa < cel && wartosc >= cel) { cofnietyNawyk = n.id; zaplanujOpadanie(n.id); }
      if (rodzaj === 'czytanie' && nowa > wartosc && kafel) kartkujKafelek(/** @type {HTMLElement} */ (kafel));
      await ustawWartosc(n, data, nowa);
      if (nowa > wartosc) {
        ostatnioDotkniety = n.id;
        if (nowa >= cel && wartosc < cel) rozblysk(miejsce, /** @type {any} */ (KOLOR_PLATKOW)[n.color ?? 'lawenda']);
        dymekXP(miejsce, nowa >= cel && wartosc < cel ? (wartosc > 0 ? 10 - 3 : 10) : wartosc === 0 ? 3 : 0);
      }
    }, 250) },
  },
  // Animowana scena nawyku (0.25.0), a dla pozostałych — animowana ikona jak dotąd.
  SCENY.has(scena) ? h('span', { class: `nawyk__ikona nawyk__ikona--scena nawyk__ikona--${scena}`, 'aria-hidden': 'true' }, scenaNawyku(scena, odpuszczony ? 0 : wartosc / cel))
    : h('span', { class: `nawyk__ikona nawyk__ikona--${rodzaj}`, 'aria-hidden': 'true' }, h('span', { class: 'nawyk__emoji', text: n.icon || '✓' }),
      rodzaj === 'sen' ? h('span', { class: 'nawyk__zzz', text: 'z' }) : null, rodzaj === 'woda' ? h('span', { class: 'nawyk__chlup' }) : null),
  h('span', { class: 'nawyk__nazwa', text: n.name }),
  h('span', { class: 'nawyk__stan', text: odpuszczony ? 'Odpuszczone, seria trwa' : cel === 1 ? (gotowe ? 'Zrobione' : 'Do zrobienia') : `${liczba(wartosc)} / ${liczba(cel)} ${n.unit ?? ''}` }),
  cel > 1 ? pasek(wartosc / cel, 'nawyk__pasek', `nawyk:${n.id}:${data}`) : null,
  gotowe || cofnietyNawyk === n.id ? s('svg', { class: `nawyk__ptaszek${gotowe ? '' : ' nawyk__ptaszek--znika'}`, viewBox: '0 0 26 26', 'aria-hidden': 'true' }, s('circle', { cx: 13, cy: 13, r: 13 }), s('path', { d: 'M7.5 13.5l3.6 3.6 7.4-7.6' })) : null,
  h('span', { class: 'nawyk__seria' }, dniSerii ? plomien(dniSerii, gotowe && ostatnioDotkniety === n.id && PROGI_SERII.includes(dniSerii)) : null,
    [dniSerii ? `seria ${dniSerii}` : null, plan].filter(Boolean).join(' · ') || '\u00a0'));
  const pop = ostatnioDotkniety === n.id;
  if (pop) ostatnioDotkniety = '';
  const cofniety = cofnietyNawyk === n.id;
  if (cofniety) cofnietyNawyk = '';
  return h('div', { class: `nawyk nawyk--${n.color ?? 'lawenda'}${gotowe ? ' nawyk--gotowe' : ''}${pop ? ' nawyk--pop' : ''}${cofniety ? ' nawyk--cofniety' : ''}${odpuszczony ? ' nawyk--odpuszczony' : ''}` }, glowny,
    cel > 1 && wartosc > 0 ? h('button', {
      type: 'button', class: 'nawyk__minus', 'aria-label': `Odejmij 1: ${n.name}`, text: '−1',
      on: { click: bezPowtorzen(() => ustawWartosc(n, data, wartosc - 1), 250) },
    }) : null,
    moznaOdpuscic ? h('button', { type: 'button', class: 'nawyk__odpusc', 'aria-label': `Odpuść dziś: ${n.name}. Seria nie przepadnie. Można raz w tygodniu.`, text: 'Odpuść dziś',
      on: { click: bezPowtorzen(async () => { await odpusc(n, data, true); toast(`Odpuszczone: ${n.name}. Seria trwa, kolejne odpuszczenie od poniedziałku.`); }, 400) } }) : null,
    odpuszczony && data === ymd() ? h('button', { type: 'button', class: 'nawyk__odpusc', text: 'Cofnij odpuszczenie',
      on: { click: bezPowtorzen(() => odpusc(n, data, false), 400) } }) : null);
}

/**
 * Płomień serii: rośnie z liczbą dni (do 66), przy progach wybucha iskrami.
 * @param {number} dni @param {boolean} iskry
 */
function plomien(dni, iskry) {
  const el = h('span', { class: `plomien${iskry ? ' plomien--iskry' : ''}`, 'aria-hidden': 'true' }, h('span', { class: 'plomien__ogien', text: '🔥' }),
    ...(iskry ? Array.from({ length: 8 }, (_, i) => { const x = h('span', { class: 'plomien__iskra' }); x.style.setProperty('--a', `${i * 45}deg`); return x; }) : []));
  el.style.setProperty('--s', String(0.8 + Math.min(dni, 66) / 66 * 0.7));
  return el;
}

/** Pasek postępu; szerokość przez CSSOM (CSP blokuje atrybut style), płynnie od poprzedniej wartości. @param {number} ulamek @param {string} [klasa] @param {string} [klucz] */
export function pasek(ulamek, klasa = 'nawyk__pasek', klucz = '') {
  const wypelnienie = h('span');
  const cel = `${Math.round(Math.min(1, Math.max(0, ulamek)) * 100)}%`;
  if (klucz) plynnie(wypelnienie, klucz, 'width', cel); else wypelnienie.style.width = cel;
  return h('span', { class: klasa, 'aria-hidden': 'true' }, wypelnienie);
}

/** Szklanka wody na ekranie Dziś. @param {any} n @param {Map<string, number>} w @param {string} data */
function szklanka(n, w, data) {
  const cel = Number(n.target ?? 8), wartosc = w.get(data) ?? 0;
  const poziomWody = Math.min(1, wartosc / cel);
  const y = (1 - poziomWody) * 92;
  return h('div', { class: `woda${wartosc >= cel ? ' woda--gotowa' : ''}` },
    h('div', { class: `woda__szklanka${Date.now() - nalanoO < 1500 ? ' woda__szklanka--nalewanie' : ''}`, 'aria-hidden': 'true' }, svgSzklanki(y, `woda:${n.id}:${data}`)),
    h('div', { class: 'woda__opis' },
      h('p', { class: 'woda__tytul', text: 'Woda' }),
      h('p', { class: 'woda__licznik', text: `${liczba(wartosc)} z ${liczba(cel)} ${n.unit ?? 'szkl.'}` }),
      h('div', { class: 'przyciski' },
        h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: '−', 'aria-label': 'Odejmij szklankę', disabled: wartosc <= 0, on: { click: bezPowtorzen(() => ustawWartosc(n, data, wartosc - 1), 250) } }),
        h('button', { type: 'button', class: 'btn btn-glowny btn-maly', text: '+ Szklanka', on: { click: bezPowtorzen(async (/** @type {Event} */ e) => {
          const przycisk = /** @type {HTMLElement} */ (e.currentTarget);
          const miejsce = przycisk.getBoundingClientRect();
          const szkl = przycisk.closest('.woda')?.querySelector('.woda__szklanka svg');
          if (szkl) dzbanek(szkl.getBoundingClientRect());
          nalanoO = Date.now();
          await ustawWartosc(n, data, wartosc + 1);
          dymekXP(miejsce, wartosc + 1 === cel ? 10 : wartosc === 0 ? 3 : 0);
        }, 700) } }))));
}

/** @param {number} y przesunięcie wody w dół (0 = pełna, 92 = pusta) @param {string} klucz */
let licznikSzklanek = 0;
function svgSzklanki(y, klucz) {
  const id = `woda-${++licznikSzklanek}`;
  const ksztalt = 'M10 8h60l-7 104H17z';
  // Woda z falującą powierzchnią: fala to szerszy kształt przesuwany w poziomie.
  const ciecz = s('g', { class: 'woda__ciecz' },
    s('path', { class: 'woda__fala', d: 'M-40 22 q 10 -5 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 V 140 H -40 Z' }),
    s('rect', { class: 'woda__fala-tlo', x: 0, y: 24, width: 80, height: 120 }));
  plynnie(ciecz, klucz, 'transform', `translateY(${y.toFixed(1)}px)`);
  return s('svg', { viewBox: '0 0 80 120', width: 64, height: 96 },
    s('defs', {}, s('clipPath', { id }, s('path', { d: ksztalt }))),
    s('g', { 'clip-path': `url(#${id})` }, ciecz),
    s('path', { class: 'woda__kontur', d: ksztalt }));
}

/**
 * Sekcja nawyków na ekranie Dziś (wybrany dzień).
 * @param {HTMLElement} kontener @param {string} data
 */
export async function renderNawykiDnia(kontener, data) {
  const { nawyki, logi } = await db.wczytajPostepy();
  const aktywne = nawyki.filter((n) => n.active !== false && zaplanowany(n, data)).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const woda = aktywne.find((n) => n.special === 'water');
  const reszta = aktywne.filter((n) => n !== woda);
  // Woda liczy się jak każdy nawyk (0.23.0), choć ma swoją dużą szklankę.
  const zrobione = aktywne.filter((n) => (wartosciNawyku(logi, n.id).get(data) ?? 0) >= Number(n.target ?? 1)).length;
  $('#dzis-nawyki-postep').textContent = aktywne.length ? `${zrobione} z ${aktywne.length}` : '';
  if (!aktywne.length) {
    kontener.replaceChildren(h('p', { class: 'pusty pusty--maly' }, 'Nie masz jeszcze nawyków. ', h('a', { href: '#nawyki', text: 'Dodaj pierwszy' }), ' albo ',
      h('button', { type: 'button', class: 'link', text: 'włącz licznik wody', on: { click: () => zapiszNawyk({ ...SZABLONY[0] }) } }), '.'));
    return;
  }
  const ogrod = h('div');
  rysujOgrod(ogrod, nawyki.filter((n) => n.active !== false), logi, { maly: true });
  kontener.replaceChildren(...[
    ogrod,
    woda ? szklanka(woda, wartosciNawyku(logi, woda.id), data) : null,
    reszta.length ? (() => {
      const siatka = h('div', { class: `siatka-nawykow${falaWszystko ? ' siatka-nawykow--fala' : ''}` }, reszta.map((n, i) => {
        const k = kafelek(n, wartosciNawyku(logi, n.id), data, odpuszczone(logi, n.id));
        k.style.setProperty('--i', String(i));
        return k;
      }));
      if (falaWszystko) { falaWszystko = false; setTimeout(() => { toast('Wszystko na dziś zrobione! Ogród rozkwita 🌸'); konfetti(50); }, 350); }
      return siatka;
    })() : null,
  ].filter((x) => x != null));
}

/** Zapis nawyku z uzupełnieniem kolejności. @param {Record<string, any>} n */
async function zapiszNawyk(n) {
  const wszystkie = await db.wszystkie('habits');
  return db.zapisz('habits', {
    frequency: { type: 'daily' }, target: 1, color: 'lawenda', active: true, start_date: ymd(),
    sort: n.sort ?? Math.max(0, ...wszystkie.map((x) => x.sort ?? 0)) + 1, ...n,
  });
}

// ---------- Ekran Nawyki ----------
export function init() {
  $('#nawyki-dodaj').addEventListener('click', () => otworzEdycje(null));
}

export async function render() {
  const dane = await db.wczytajPostepy();
  const dzis = ymd();
  pasekPoziomu($('#nawyki-poziom'), obliczXP(dane));
  rysujOgrod($('#nawyki-ogrod'), dane.nawyki.filter((n) => n.active !== false), dane.logi);
  const aktywne = dane.nawyki.filter((n) => n.active !== false).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const wstrzymane = dane.nawyki.filter((n) => n.active === false);
  const lista = $('#nawyki-lista');
  renderGotowe(dane.nawyki);
  if (!dane.nawyki.length) {
    lista.replaceChildren(h('div', { class: 'pusty' },
      h('p', { text: 'Zacznij od jednego, małego nawyku. Łatwiej utrzymać jeden niż pięć naraz. Wybierz z gotowych powyżej albo dodaj własny.' })));
    return;
  }
  const wiersz = (/** @type {any} */ n) => {
    const w = wartosciNawyku(dane.logi, n.id);
    const odp = odpuszczone(dane.logi, n.id);
    const sk = skutecznosc(n, w, dzis, 30, odp);
    const cel = dane.cele.find((c) => c.id === n.goal_id);
    return h('li', { class: `wiersz-nawyku nawyk--${n.color ?? 'lawenda'}` },
      h('span', { class: 'nawyk__ikona', 'aria-hidden': 'true', text: n.icon || '✓' }),
      h('div', { class: 'wiersz-nawyku__tresc' },
        h('p', { class: 'wiersz-nawyku__nazwa', text: n.name }),
        h('p', { class: 'drobny', text: [opisCzestotliwosci(n), Number(n.target ?? 1) > 1 ? `cel ${liczba(Number(n.target))} ${n.unit ?? ''}` : null, cel ? `cel: ${cel.title}` : null].filter(Boolean).join(' · ') }),
        n.cue ? h('p', { class: 'drobny wiersz-nawyku__plan', text: n.cue }) : null,
        h('p', { class: 'drobny' }, h('strong', { text: `seria ${seria(n, w, dzis, odp)}` }), sk == null ? '' : ` · ${Math.round(sk * 100)}% w 30 dniach`, ` · ${historia14(n, w, dzis)}`),
        dzienAutomatyzmu(n, dzis)),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Edytuj', 'aria-label': `Edytuj: ${n.name}`, on: { click: () => otworzEdycje(n) } }));
  };
  lista.replaceChildren(...[
    h('ul', { class: 'lista-nawykow' }, aktywne.map(wiersz)),
    wstrzymane.length ? h('details', { class: 'rozwijane' }, h('summary', { text: `Wstrzymane (${wstrzymane.length})` }), h('ul', { class: 'lista-nawykow' }, wstrzymane.map(wiersz))) : null,
  ].filter((x) => x != null));
}

/** Ostatnie 14 dni jako kropki (tekstowo dla czytnika). @param {any} n @param {Map<string, number>} w @param {string} dzis */
function historia14(n, w, dzis) {
  let t = '';
  for (let i = 13; i >= 0; i--) {
    const [r, m, d] = dzis.split('-').map(Number);
    const dz = ymd(new Date(r, m - 1, d - i));
    t += (w.get(dz) ?? 0) >= Number(n.target ?? 1) ? '●' : zaplanowany(n, dz) ? '○' : '·';
  }
  return t;
}

/** „Dzień X z ~66” przez pierwsze tygodnie (Lally i in., 2010: mediana 66 dni, zakres 18–254). @param {any} n @param {string} dzis */
function dzienAutomatyzmu(n, dzis) {
  const [r1, m1, d1] = (n.start_date ?? dzis).split('-').map(Number), [r2, m2, d2] = dzis.split('-').map(Number);
  const dzien = Math.round((Date.UTC(r2, m2 - 1, d2) - Date.UTC(r1, m1 - 1, d1)) / 86400000) + 1;
  if (dzien > 90 || dzien < 1) return null;
  return h('p', { class: 'drobny', text: `Dzień ${dzien} z około 66. Tyle średnio trwa, zanim nawyk staje się automatyczny (u różnych osób 18–254 dni).` });
}

// ---------- Okno edycji ----------
/** @type {HTMLDialogElement|null} */ let dialog = null;

/** Sekcja „Gotowe nawyki z animacją” na ekranie Nawyki (0.26.0); otwarta, dopóki nie masz żadnego nawyku. @param {any[]} nawyki */
function renderGotowe(nawyki) {
  const miejsce = $('#nawyki-gotowe');
  const otwarte = miejsce.querySelector('details')?.open ?? !nawyki.length;
  miejsce.replaceChildren(h('details', { class: 'rozwijane gotowe-sekcja', open: otwarte },
    h('summary', {}, h('strong', { text: `🎬 Gotowe nawyki z animacją (${WSZYSTKIE.length})` }), h('span', { class: 'drobny', text: ' — dotknij, aby dodać' })),
    galeriaGotowych((sz) => otworzEdycje(null, sz), nawyki)));
}

/** Okno z galerią gotowych nawyków (z formularza „Nowy nawyk”). */
async function otworzGotowe() {
  dialog?.close();
  const nawyki = await db.wszystkie('habits');
  okno('Gotowe nawyki z animacją', [h('p', { class: 'drobny', text: 'Wybierz nawyk — formularz wypełni się sam, a cel i częstotliwość możesz zmienić.' }),
    galeriaGotowych((sz) => { zamknijOkno(); otworzEdycje(null, sz); }, nawyki)], null, { klasa: 'dialog--gotowe' });
}

/** @param {any|null} n @param {Record<string, any>} [szablon] */
export async function otworzEdycje(n, szablon) {
  dialog?.remove();
  const src = n ?? { frequency: { type: 'daily' }, target: 1, color: 'lawenda', ...szablon };
  // Woda (0.27.0): cel w szklankach wg zaleceń EFSA dla płci z „O Tobie”.
  if (!n && szablon?.special === 'water') src.target = Math.round(zalecanePicie(plec()).szklanki);
  const rok = Number(ymd().slice(0, 4));
  const cele = (await db.wszystkie('goals')).filter((c) => c.status !== 'dropped' && c.year >= rok - 1);
  const f = src.frequency ?? { type: 'daily' };
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const pole = (/** @type {string} */ id, /** @type {string} */ etykieta, /** @type {HTMLElement} */ wejscie, /** @type {string[]} */ [opis] = []) =>
    h('div', { class: 'pole' }, h('label', { for: id, text: etykieta }), opis ? h('p', { class: 'drobny', text: opis }) : null, wejscie);
  const nazwa = /** @type {HTMLInputElement} */ (h('input', { id: 'naw-nazwa', type: 'text', maxlength: 60, value: src.name ?? '', required: true }));
  const ikonaPole = /** @type {HTMLInputElement} */ (h('input', { id: 'naw-ikona', type: 'text', maxlength: 4, value: src.icon ?? '', placeholder: '🙂', class: 'pole-ikony' }));
  const kolor = /** @type {HTMLSelectElement} */ (h('select', { id: 'naw-kolor' }, KOLORY.map((k) => h('option', { value: k, text: /** @type {any} */ (NAZWY_KOLOROW)[k], selected: k === src.color }))));
  const typ = /** @type {HTMLSelectElement} */ (h('select', { id: 'naw-typ' },
    h('option', { value: 'daily', text: 'Codziennie', selected: f.type === 'daily' }),
    h('option', { value: 'days', text: 'W wybrane dni', selected: f.type === 'days' }),
    h('option', { value: 'weekly', text: 'Kilka razy w tygodniu', selected: f.type === 'weekly' })));
  const dni = h('fieldset', { class: 'dni-tygodnia', hidden: f.type !== 'days' }, h('legend', { class: 'sr-only', text: 'Dni tygodnia' }),
    NAZWY_DNI.map((d, i) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', value: String(i + 1), checked: (f.days ?? [1, 2, 3, 4, 5]).includes(i + 1) }), h('span', { text: d }))));
  const razy = /** @type {HTMLInputElement} */ (h('input', { id: 'naw-razy', type: 'number', min: 1, max: 7, value: String(f.times ?? 3), inputmode: 'numeric' }));
  const razyPole = pole('naw-razy', 'Ile razy w tygodniu', razy);
  razyPole.hidden = f.type !== 'weekly';
  typ.addEventListener('change', () => { dni.hidden = typ.value !== 'days'; razyPole.hidden = typ.value !== 'weekly'; });
  const cel = /** @type {HTMLInputElement} */ (h('input', { id: 'naw-cel', type: 'number', min: 1, max: 1000, step: 'any', value: String(src.target ?? 1), inputmode: 'decimal' }));
  const jednostka = /** @type {HTMLInputElement} */ (h('input', { id: 'naw-jednostka', type: 'text', maxlength: 20, value: src.unit ?? '', placeholder: 'np. min, stron, szkl.' }));
  const plan = /** @type {HTMLInputElement} */ (h('input', { id: 'naw-plan', type: 'text', maxlength: 160, value: src.cue ?? '', placeholder: 'Po porannej kawie → 10 min rozciągania' }));
  const celRoczny = /** @type {HTMLSelectElement} */ (h('select', { id: 'naw-cel-roczny' }, h('option', { value: '', text: '— bez celu —' }),
    cele.map((c) => h('option', { value: c.id, text: `${c.title} (${c.year})`, selected: c.id === src.goal_id }))));
  const aktywny = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox', checked: src.active !== false }));

  const zapisz = bezPowtorzen(async () => {
    const t = nazwa.value.trim();
    if (!t) { pokazBlad(blad, 'Podaj nazwę nawyku.'); nazwa.focus(); return; }
    const ileCel = Number(cel.value.replace(',', '.'));
    if (!(ileCel > 0 && ileCel <= 1000)) { pokazBlad(blad, 'Cel dzienny musi być liczbą od 1 do 1000.'); cel.focus(); return; }
    /** @type {any} */ const freq = { type: typ.value };
    if (typ.value === 'days') {
      const wybrane = [...dni.querySelectorAll('input:checked')].map((x) => Number(/** @type {HTMLInputElement} */ (x).value));
      if (!wybrane.length) { pokazBlad(blad, 'Wybierz przynajmniej jeden dzień.'); return; }
      freq.days = wybrane;
    }
    if (typ.value === 'weekly') freq.times = Math.min(7, Math.max(1, Math.round(Number(razy.value) || 1)));
    await zapiszNawyk({
      ...(n ?? {}), ...(szablon?.special && !n ? { special: szablon.special } : {}),
      name: t, icon: ikonaPole.value.trim() || null, color: kolor.value, frequency: freq, target: ileCel,
      unit: jednostka.value.trim() || null, cue: plan.value.trim() || null, goal_id: celRoczny.value || null, active: aktywny.checked,
    });
    /** @type {HTMLDialogElement} */ (dialog).close();
    toast(n ? 'Nawyk zapisany' : 'Nawyk dodany. Odhaczasz go na ekranie Dziś.');
  });

  const usunBtn = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly', text: 'Usuń nawyk' }));
  if (n) dwaDotkniecia(usunBtn, async () => { const przywroc = await db.usunZCofnieciem([['habits', n.id]]); /** @type {HTMLDialogElement} */ (dialog).close(); toastCofnij('Nawyk usunięty razem z historią.', przywroc); }, 'Usunąć z całą historią?');

  dialog = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog', 'aria-labelledby': 'naw-tytul' },
    h('form', { class: 'dialog__tresc', novalidate: true, on: { submit: (/** @type {Event} */ e) => { e.preventDefault(); zapisz(); } } },
      h('div', { class: 'dialog__naglowek' }, h('h2', { id: 'naw-tytul', text: n ? 'Edytuj nawyk' : 'Nowy nawyk' }),
        h('button', { type: 'button', class: 'przycisk-ikona', 'data-zamknij': '', 'aria-label': 'Zamknij', text: '✕' })),
      n || szablon ? null : h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly naw-gotowe', text: `🎬 Wybierz z gotowych nawyków z animacją (${WSZYSTKIE.length})`,
        on: { click: () => otworzGotowe() } }),
      h('div', { class: 'pola-2 pola-2--nazwa' }, pole('naw-ikona', 'Ikona', ikonaPole), pole('naw-nazwa', 'Nazwa', nazwa)),
      h('div', { class: 'pola-2' }, pole('naw-typ', 'Jak często', typ), pole('naw-kolor', 'Kolor', kolor)),
      dni, razyPole,
      h('div', { class: 'pola-2' }, pole('naw-cel', 'Cel na dzień', cel), pole('naw-jednostka', 'Jednostka', jednostka)),
      pole('naw-plan', 'Kiedy i gdzie', plan, ['Konkretny plan „po czym zrobię co” wyraźnie pomaga zacząć (Gollwitzer i Sheeran, 2006).']),
      pole('naw-cel-roczny', 'Przypnij do celu rocznego', celRoczny),
      h('label', { class: 'opcja opcja--mala' }, aktywny, h('span', { text: 'Aktywny (odznacz, aby wstrzymać bez kasowania historii)' })),
      blad,
      h('div', { class: 'dialog__stopka' }, n ? usunBtn : null,
        h('button', { type: 'button', class: 'btn btn-drugorzedny', 'data-zamknij': '', text: 'Anuluj' }),
        h('button', { type: 'submit', class: 'btn btn-glowny', text: 'Zapisz' })))));
  dialog.addEventListener('close', () => dialog?.remove());
  document.body.append(dialog);
  otworzDialog(dialog);
}
