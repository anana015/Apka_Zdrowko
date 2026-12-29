// @ts-check
/**
 * Ekran Rok: 3 najważniejsze cele, oś czasu z kwartałami i projektami, pozostałe cele według obszarów,
 * okna edycji celu (z kamieniami milowymi) i projektu.
 */
import * as db from './db.js';
import { dostepny, otworzTwojRok } from './twoj-rok.js';
import { ymd } from './obliczenia.js';
import { $, h, s, toast, toastCofnij, bezPowtorzen, dwaDotkniecia, otworzDialog, pokazBlad } from './utils.js';
import { OBSZARY, postepCelu, obliczXP, MIARY, wartoscMiary } from './postepy.js';
import { otworzPrzeglad } from './tydzien.js';
import { pasekPoziomu } from './poziom.js';
import { pasek } from './nawyki.js';
import { konfetti } from './animacje.js';
import { renderPiksele } from './piksele.js';

export const tytul = 'Rok';

const MIESIACE = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const nazwaObszaru = (/** @type {string} */ id) => OBSZARY.find((o) => o.id === id)?.nazwa ?? 'Inne';
/** W grudniu planujemy już następny rok. */
const domyslnyRok = () => { const d = new Date(); return d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(); };
let rok = domyslnyRok();

/** @param {string} d */
const krotko = (d) => { const [, m, dz] = d.split('-').map(Number); return `${dz} ${MIESIACE[m - 1]}`; };

export function init() {
  $('#rok-poprzedni').addEventListener('click', () => { rok--; render(); });
  $('#rok-nastepny').addEventListener('click', () => { rok++; render(); });
  $('#rok-dodaj-cel').addEventListener('click', () => otworzCel(null));
  $('#rok-dodaj-projekt').addEventListener('click', () => otworzProjekt(null));
}

export async function render() {
  const dane = await db.wczytajPostepy();
  const dzis = ymd();
  $('#rok-tytul').replaceChildren('Twój ', h('em', { text: 'rok' }), ` ${rok}`);
  pasekPoziomu($('#rok-poziom'), obliczXP(dane));
  // W grudniu ekran pokazuje już kolejny rok (planowanie), a podsumowanie dotyczy roku, który się kończy.
  const doPodsumowania = dostepny(rok) ? rok : dostepny(rok - 1) ? rok - 1 : null;
  $('#rok-podsumowanie').replaceChildren(doPodsumowania ? przyciskTwojRok(doPodsumowania) : '');
  const cele = dane.cele.filter((c) => c.year === rok && c.status !== 'dropped');
  const glowne = cele.filter((c) => c.top).slice(0, 3);
  const pozostale = cele.filter((c) => !glowne.includes(c));
  const karta = (/** @type {any} */ c) => kartaCelu(c, dane, dzis);

  $('#rok-glowne').replaceChildren(...glowne.map(karta),
    ...Array.from({ length: 3 - glowne.length }, (_, i) => h('button', {
      type: 'button', class: 'karta-celu karta-celu--pusta', text: i === 0 && !glowne.length ? '+ Dodaj najważniejszy cel roku' : '+ Dodaj główny cel',
      on: { click: () => otworzCel(null, { top: true }) },
    })));
  renderOs(dane, cele);
  renderKwartaly(dane, dzis);
  renderPiksele($('#rok-piksele'), dane, rok);
  const wgObszaru = OBSZARY.map((o) => [o, pozostale.filter((c) => c.area === o.id)]).filter(([, l]) => /** @type {any[]} */ (l).length);
  $('#rok-pozostale').replaceChildren(...(wgObszaru.length
    ? wgObszaru.map(([o, l]) => h('div', { class: 'grupa-celow' }, h('h3', { text: /** @type {any} */ (o).nazwa }), h('div', { class: 'siatka-celow' }, /** @type {any[]} */ (l).map(karta))))
    : [h('p', { class: 'pusty pusty--maly', text: 'Tu trafią pozostałe cele, pogrupowane według obszarów życia.' })]));
  const porzucone = dane.cele.filter((c) => c.year === rok && c.status === 'dropped');
  $('#rok-porzucone').replaceChildren(porzucone.length ? h('details', { class: 'rozwijane' }, h('summary', { text: `Odpuszczone (${porzucone.length})` }),
    h('ul', { class: 'punkty' }, porzucone.map((c) => h('li', {}, h('button', { type: 'button', class: 'link', text: c.title, on: { click: () => otworzCel(c) } }))))) : '');
}

