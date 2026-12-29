// @ts-check
/**
 * Koło życia: 8 obszarów ocenianych w skali 1–10. Wynik z quizu (4 stwierdzenia na obszar, w tym jedno odwrócone,
 * plus pytanie o ważność) albo z szybkiej oceny suwakami. Zapis jako przegląd rodzaju 'wheel' (tabela reviews).
 * To narzędzie do refleksji, nie zwalidowany test psychologiczny.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { $, h, s, toast } from './utils.js';
import { XP } from './postepy.js';
import { konfetti, dymekXP, bezRuchu } from './animacje.js';
import { okno, zamknijOkno } from './okno.js';
import { otworzCel } from './rok.js';

export const tytul = 'Koło życia';

/** Obszary koła: id, nazwa krótka, pełna, kolor, obszar celu rocznego. */
export const OBSZARY_KOLA = Object.freeze([
  { id: 'zdrowie', krotko: 'Zdrowie', nazwa: 'Zdrowie i energia', kolor: '#5FB48C', cel: 'zdrowie' },
  { id: 'praca', krotko: 'Praca', nazwa: 'Praca i kariera', kolor: '#4E8FBF', cel: 'praca' },
  { id: 'finanse', krotko: 'Finanse', nazwa: 'Finanse', kolor: '#D8A93F', cel: 'finanse' },
  { id: 'bliscy', krotko: 'Bliscy', nazwa: 'Rodzina i partner', kolor: '#D97EA4', cel: 'relacje' },
  { id: 'ludzie', krotko: 'Przyjaciele', nazwa: 'Przyjaciele i ludzie', kolor: '#E9976B', cel: 'relacje' },
  { id: 'rozwoj', krotko: 'Rozwój', nazwa: 'Rozwój i nauka', kolor: '#7C6BC4', cel: 'rozwoj' },
  { id: 'odpoczynek', krotko: 'Odpoczynek', nazwa: 'Odpoczynek i pasje', kolor: '#4FB3B8', cel: 'inne' },
  { id: 'dom', krotko: 'Dom', nazwa: 'Dom i otoczenie', kolor: '#B4825A', cel: 'dom' },
]);

/** Stwierdzenia quizu: [tekst, odwrócone?]. */
export const PYTANIA = Object.freeze({
  zdrowie: [['Zwykle się wysypiam.', false], ['Mam energię na to, co chcę robić w ciągu dnia.', false], ['Ruszam się tyle, ile potrzebuje moje ciało.', false], ['Dolegliwości często przeszkadzają mi w codziennym życiu.', true]],
  praca: [['Moja praca (albo nauka) daje mi poczucie sensu.', false], ['Wiem, w jakim kierunku chcę się rozwijać zawodowo.', false], ['Mam wpływ na to, jak wygląda mój dzień pracy.', false], ['Praca często odbiera mi siły na resztę życia.', true]],
  finanse: [['Moje dochody pokrywają bieżące potrzeby.', false], ['Mam odłożone pieniądze na nieprzewidziane wydatki.', false], ['Wiem, na co wydaję pieniądze.', false], ['Myśli o pieniądzach często mnie niepokoją.', true]],
  bliscy: [['Czuję bliskość z rodziną lub partnerem.', false], ['Mogę liczyć na wsparcie bliskich.', false], ['Spędzamy razem czas, który ma dla mnie wartość.', false], ['W relacjach z bliskimi jest więcej napięcia niż spokoju.', true]],
  ludzie: [['Mam osoby, do których mogę zadzwonić z problemem.', false], ['Spotykam się z ludźmi tak często, jak chcę.', false], ['Czuję, że należę do jakiejś grupy lub społeczności.', false], ['Często czuję się samotnie.', true]],
  rozwoj: [['Regularnie uczę się czegoś nowego.', false], ['Mam cele, które mnie motywują.', false], ['Czuję, że rozwijam się w porównaniu z zeszłym rokiem.', false], ['Ciągle odkładam to, czego naprawdę chcę się nauczyć.', true]],
  odpoczynek: [['Mam czas tylko dla siebie.', false], ['Regularnie robię coś wyłącznie dla przyjemności.', false], ['Potrafię odpocząć bez poczucia winy.', false], ['Moje dni są tak wypełnione, że brakuje w nich miejsca na radość.', true]],
  dom: [['Dobrze się czuję w miejscu, w którym mieszkam.', false], ['Mój dom pomaga mi odpocząć.', false], ['Moja okolica i otoczenie mi sprzyjają.', false], ['Sprawy do załatwienia w domu ciągle mnie przytłaczają.', true]],
});
const SKALA = ['Zdecydowanie nie', 'Raczej nie', 'Trudno powiedzieć', 'Raczej tak', 'Zdecydowanie tak'];
const WAZNOSC = ['Mało ważny', 'Średnio', 'Ważny', 'Bardzo ważny', 'Najważniejszy'];