/** Kamień milowy zaliczony przed chwilą (animacja ścieżki i flagi po przerysowaniu). */
let swiezyKamien = '';

/**
 * Ścieżka do celu: kamienie jako punkty, przebyta część narysowana, flaga na ostatnim zaliczonym, gwiazda na końcu.
 * Świeżo zaliczony kamień: ostatni odcinek rysuje się na oczach, flaga wbija się w punkt.
 * @param {any[]} kamienie posortowane
 */
function sciezka(kamienie) {
  const n = kamienie.length, W = 220, Y = 26;
  const x = (/** @type {number} */ i) => 14 + (i * (W - 40)) / Math.max(1, n);
  const ostatni = kamienie.map((k) => Boolean(k.done_at)).lastIndexOf(true);
  const swiezy = kamienie.findIndex((k) => k.id === swiezyKamien && k.done_at);
  if (swiezy >= 0) swiezyKamien = '';
  const fala = (/** @type {number} */ a, /** @type {number} */ b) => `M${x(a)} ${Y} C ${x(a) + 12} ${Y - 10} ${x(b) - 12} ${Y + 10} ${x(b)} ${Y}`;
  const el = s('svg', { class: 'sciezka', viewBox: `0 0 ${W} 44`, 'aria-hidden': 'true' },
    s('path', { class: 'sciezka__cala', d: Array.from({ length: n }, (_, i) => fala(i, i + 1)).join(' ') }),
    ...kamienie.map((k, i) => (i <= ostatni && i > 0 ? s('path', { class: `sciezka__przebyta${i === swiezy ? ' sciezka__przebyta--nowa' : ''}`, d: fala(i - 1, i) }) : null)).filter((e) => e != null),
    ...kamienie.map((k, i) => s('circle', { class: `sciezka__punkt${k.done_at ? ' sciezka__punkt--zaliczony' : ''}${i === swiezy ? ' sciezka__punkt--nowy' : ''}`, cx: x(i), cy: Y, r: 5 })),
    s('text', { class: 'sciezka__meta', x: x(n), y: Y + 6, 'text-anchor': 'middle', text: '★' }),
    ostatni >= 0 ? s('g', { class: `sciezka__flaga${swiezy === ostatni ? ' sciezka__flaga--nowa' : ''}`, transform: `translate(${x(ostatni)} ${Y - 4})` },
      s('line', { x1: 0, y1: 0, x2: 0, y2: -20 }), s('path', { d: 'M0 -20 L13 -15 L0 -10 Z' })) : null);
  return el;
}

/** @param {any} c @param {Awaited<ReturnType<typeof db.wczytajPostepy>>} dane @param {string} dzis */
function kartaCelu(c, dane, dzis) {
  const p = postepCelu(c, dane.kamienie, dane.nawyki, dane.logi, dzis, { wpisy: dane.wpisy, epizody: dane.epizody, ksiazki: dane.ksiazki });
  const miara = c.progress_mode === 'health' && c.metric in MIARY ? /** @type {any} */ (MIARY)[c.metric] : null;
  const wartosc = miara ? wartoscMiary(c.metric, dane.wpisy, dane.epizody, dzis) : null;
  const kamienie = dane.kamienie.filter((k) => k.goal_id === c.id).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const nawyki = dane.nawyki.filter((n) => n.goal_id === c.id && n.active !== false);
  const przelacz = (/** @type {any} */ k) => bezPowtorzen(async () => {
    if (!k.done_at) swiezyKamien = k.id;
    await db.zapisz('milestones', { ...k, done_at: k.done_at ? null : new Date().toISOString() });
    if (!k.done_at) { toast('Kamień milowy zaliczony: +50 XP'); setTimeout(() => konfetti(14), 700); }
  });
  return h('article', { class: `karta-celu obszar--${c.area}${c.status === 'done' ? ' karta-celu--osiagniety' : ''}` },
    h('div', { class: 'karta-celu__gora' },
      h('span', { class: 'karta-celu__obszar', text: nazwaObszaru(c.area) }),
      c.status === 'done' ? h('span', { class: 'karta-celu__znacznik', text: 'Osiągnięty' }) : c.deadline ? h('span', { class: 'drobny', text: `do ${krotko(c.deadline)}` }) : null),
    h('h3', { class: 'karta-celu__tytul', text: c.title }),
    c.progress_mode === 'books' ? h('p', { class: 'drobny', text: `Przeczytane: ${dane.ksiazki.filter((k) => k.status === 'done' && String(k.finished_on ?? '').startsWith(String(c.year))).length} z ${c.metric_target ?? '?'} książek` }) : null,
    miara ? h('p', { class: 'drobny', text: `${miara.nazwa}: ${wartosc == null ? 'za mało wpisów (min. 7 w 30 dniach)' : `${String(wartosc).replace('.', ',')} ${miara.jednostka}`} · cel ${miara.wiecej ? '≥' : '≤'} ${String(c.metric_target).replace('.', ',')} ${miara.jednostka}` }) : null,
    p == null ? (miara ? null : h('p', { class: 'drobny', text: c.progress_mode === 'habits' ? 'Przypnij nawyki, aby liczyć postęp.' : 'Dodaj kamienie milowe, aby widzieć postęp.' }))
      : h('div', { class: 'karta-celu__postep' }, pasek(p, 'pasek-celu', `cel:${c.id}`), h('span', { class: 'drobny', text: `${Math.round(p * 100)}%` })),
    kamienie.length ? sciezka(kamienie) : null,
    kamienie.length ? h('ul', { class: 'kamienie' }, kamienie.map((k) => h('li', {},
      h('label', { class: 'kamien' }, h('input', { type: 'checkbox', checked: Boolean(k.done_at), on: { change: przelacz(k) } }),
        h('span', { text: k.title }), k.due_date ? h('span', { class: 'drobny', text: krotko(k.due_date) }) : null)))) : null,
    nawyki.length ? h('p', { class: 'drobny', text: `Nawyki: ${nawyki.map((n) => `${n.icon ?? ''} ${n.name}`.trim()).join(', ')}` }) : null,
    h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Edytuj', 'aria-label': `Edytuj cel: ${c.title}`, on: { click: () => otworzCel(c) } }));
}

/** Przeglądy kwartalne Q1–Q4. @param {Awaited<ReturnType<typeof db.wczytajPostepy>>} dane @param {string} dzis */
function renderKwartaly(dane, dzis) {
  const kw = [0, 1, 2, 3].map((i) => {
    const poczatek = `${rok}-${String(i * 3 + 1).padStart(2, '0')}-01`;
    const koniec = ymd(new Date(rok, i * 3 + 3, 0));
    const p = dane.przeglady.filter((x) => x.kind === 'quarter' && x.period_start === poczatek)[0];
    const teraz = dzis >= poczatek && dzis <= koniec;
    const zrobioneZad = dane.zadania.filter((z) => z.done_at && z.due_date && z.due_date >= poczatek && z.due_date <= koniec).length;
    const kamienie = dane.kamienie.filter((k) => k.done_at && ymd(new Date(k.done_at)) >= poczatek && ymd(new Date(k.done_at)) <= koniec).length;
    return h('div', { class: `kwartal${teraz ? ' kwartal--teraz' : ''}` },
      h('span', { class: 'kwartal__nazwa', text: `Q${i + 1}` }),
      h('span', { class: 'drobny', text: `${kamienie} kam. milowych · ${zrobioneZad} zadań` }),
      dzis >= poczatek ? h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: p ? 'Twój przegląd' : 'Zrób przegląd', on: { click: () => otworzPrzeglad('quarter', poczatek, p) } })
        : h('span', { class: 'drobny', text: 'jeszcze przed Tobą' }));
  });
  $('#rok-kwartaly').replaceChildren(...kw);
}