/**
 * Wynik obszaru 1–10 z odpowiedzi 1–5 (odwrócone liczone jako 6 − x). Null, gdy brak odpowiedzi.
 * @param {(number|null|undefined)[]} odp @param {boolean[]} odwrocone
 */
export function wynikObszaru(odp, odwrocone) {
  const w = odp.map((x, i) => (x == null ? null : odwrocone[i] ? 6 - x : x)).filter((x) => x != null);
  if (!w.length) return null;
  const srednia = /** @type {number[]} */ (w).reduce((a, b) => a + b, 0) / w.length;
  return Math.round((1 + ((srednia - 1) / 4) * 9) * 10) / 10;
}

/**
 * Obszary, którym warto się przyjrzeć: największa różnica między ważnością (1–5 → 2–10) a wynikiem.
 * @param {Record<string, number>} wyniki @param {Record<string, number>} [waznosc]
 */
export function priorytety(wyniki, waznosc = {}) {
  return OBSZARY_KOLA.filter((o) => wyniki[o.id] != null)
    .map((o) => ({ ...o, wynik: wyniki[o.id], luka: (waznosc[o.id] ? waznosc[o.id] * 2 : 8) - wyniki[o.id] }))
    .sort((a, b) => b.luka - a.luka || a.wynik - b.wynik);
}

/** Wybrane koło do pokazania (id) i do porównania. */
let pokazane = '';
/** Koło już narysowane z animacją (bez powtórki przy każdej synchronizacji). */
let animowane = '';

export function init() {
  $('#kolo-quiz').addEventListener('click', () => quiz());
  $('#kolo-szybko').addEventListener('click', () => szybkaOcena());
}