/** Oś czasu: 12 miesięcy w 4 kwartałach, projekty jako paski, terminy celów jako znaczniki. @param {any} dane @param {any[]} cele */
function renderOs(dane, cele) {
  const start = Date.UTC(rok, 0, 1), dl = Date.UTC(rok + 1, 0, 1) - start;
  const x = (/** @type {string} */ d) => { const [r, m, dz] = d.split('-').map(Number); return Math.min(1, Math.max(0, (Date.UTC(r, m - 1, dz) - start) / dl)); };
  const projekty = dane.projekty.filter((p) => p.end_date >= `${rok}-01-01` && p.start_date <= `${rok}-12-31`).sort((a, b) => (a.start_date < b.start_date ? -1 : 1));
  const os = $('#rok-os');
  const kolumny = h('div', { class: 'os__siatka', 'aria-hidden': 'true' },
    [1, 2, 3, 4].map((q) => h('div', { class: 'os__kwartal' }, h('span', { class: 'os__q', text: `Q${q}` }),
      h('div', { class: 'os__miesiace' }, MIESIACE.slice((q - 1) * 3, q * 3).map((m) => h('span', { text: m }))))));
  const teraz = ymd();
  const linia = teraz.startsWith(String(rok)) ? h('span', { class: 'os__dzis', 'aria-hidden': 'true' }) : null;
  if (linia) linia.style.left = `${x(teraz) * 100}%`;
  const wiersze = projekty.map((p) => {
    const cel = dane.cele.find((c) => c.id === p.goal_id);
    const btn = h('button', {
      type: 'button', class: `os__pasek obszar--${cel?.area ?? 'inne'}`,
      'aria-label': `${p.title}, ${krotko(p.start_date)} – ${krotko(p.end_date)}${cel ? `, cel: ${cel.title}` : ''}. Edytuj.`,
      on: { click: () => otworzProjekt(p) },
    }, h('span', { text: p.title }));
    const od = x(p.start_date), do_ = x(p.end_date);
    btn.style.left = `${od * 100}%`;
    btn.style.width = `max(2.5rem, ${(do_ - od) * 100}%)`;
    return h('div', { class: 'os__wiersz' }, btn);
  });
  const terminy = cele.filter((c) => c.deadline?.startsWith(String(rok))).map((c) => {
    const z = h('span', { class: `os__termin obszar--${c.area}`, title: `${c.title}: ${krotko(c.deadline)}`, 'aria-hidden': 'true' });
    z.style.left = `${x(c.deadline) * 100}%`;
    return z;
  });
  os.replaceChildren(...[h('div', { class: 'os__przewijanie', tabindex: 0, role: 'region', 'aria-label': 'Oś czasu roku: przewiń w bok, żeby zobaczyć wszystkie miesiące' }, h('div', { class: 'os' }, kolumny,
    h('div', { class: 'os__tresc' }, linia, ...wiersze, terminy.length ? h('div', { class: 'os__wiersz os__wiersz--terminy' }, terminy) : null,
      !projekty.length ? h('p', { class: 'os__pusto', text: 'Dodaj projekt, np. „Przygotowanie do półmaratonu”, kwiecień–wrzesień.' }) : null))),
  projekty.length ? h('ul', { class: 'sr-only' }, projekty.map((p) => h('li', { text: `${p.title}: ${krotko(p.start_date)} – ${krotko(p.end_date)}` }))) : null].filter((x) => x != null));
}

// ---------- Okna edycji ----------
/** @type {HTMLDialogElement|null} */ let dialog = null;
const pole = (/** @type {string} */ id, /** @type {string} */ etykieta, /** @type {HTMLElement} */ wejscie) =>
  h('div', { class: 'pole' }, h('label', { for: id, text: etykieta }), wejscie);
const wejscie = (/** @type {Record<string, any>} */ a) => /** @type {HTMLInputElement} */ (h('input', a));
/** @param {string} tytul @param {HTMLElement[]} tresc @param {() => Promise<void>} zapisz @param {HTMLElement|null} usunBtn */
function pokazDialog(tytul, tresc, zapisz, usunBtn) {
  dialog?.remove();
  const z = bezPowtorzen(zapisz);
  dialog = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog', 'aria-labelledby': 'rok-dialog-tytul' },
    h('form', { class: 'dialog__tresc', novalidate: true, on: { submit: (/** @type {Event} */ e) => { e.preventDefault(); z(); } } },
      h('div', { class: 'dialog__naglowek' }, h('h2', { id: 'rok-dialog-tytul', text: tytul }),
        h('button', { type: 'button', class: 'przycisk-ikona', 'data-zamknij': '', 'aria-label': 'Zamknij', text: '✕' })),
      ...tresc,
      h('div', { class: 'dialog__stopka' }, usunBtn,
        h('button', { type: 'button', class: 'btn btn-drugorzedny', 'data-zamknij': '', text: 'Anuluj' }),
        h('button', { type: 'submit', class: 'btn btn-glowny', text: 'Zapisz' })))));
  dialog.addEventListener('close', () => dialog?.remove());
  document.body.append(dialog);
  otworzDialog(dialog);
}

/** @param {any|null} c @param {Record<string, any>} [domyslne] */
export async function otworzCel(c, domyslne = {}) {
  const src = c ?? { year: rok, area: 'zdrowie', progress_mode: 'milestones', status: 'active', ...domyslne };
  const wszystkieKamienie = await db.wszystkie('milestones');
  /** @type {any[]} */ const kamienie = c ? wszystkieKamienie.filter((k) => k.goal_id === c.id).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0)).map((k) => ({ ...k })) : [];
  /** @type {Set<string>} */ const usuniete = new Set();
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const tytulP = wejscie({ id: 'cel-tytul', type: 'text', maxlength: 120, value: src.title ?? '', placeholder: 'np. Przebiec 10 km' });
  const obszar = /** @type {HTMLSelectElement} */ (h('select', { id: 'cel-obszar' }, OBSZARY.map((o) => h('option', { value: o.id, text: o.nazwa, selected: o.id === src.area }))));
  const glowny = wejscie({ type: 'checkbox', checked: Boolean(src.top) });
  const termin = wejscie({ id: 'cel-termin', type: 'date', value: src.deadline ?? '' });
  const opis = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'cel-opis', rows: 2, maxlength: 1000, placeholder: 'Dlaczego to dla mnie ważne?' }));
  opis.value = src.description ?? '';
  const tryb = /** @type {HTMLSelectElement} */ (h('select', { id: 'cel-tryb' },
    h('option', { value: 'milestones', text: 'Z kamieni milowych', selected: src.progress_mode === 'milestones' }),
    h('option', { value: 'habits', text: 'Z przypiętych nawyków (ostatnie 30 dni)', selected: src.progress_mode === 'habits' }),
    h('option', { value: 'health', text: 'Z danych o zdrowiu (ostatnie 30 dni)', selected: src.progress_mode === 'health' }),
    h('option', { value: 'books', text: 'Z przeczytanych książek (Półka)', selected: src.progress_mode === 'books' }),
    h('option', { value: 'manual', text: 'Ustawiam ręcznie', selected: src.progress_mode === 'manual' })));
  const ileKsiazek = wejscie({ id: 'cel-ksiazki', type: 'number', min: 1, max: 999, step: 1, inputmode: 'numeric', value: String(src.progress_mode === 'books' ? src.metric_target ?? 12 : 12) });
  const ksiazkiPole = h('div', { class: 'pole', hidden: src.progress_mode !== 'books' }, h('label', { for: 'cel-ksiazki', text: `Ile książek w ${src.year} roku` }), ileKsiazek);
  const miara = /** @type {HTMLSelectElement} */ (h('select', { id: 'cel-miara' }, Object.entries(MIARY).map(([k, m]) => h('option', { value: k, text: `${m.nazwa} (${m.wiecej ? 'więcej' : 'mniej'} = lepiej)`, selected: k === (src.metric ?? 'sen') }))));
  const docelowa = wejscie({ id: 'cel-docelowa', type: 'number', min: 0, max: 31, step: 0.5, inputmode: 'decimal', value: String(src.metric_target ?? MIARY.sen.domyslnie) });
  miara.addEventListener('change', () => { docelowa.value = String(/** @type {any} */ (MIARY)[miara.value].domyslnie); });
  const zdrowiePole = h('div', { class: 'pola-2', hidden: src.progress_mode !== 'health' }, pole('cel-miara', 'Miara', miara), pole('cel-docelowa', 'Wartość docelowa', docelowa));
  const reczny = wejscie({ id: 'cel-reczny', type: 'range', min: 0, max: 100, step: 5, value: String(src.progress_manual ?? 0) });
  const recznyOpis = h('output', { for: 'cel-reczny', text: `${src.progress_manual ?? 0}%` });
  reczny.addEventListener('input', () => { recznyOpis.textContent = `${reczny.value}%`; });
  const recznyPole = h('div', { class: 'pole', hidden: src.progress_mode !== 'manual' }, h('label', { for: 'cel-reczny' }, 'Postęp ', recznyOpis), reczny);
  tryb.addEventListener('change', () => { recznyPole.hidden = tryb.value !== 'manual'; zdrowiePole.hidden = tryb.value !== 'health'; ksiazkiPole.hidden = tryb.value !== 'books'; });
  const status = /** @type {HTMLSelectElement} */ (h('select', { id: 'cel-status' },
    h('option', { value: 'active', text: 'W toku', selected: src.status === 'active' }),
    h('option', { value: 'done', text: 'Osiągnięty', selected: src.status === 'done' }),
    h('option', { value: 'dropped', text: 'Odpuszczony', selected: src.status === 'dropped' })));

  const listaK = h('ul', { class: 'kamienie kamienie--edycja' });
  const rysujK = () => listaK.replaceChildren(...kamienie.map((k, i) => {
    const t = wejscie({ type: 'text', maxlength: 120, value: k.title, 'aria-label': `Kamień milowy ${i + 1}` });
    t.addEventListener('input', () => { k.title = t.value; });
    const d = wejscie({ type: 'date', value: k.due_date ?? '', 'aria-label': `Termin kamienia ${i + 1}` });
    d.addEventListener('change', () => { k.due_date = d.value || null; });
    const ok = wejscie({ type: 'checkbox', checked: Boolean(k.done_at), 'aria-label': `Zaliczony: kamień ${i + 1}` });
    ok.addEventListener('change', () => { k.done_at = ok.checked ? new Date().toISOString() : null; });
    return h('li', {}, ok, t, d, h('button', {
      type: 'button', class: 'przycisk-ikona', 'aria-label': `Usuń kamień ${i + 1}`, text: '✕',
      on: { click: () => { if (k.id) usuniete.add(k.id); kamienie.splice(i, 1); rysujK(); } },
    }));
  }));
  rysujK();
  const dodajK = h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: '+ Kamień milowy', on: { click: () => { kamienie.push({ title: '', due_date: null, done_at: null }); rysujK(); /** @type {HTMLInputElement|null} */ (listaK.querySelector('li:last-child input[type=text]'))?.focus(); } } });

  const usunBtn = c ? /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly', text: 'Usuń cel' })) : null;
  if (c && usunBtn) dwaDotkniecia(usunBtn, async () => { const przywroc = await db.usunZCofnieciem([['goals', c.id]]); dialog?.close(); toastCofnij('Cel usunięty. Nawyki i projekty zostały, bez przypięcia.', przywroc); }, 'Usunąć cel i kamienie?');

  pokazDialog(c ? 'Edytuj cel' : 'Nowy cel', [
    pole('cel-tytul', 'Cel', tytulP),
    h('div', { class: 'pola-2' }, pole('cel-obszar', 'Obszar', obszar), pole('cel-termin', 'Termin (opcjonalnie)', termin)),
    h('label', { class: 'opcja opcja--mala' }, glowny, h('span', { text: 'Jeden z 3 najważniejszych celów roku' })),
    pole('cel-opis', 'Po co (opcjonalnie)', opis),
    h('fieldset', { class: 'pole' }, h('legend', { text: 'Kamienie milowe' }), listaK, dodajK),
    h('div', { class: 'pola-2' }, pole('cel-tryb', 'Jak liczyć postęp', tryb), pole('cel-status', 'Stan', status)),
    recznyPole, zdrowiePole, ksiazkiPole, blad,
  ], async () => {
    const t = tytulP.value.trim();
    if (!t) { pokazBlad(blad, 'Wpisz, jaki to cel.'); tytulP.focus(); return; }
    if (glowny.checked && !src.top) {
      const ile = (await db.wszystkie('goals')).filter((g) => g.year === src.year && g.top && g.status !== 'dropped' && g.id !== c?.id).length;
      if (ile >= 3) { pokazBlad(blad, 'Masz już 3 najważniejsze cele. Odznacz któryś albo dodaj ten jako zwykły.'); return; }
    }
    const cel = Number(docelowa.value);
    if (tryb.value === 'health' && !(docelowa.value !== '' && cel >= 0 && cel <= 31)) { pokazBlad(blad, 'Podaj wartość docelową od 0 do 31.'); docelowa.focus(); return; }
    const ileK = Math.round(Number(ileKsiazek.value));
    if (tryb.value === 'books' && !(ileK >= 1 && ileK <= 999)) { pokazBlad(blad, 'Podaj liczbę książek od 1 do 999.'); ileKsiazek.focus(); return; }
    const nowyStatus = status.value;
    const zapisany = await db.zapisz('goals', {
      ...(c ?? {}), year: src.year, title: t, area: obszar.value, top: glowny.checked, deadline: termin.value || null,
      description: opis.value.trim() || null, progress_mode: tryb.value, progress_manual: tryb.value === 'manual' ? Number(reczny.value) : (c?.progress_manual ?? null),
      metric: tryb.value === 'health' ? miara.value : null, metric_target: tryb.value === 'health' ? cel : tryb.value === 'books' ? ileK : null,
      status: nowyStatus, done_at: nowyStatus === 'done' ? (c?.done_at ?? new Date().toISOString()) : null,
    });
    for (const id of usuniete) await db.usun('milestones', id);
    let sort = 0;
    for (const k of kamienie) {
      if (!k.title.trim()) { if (k.id) await db.usun('milestones', k.id); continue; }
      await db.zapisz('milestones', { ...k, title: k.title.trim(), goal_id: zapisany.id, sort: sort++ });
    }
    dialog?.close();
    if (nowyStatus === 'done' && c?.status !== 'done') konfetti(60);
    toast(nowyStatus === 'done' && c?.status !== 'done' ? `Cel osiągnięty: +${glowny.checked ? 300 : 200} XP. Gratulacje!` : 'Cel zapisany');
  }, usunBtn);
}