export async function render() {
  const kola = (await db.wszystkie('reviews')).filter((r) => r.kind === 'wheel' && r.answers?.wyniki)
    .sort((a, b) => String(b.period_start).localeCompare(String(a.period_start)) || String(b.updated_at).localeCompare(String(a.updated_at)));
  const biezace = kola.find((k) => k.id === pokazane) ?? kola[0];
  const poprzednie = biezace ? kola[kola.indexOf(biezace) + 1] : undefined;
  if (!biezace) {
    $('#kolo-wynik').replaceChildren(h('div', { class: 'kolo-start' },
      rysujKolo(Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, 0])), null, { pusty: true }),
      h('p', { text: 'Koło życia pokazuje, jak oceniasz 8 obszarów swojego życia w skali 1–10. Odpowiedz na 40 krótkich pytań (ok. 5 minut) albo oceń obszary od razu suwakami.' })));
    $('#kolo-historia').replaceChildren();
    return;
  }
  const { wyniki, waznosc = {} } = biezace.answers;
  const lista = priorytety(wyniki, waznosc);
  const srednia = Object.values(wyniki).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0) / Object.values(wyniki).length;
  const roznica = (/** @type {string} */ id) => (poprzednie?.answers?.wyniki?.[id] == null ? null : Math.round((wyniki[id] - poprzednie.answers.wyniki[id]) * 10) / 10);
  const fmt = (/** @type {number} */ x) => x.toFixed(1).replace('.', ',');
  const kluczAnimacji = `${biezace.id}|${biezace.updated_at}`;
  $('#kolo-wynik').replaceChildren(
    h('p', { class: 'kolo-data', text: `${dataPl(biezace.period_start)} · ${biezace.answers.tryb === 'quiz' ? 'quiz' : 'szybka ocena'} · średnio ${fmt(srednia)} / 10` }),
    rysujKolo(wyniki, poprzednie?.answers?.wyniki ?? null, { animuj: animowane !== kluczAnimacji }),
    poprzednie ? h('p', { class: 'drobny kolo-legenda' }, h('span', { class: 'kolo-legenda__linia', 'aria-hidden': 'true' }), ` Przerywana linia: ${dataPl(poprzednie.period_start)}`) : null,
    h('ul', { class: 'kolo-lista' }, OBSZARY_KOLA.map((o) => {
      const r = roznica(o.id);
      const kropka = h('span', { class: 'kolo-lista__kropka', 'aria-hidden': 'true' });
      kropka.style.background = o.kolor;
      return h('li', {}, kropka, h('span', { class: 'kolo-lista__nazwa', text: o.nazwa }),
        h('strong', { text: fmt(wyniki[o.id]) }),
        r ? h('span', { class: `kolo-lista__zmiana ${r > 0 ? 'w-gore' : 'w-dol'}`, text: `${r > 0 ? '▲' : '▼'} ${fmt(Math.abs(r))}` }) : h('span'));
    })),
    h('section', { class: 'kolo-fokus' },
      h('h2', { text: 'Na czym się skupić' }),
      h('p', { class: 'drobny', text: biezace.answers.waznosc ? 'Największa różnica między tym, jak ważny jest obszar, a tym, jak go oceniasz.' : 'Najniżej ocenione obszary.' }),
      ...lista.slice(0, 2).map((o) => h('div', { class: 'kolo-fokus__karta' },
        h('p', {}, h('strong', { text: o.nazwa }), ` · ${fmt(o.wynik)} / 10`, waznosc[o.id] ? ` · ważność: ${WAZNOSC[waznosc[o.id] - 1].toLowerCase()}` : ''),
        h('p', { class: 'drobny', text: podpowiedz(o.id) }),
        h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: '+ Cel w tym obszarze', on: { click: () => otworzCel(null, { area: o.cel, year: Number(ymd().slice(0, 4)) }) } })))),
    h('p', { class: 'drobny kolo-uwaga', text: 'To narzędzie do refleksji, nie test psychologiczny. Wynik pokazuje Twoją ocenę w tej chwili. Warto wracać co kwartał i porównywać.' }));

  animowane = kluczAnimacji;
  $('#kolo-historia').replaceChildren(...(kola.length > 1 ? [h('h2', { text: 'Poprzednie koła' }), h('ul', { class: 'kolo-historia' }, kola.map((k) => h('li', {},
    h('button', { type: 'button', class: `link${k === biezace ? ' kolo-historia--wybrane' : ''}`, 'aria-current': k === biezace ? 'true' : null,
      text: `${dataPl(k.period_start)} · średnio ${fmt(Object.values(/** @type {Record<string, number>} */ (k.answers.wyniki)).reduce((a, b) => a + b, 0) / OBSZARY_KOLA.length)}`,
      on: { click: () => { pokazane = k.id; render(); } } }))))] : []));
}