/** @param {any|null} p */
async function otworzProjekt(p) {
  const cele = (await db.wszystkie('goals')).filter((c) => c.year === rok && c.status !== 'dropped');
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const tytulP = wejscie({ id: 'pr-tytul', type: 'text', maxlength: 120, value: p?.title ?? '' });
  const od = wejscie({ id: 'pr-od', type: 'date', value: p?.start_date ?? `${rok}-01-01` });
  const do_ = wejscie({ id: 'pr-do', type: 'date', value: p?.end_date ?? `${rok}-03-31` });
  const cel = /** @type {HTMLSelectElement} */ (h('select', { id: 'pr-cel' }, h('option', { value: '', text: '— bez celu —' }),
    cele.map((c) => h('option', { value: c.id, text: c.title, selected: c.id === p?.goal_id }))));
  const usunBtn = p ? /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly', text: 'Usuń projekt' })) : null;
  if (p && usunBtn) dwaDotkniecia(usunBtn, async () => { const przywroc = await db.usunZCofnieciem([['projects', p.id]]); dialog?.close(); toastCofnij('Projekt usunięty', przywroc); });
  pokazDialog(p ? 'Edytuj projekt' : 'Nowy projekt', [
    pole('pr-tytul', 'Nazwa', tytulP),
    h('div', { class: 'pola-2' }, pole('pr-od', 'Od', od), pole('pr-do', 'Do', do_)),
    pole('pr-cel', 'Cel (kolor paska)', cel), blad,
  ], async () => {
    const t = tytulP.value.trim();
    if (!t) { pokazBlad(blad, 'Podaj nazwę projektu.'); tytulP.focus(); return; }
    if (!od.value || !do_.value || do_.value < od.value) { pokazBlad(blad, 'Data końca musi być taka sama jak początek albo późniejsza.'); return; }
    await db.zapisz('projects', { ...(p ?? {}), title: t, start_date: od.value, end_date: do_.value, goal_id: cel.value || null });
    dialog?.close();
    toast('Projekt zapisany');
  }, usunBtn);
}

/** Przycisk „Twój rok” (0.22.0): od 1 grudnia dla bieżącego roku, zawsze dla poprzednich lat. @param {number} r */
export function przyciskTwojRok(r) {
  return h('button', { type: 'button', class: 'twoj-rok-wejscie', on: { click: () => otworzTwojRok(r) } },
    h('span', { class: 'twoj-rok-wejscie__ikona', 'aria-hidden': 'true', text: '✨' }),
    h('span', {}, h('strong', { text: `Twój rok ${r}` }), h('span', { class: 'drobny', text: 'Podsumowanie w kartach: książki, nawyki, cele, koło życia i więcej' })),
    h('span', { 'aria-hidden': 'true', text: '›' }));
}