/** @param {string} d */
const dataPl = (d) => new Date(`${d}T12:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

/** Krótka podpowiedź pierwszego kroku dla obszaru. @param {string} id */
function podpowiedz(id) {
  return /** @type {Record<string, string>} */ ({
    zdrowie: 'Mały krok: stała pora snu albo 20 minut ruchu dziennie jako nawyk.',
    praca: 'Mały krok: zapisz, co w pracy daje Ci energię, a co ją zabiera, i zmień jedną rzecz.',
    finanse: 'Mały krok: przez miesiąc zapisuj wydatki albo ustaw stały przelew na oszczędności.',
    bliscy: 'Mały krok: jeden wspólny wieczór w tygodniu bez telefonów.',
    ludzie: 'Mały krok: raz w tygodniu odezwij się do kogoś, z kim dawno nie rozmawiałaś.',
    rozwoj: 'Mały krok: 15 minut nauki dziennie albo jedna książka miesięcznie na Półce.',
    odpoczynek: 'Mały krok: wpisz do Tygodnia jeden blok czasu tylko dla siebie.',
    dom: 'Mały krok: jedna rzecz w domu, która przeszkadza, załatwiona w tym tygodniu.',
  })[id] ?? '';
}

/**
 * Koło jako SVG: 8 klinów o promieniu zależnym od wyniku, siatka 2/4/6/8/10, poprzednie koło przerywaną linią.
 * @param {Record<string, number>} wyniki @param {Record<string, number>|null} poprzednie @param {{ pusty?: boolean, animuj?: boolean }} [o]
 */
export function rysujKolo(wyniki, poprzednie, { pusty = false, animuj = true } = {}) {
  const C = 180, R = 118, n = OBSZARY_KOLA.length, krok = (2 * Math.PI) / n;
  const pkt = (/** @type {number} */ r, /** @type {number} */ k) => [C + r * Math.sin(k), C - r * Math.cos(k)].map((x) => x.toFixed(1)).join(' ');
  const klin = (/** @type {number} */ r, /** @type {number} */ i) => `M${C} ${C} L${pkt(r, i * krok)} A${r} ${r} 0 0 1 ${pkt(r, (i + 1) * krok)} Z`;
  const ruch = animuj && !bezRuchu();
  const opis = OBSZARY_KOLA.map((o) => `${o.nazwa} ${wyniki[o.id] ?? '–'}`).join(', ');
  return s('svg', { class: `kolo${pusty ? ' kolo--puste' : ''}`, viewBox: '-46 0 452 360', role: 'img', 'aria-label': pusty ? 'Puste koło życia' : `Koło życia: ${opis}` },
    ...[2, 4, 6, 8, 10].map((x) => s('circle', { class: 'kolo__siatka', cx: C, cy: C, r: (R * x) / 10 })),
    ...OBSZARY_KOLA.map((_, i) => s('line', { class: 'kolo__szprycha', x1: C, y1: C, x2: pkt(R, i * krok).split(' ')[0], y2: pkt(R, i * krok).split(' ')[1] })),
    ...OBSZARY_KOLA.map((o, i) => {
      const w = Math.max(0, Math.min(10, wyniki[o.id] ?? 0));
      const el = s('path', { class: `kolo__klin${ruch ? ' kolo__klin--ruch' : ''}`, d: klin((R * w) / 10, i), fill: o.kolor });
      /** @type {SVGElement} */ (el).style.animationDelay = `${i * 70}ms`;
      return el;
    }),
    ...(poprzednie ? OBSZARY_KOLA.map((o, i) => (poprzednie[o.id] == null ? null : s('path', { class: 'kolo__poprzednie', d: klin((R * poprzednie[o.id]) / 10, i) }))).filter((x) => x != null) : []),
    ...OBSZARY_KOLA.map((o, i) => {
      const k = (i + 0.5) * krok;
      const x = C + (R + 22) * Math.sin(k), y = C - (R + 22) * Math.cos(k);
      const kotwica = Math.abs(Math.sin(k)) < 0.2 ? 'middle' : Math.sin(k) > 0 ? 'start' : 'end';
      return s('text', { class: 'kolo__etykieta', x: x.toFixed(1), y: (y + 4).toFixed(1), 'text-anchor': kotwica }, o.krotko,
        pusty ? null : s('tspan', { class: 'kolo__liczba', dx: 4, text: String(wyniki[o.id] ?? '–').replace('.', ',') }));
    }));
}

/** Zapis koła (jedno na dzień: dzisiejsze nadpisuje). @param {Record<string, any>} answers */
async function zapisz(answers) {
  const dzis = ymd();
  const istniejace = (await db.wszystkie('reviews')).find((r) => r.kind === 'wheel' && r.period_start === dzis);
  const miesiac = dzis.slice(0, 7);
  const pierwszeWMiesiacu = !(await db.wszystkie('reviews')).some((r) => r.kind === 'wheel' && String(r.period_start).startsWith(miesiac));
  const zapisane = await db.zapisz('reviews', { ...(istniejace ?? {}), kind: 'wheel', period_start: dzis, answers });
  pokazane = zapisane.id;
  zamknijOkno();
  if (!bezRuchu()) konfetti(30);
  if (pierwszeWMiesiacu) dymekXP(/** @type {DOMRect} */ ($('#kolo-wynik').getBoundingClientRect()), XP.kolo);
  toast(pierwszeWMiesiacu ? `Koło zapisane: +${XP.kolo} XP` : 'Koło zapisane');
  if (location.hash.split('?')[0] !== '#kolo') location.hash = '#kolo';
}

/** Quiz krok po kroku: jeden obszar na ekran (4 stwierdzenia + ważność), na końcu zapis. */
function quiz() {
  /** @type {Record<string, (number|null)[]>} */ const odp = Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, [null, null, null, null]]));
  /** @type {Record<string, number|null>} */ const waz = Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, null]));
  let krok = 0;
  const tresc = h('div', { class: 'quiz' });
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const wstecz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Wstecz' }));
  const dalej = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-glowny', text: 'Dalej' }));

  const skala = (/** @type {string} */ nazwa, /** @type {string[]} */ etykiety, /** @type {number|null} */ wartosc, /** @type {(v: number) => void} */ ustaw, /** @type {string} */ legenda) =>
    h('fieldset', { class: 'quiz__pytanie' }, h('legend', { text: legenda }),
      h('div', { class: 'quiz__skala' }, etykiety.map((e, i) => h('label', { class: 'quiz__opcja' },
        h('input', { type: 'radio', name: nazwa, value: String(i + 1), checked: wartosc === i + 1, on: { change: () => { ustaw(i + 1); blad.hidden = true; } } }),
        h('span', { class: 'quiz__kolko', 'aria-hidden': 'true', text: String(i + 1) }), h('span', { class: 'quiz__etykieta', text: e })))));

  const rysuj = (/** @type {number} */ kierunek = 1) => {
    const o = OBSZARY_KOLA[krok];
    const kropki = h('div', { class: 'quiz__postep', 'aria-hidden': 'true' }, OBSZARY_KOLA.map((x, i) => {
      const k = h('span', { class: `quiz__kropka${i < krok ? ' quiz__kropka--zrobiona' : i === krok ? ' quiz__kropka--teraz' : ''}` });
      if (i <= krok) k.style.background = x.kolor;
      return k;
    }));
    const naglowek = h('div', { class: 'quiz__obszar' }, h('p', { class: 'drobny', text: `Obszar ${krok + 1} z ${OBSZARY_KOLA.length}` }), h('h3', { text: o.nazwa }));
    naglowek.style.setProperty('--kolor', o.kolor);
    const strona = h('div', { class: `quiz__strona${bezRuchu() ? '' : kierunek > 0 ? ' quiz__strona--z-prawej' : ' quiz__strona--z-lewej'}` },
      naglowek,
      ...PYTANIA[/** @type {keyof typeof PYTANIA} */ (o.id)].map(([tekst], i) => skala(`q-${o.id}-${i}`, SKALA, odp[o.id][i], (v) => { odp[o.id][i] = v; }, /** @type {string} */ (tekst))),
      skala(`w-${o.id}`, WAZNOSC, waz[o.id], (v) => { waz[o.id] = v; }, 'Jak ważny jest dla Ciebie teraz ten obszar?'));
    tresc.replaceChildren(kropki, strona);
    wstecz.disabled = krok === 0;
    dalej.textContent = krok === OBSZARY_KOLA.length - 1 ? 'Pokaż moje koło' : 'Dalej';
    tresc.closest('dialog')?.scrollTo?.(0, 0);
    tresc.closest('.dialog__tresc')?.scrollIntoView?.({ block: 'start' });
  };

  wstecz.addEventListener('click', () => { if (krok > 0) { krok--; rysuj(-1); } });
  dalej.addEventListener('click', async () => {
    const o = OBSZARY_KOLA[krok];
    if (odp[o.id].some((x) => x == null)) { blad.textContent = 'Zaznacz odpowiedź przy każdym stwierdzeniu (ważność jest opcjonalna).'; blad.hidden = false; return; }
    if (krok < OBSZARY_KOLA.length - 1) { krok++; rysuj(1); return; }
    dalej.disabled = true;
    const wyniki = Object.fromEntries(OBSZARY_KOLA.map((x) => [x.id, /** @type {number} */ (wynikObszaru(odp[x.id], PYTANIA[/** @type {keyof typeof PYTANIA} */ (x.id)].map(([, r]) => /** @type {boolean} */ (r))))]));
    const waznosc = Object.fromEntries(Object.entries(waz).filter(([, v]) => v != null));
    await zapisz({ tryb: 'quiz', wyniki, waznosc, odpowiedzi: odp });
  });

  okno('Koło życia: quiz', [
    h('p', { class: 'drobny', text: 'Odpowiadaj o tym, jak jest teraz (ostatnie tygodnie), nie jak powinno być. Nie ma dobrych ani złych odpowiedzi.' }),
    tresc, blad, h('div', { class: 'quiz__nawigacja' }, wstecz, dalej),
  ], null, { klasa: 'dialog--szeroki dialog--quiz' });
  rysuj(1);
}

/** Szybka ocena: 8 suwaków 1–10. */
async function szybkaOcena() {
  const kola = (await db.wszystkie('reviews')).filter((r) => r.kind === 'wheel' && r.answers?.wyniki).sort((a, b) => String(b.period_start).localeCompare(String(a.period_start)));
  const ostatnie = kola[0]?.answers?.wyniki ?? {};
  /** @type {Record<string, number>} */ const wyniki = Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, Math.round(ostatnie[o.id] ?? 5)]));
  const podglad = h('div', { class: 'kolo-podglad' });
  const odswiez = () => podglad.replaceChildren(rysujKolo(wyniki, null, { animuj: false }));
  const suwaki = OBSZARY_KOLA.map((o) => {
    const wyj = h('output', { text: String(wyniki[o.id]) });
    const suwak = /** @type {HTMLInputElement} */ (h('input', { id: `kolo-s-${o.id}`, type: 'range', min: 1, max: 10, step: 1, value: String(wyniki[o.id]) }));
    suwak.style.accentColor = o.kolor;
    suwak.addEventListener('input', () => { wyniki[o.id] = Number(suwak.value); wyj.textContent = suwak.value; odswiez(); });
    return h('div', { class: 'pole kolo-suwak' }, h('label', { for: `kolo-s-${o.id}` }, o.nazwa, ' ', wyj), suwak);
  });
  okno('Koło życia: szybka ocena', [
    h('p', { class: 'drobny', text: '1 = bardzo źle, 10 = nie mogłoby być lepiej. Quiz daje dokładniejszy wynik.' }),
    h('div', { class: 'kolo-szybko' }, podglad, h('div', {}, ...suwaki)),
  ], async () => { await zapisz({ tryb: 'szybko', wyniki: { ...wyniki } }); }, { klasa: 'dialog--szeroki', przycisk: 'Zapisz koło' });
  odswiez();
}
