// @ts-check
/**
 * Ekran Tydzień: szybki wpis („dentysta wt 16:00”), 7 dni z zadaniami, nastrojem i nawykami,
 * zadania bez daty, podsumowanie tygodnia i przegląd (3 pytania). Także zadania na ekranie Dziś
 * oraz okno przeglądu używane na ekranie Rok (kwartał).
 */
import * as db from './db.js';
import { ymd, snuZWpisu, czyBolGlowy, dzienEpizodu } from './obliczenia.js';
import { $, h, toast, toastCofnij, bezPowtorzen, dwaDotkniecia, otworzDialog, pokazBlad } from './utils.js';
import { parsujWpis, poniedzialek, dniTygodnia, przesunDzien, posortujZadania, opisCzasu } from './zadania.js';
import { obliczXP, wartosciNawyku, zaplanowany } from './postepy.js';
import { przyciskTwojTydzien } from './twoj-tydzien.js';
import { dymekXP, rozblysk, konfetti } from './animacje.js';

export const tytul = 'Tydzień';

const DNI = ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'niedz'];
const DNI_PELNE = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
const MIES = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
/** @param {string} d */
const krotko = (d) => { const [, m, dz] = d.split('-').map(Number); return `${dz} ${MIES[m - 1]}`; };
/** @param {number|null} x */
const pl = (x) => (x == null ? '–' : String(Math.round(x * 10) / 10).replace('.', ','));

let pon = poniedzialek(ymd());
/** Zadanie odhaczone przed chwilą (animacja skreślenia po przerysowaniu). */
let swiezoZrobione = '';
/** Dzień pokazany na ekranie Dziś (domyślna data szybkiego wpisu). */
let dataDzis = ymd();

// ---------- Zadania: wspólne dla Tygodnia i Dziś ----------
/** Przełącza „zrobione” z animacją. @param {any} z @param {Event} e */
async function przelacz(z, e) {
  const miejsce = /** @type {HTMLElement} */ (e.currentTarget).getBoundingClientRect();
  const teraz = !z.done_at;
  await db.zapisz('tasks', { ...z, done_at: teraz ? new Date().toISOString() : null });
  if (teraz) { swiezoZrobione = z.id; rozblysk(miejsce); dymekXP(miejsce, 5); }
}

/** Wiersz zadania. @param {any} z @param {any[]} cele @param {{ zData?: boolean }} [o] */
function wierszZadania(z, cele, { zData = false } = {}) {
  const cel = cele.find((c) => c.id === z.goal_id);
  const czas = opisCzasu(z);
  const swieze = swiezoZrobione === z.id;
  if (swieze) swiezoZrobione = '';
  return h('li', { class: `zadanie${z.done_at ? ' zadanie--zrobione' : ''}${swieze ? ' zadanie--zrobione-teraz' : ''}` },
    h('input', {
      type: 'checkbox', checked: Boolean(z.done_at), 'aria-label': `Zrobione: ${z.title}`,
      on: { change: bezPowtorzen((/** @type {Event} */ e) => przelacz(z, e), 300) },
    }),
    h('button', { type: 'button', class: 'zadanie__tresc', 'aria-label': `Edytuj: ${z.title}`, on: { click: () => otworzZadanie(z) } },
      czas ? h('span', { class: 'zadanie__czas', text: czas }) : null,
      h('span', { class: 'zadanie__tytul', text: z.title }),
      zData && z.due_date ? h('span', { class: 'drobny', text: krotko(z.due_date) }) : null,
      cel ? h('span', { class: `zadanie__cel obszar--${cel.area}`, text: cel.title }) : null));
}

/** Pole szybkiego wpisu z podglądem rozpoznanych elementów. @param {string} id @param {() => string|null} domyslnaData */
function szybkiWpis(id, domyslnaData) {
  const pole = /** @type {HTMLInputElement} */ (h('input', {
    id, type: 'text', maxlength: 160, autocomplete: 'off', enterkeyhint: 'done',
    placeholder: 'Wpisz, co i kiedy, np. dentysta wt 16:00',
  }));
  const podglad = h('p', { class: 'szybki__podglad', 'aria-live': 'polite' });
  const pokaz = () => {
    const w = parsujWpis(pole.value);
    if (!pole.value.trim()) { podglad.replaceChildren(); return; }
    const data = w.due_date ?? domyslnaData();
    podglad.replaceChildren(...[w.title || '(bez nazwy)', data ? `${DNI[(new Date(`${data}T12:00`).getDay() + 6) % 7]} ${krotko(data)}` : 'bez daty',
      opisCzasu(w)].filter(Boolean).map((t) => h('span', { class: 'chip-info', text: /** @type {string} */ (t) })));
  };
  pole.addEventListener('input', pokaz);
  const dodaj = bezPowtorzen(async () => {
    const w = parsujWpis(pole.value);
    if (!w.title) { pole.focus(); return; }
    await db.zapisz('tasks', { ...w, due_date: w.due_date ?? domyslnaData() });
    pole.value = '';
    pokaz();
    pole.focus();
  }, 250);
  return h('form', { class: 'szybki', on: { submit: (/** @type {Event} */ e) => { e.preventDefault(); dodaj(); } } },
    h('label', { for: id, class: 'sr-only', text: 'Nowe zadanie' }),
    h('div', { class: 'szybki__wiersz' }, pole, h('button', { type: 'submit', class: 'btn btn-glowny', text: 'Dodaj' })),
    podglad);
}

/**
 * Zadania na ekranie Dziś.
 * @param {HTMLElement} kontener @param {string} data
 */
export async function renderZadaniaDnia(kontener, data) {
  const [zadania, cele] = await Promise.all([db.wszystkie('tasks'), db.wszystkie('goals')]);
  const dnia = posortujZadania(zadania.filter((z) => z.due_date === data));
  const zalegle = data === ymd() ? zadania.filter((z) => !z.done_at && z.due_date && z.due_date < data) : [];
  $('#dzis-zadania-postep').textContent = dnia.length ? `${dnia.filter((z) => z.done_at).length} z ${dnia.length}` : '';
  dataDzis = data;
  const pole = kontener.querySelector('form.szybki') ?? szybkiWpis('dzis-szybki', () => dataDzis);
  kontener.replaceChildren(...[
    dnia.length ? h('ul', { class: 'lista-zadan' }, dnia.map((z) => wierszZadania(z, cele))) : h('p', { class: 'drobny', text: 'Nic na dziś. Dopisz coś poniżej albo zaplanuj w zakładce Tydzień.' }),
    zalegle.length ? h('details', { class: 'rozwijane' }, h('summary', { text: `Zaległe (${zalegle.length})` }),
      h('ul', { class: 'lista-zadan' }, posortujZadania(zalegle).map((z) => wierszZadania(z, cele, { zData: true })))) : null,
    pole,
  ].filter((x) => x != null));
}

// ---------- Ekran Tydzień ----------
export function init() {
  $('#tydz-poprzedni').addEventListener('click', () => { pon = przesunDzien(pon, -7); render(); });
  $('#tydz-nastepny').addEventListener('click', () => { pon = przesunDzien(pon, 7); render(); });
  $('#tydz-dzis').addEventListener('click', () => { pon = poniedzialek(ymd()); render(); });
  $('#tydz-szybki').replaceChildren(szybkiWpis('tydz-szybki-pole', () => (pon === poniedzialek(ymd()) ? ymd() : pon)));
}

export async function render() {
  const dane = await db.wczytajPostepy();
  const dzis = ymd();
  const dni = dniTygodnia(pon);
  $('#tydz-zakres').textContent = `${krotko(dni[0])} – ${krotko(dni[6])} ${dni[6].slice(0, 4)}`;
  /** @type {HTMLButtonElement} */ ($('#tydz-dzis')).hidden = pon === poniedzialek(dzis);
  const aktywne = dane.nawyki.filter((n) => n.active !== false && n.special !== 'water');

  $('#tydz-dni').replaceChildren(...dni.map((d, i) => {
    const zad = posortujZadania(dane.zadania.filter((z) => z.due_date === d));
    const wpis = dane.wpisy.find((w) => w.entry_date === d);
    const plan = aktywne.filter((n) => zaplanowany(n, d) && n.frequency?.type !== 'weekly');
    const zrob = plan.filter((n) => (wartosciNawyku(dane.logi, n.id).get(d) ?? 0) >= Number(n.target ?? 1)).length;
    const bol = dane.epizody.some((e) => czyBolGlowy(e) && dzienEpizodu(e) === d);
    return h('section', { class: `dzien${d === dzis ? ' dzien--dzis' : ''}${d < dzis ? ' dzien--miniony' : ''}`, 'aria-label': `${DNI_PELNE[i]}, ${krotko(d)}` },
      h('header', { class: 'dzien__naglowek' },
        h('a', { class: 'dzien__data', href: `#dzis?data=${d}` }, h('span', { class: 'dzien__nazwa', text: DNI[i] }), h('span', { class: 'dzien__numer', text: String(Number(d.slice(8))) })),
        h('div', { class: 'dzien__znaczniki' },
          wpis?.mood ? h('span', { class: `kropka-nastroju n${wpis.mood}`, title: `Nastrój ${wpis.mood}/5`, 'aria-label': `Nastrój ${wpis.mood} z 5` }) : null,
          bol ? h('span', { class: 'dzien__bol', title: 'Ból głowy', 'aria-label': 'Był ból głowy', text: '⚡' }) : null,
          plan.length && d <= dzis ? h('span', { class: 'drobny', text: `nawyki ${zrob}/${plan.length}` }) : null),
        h('button', { type: 'button', class: 'przycisk-ikona przycisk-ikona--maly', 'aria-label': `Dodaj zadanie: ${DNI_PELNE[i]}`, text: '+', on: { click: () => otworzZadanie(null, d) } })),
      zad.length ? h('ul', { class: 'lista-zadan' }, zad.map((z) => wierszZadania(z, dane.cele))) : h('p', { class: 'dzien__pusto', text: '—' }));
  }));

  const bezDaty = posortujZadania(dane.zadania.filter((z) => !z.due_date));
  $('#tydz-bez-daty').replaceChildren(...(bezDaty.length
    ? [h('h2', { text: 'Kiedyś' }), h('ul', { class: 'lista-zadan' }, bezDaty.map((z) => wierszZadania(z, dane.cele)))] : []));

  renderPodsumowanie(dane, dni);
}

/** Podsumowanie tygodnia i przegląd. @param {Awaited<ReturnType<typeof db.wczytajPostepy>>} dane @param {string[]} dni */
function renderPodsumowanie(dane, dni) {
  const dzis = ymd();
  const minione = dni.filter((d) => d <= dzis);
  const wpisy = dane.wpisy.filter((w) => dni.includes(w.entry_date));
  const srednia = (/** @type {(number|null)[]} */ t) => { const x = t.filter((v) => v != null).map(Number); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
  let plan = 0, zrob = 0;
  for (const n of dane.nawyki.filter((x) => x.active !== false)) {
    const w = wartosciNawyku(dane.logi, n.id);
    for (const d of minione) {
      if (!zaplanowany(n, d) || n.frequency?.type === 'weekly') continue;
      plan++;
      if ((w.get(d) ?? 0) >= Number(n.target ?? 1)) zrob++;
    }
  }
  const zad = dane.zadania.filter((z) => z.due_date && dni.includes(z.due_date));
  const bol = new Set(dane.epizody.filter(czyBolGlowy).map(dzienEpizodu).filter((d) => dni.includes(d))).size;
  const xp = dni.reduce((s, d) => s + obliczXP(dane, d).wDniu, 0);
  const kafel = (/** @type {string} */ etykieta, /** @type {string} */ wartosc) => h('div', { class: 'kafel' }, h('span', { class: 'kafel__wartosc', text: wartosc }), h('span', { class: 'kafel__etykieta', text: etykieta }));
  const przeglad = dane.przeglady.filter((p) => p.kind === 'week' && p.period_start === dni[0]).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))[0];
  const odpowiedzi = przeglad?.answers ?? {};
  $('#tydz-podsumowanie').replaceChildren(
    przyciskTwojTydzien(dni[0]),
    h('div', { class: 'kafle' },
      kafel('nawyki', plan ? `${Math.round((zrob / plan) * 100)}%` : '–'),
      kafel('zadania', zad.length ? `${zad.filter((z) => z.done_at).length}/${zad.length}` : '–'),
      kafel('średni sen', `${pl(srednia(wpisy.map(snuZWpisu)))} h`),
      kafel('nastrój', pl(srednia(wpisy.map((w) => w.mood ?? null)))),
      kafel('dni z bólem', String(bol)),
      kafel('XP', `+${xp}`)),
    przeglad && Object.values(odpowiedzi).some(Boolean)
      ? h('div', { class: 'przeglad' }, ...PYTANIA_TYG.map(([k, p]) => (odpowiedzi[k] ? h('p', {}, h('strong', { text: `${p} ` }), odpowiedzi[k]) : null)).filter((x) => x != null),
        h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Edytuj przegląd', on: { click: () => otworzPrzeglad('week', dni[0], przeglad) } }))
      : h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Zrób przegląd tygodnia (3 pytania)', on: { click: () => otworzPrzeglad('week', dni[0], przeglad) } }));
}

// ---------- Okna ----------
const PYTANIA_TYG = /** @type {[string, string][]} */ ([['wyszlo', 'Co wyszło?'], ['nie', 'Co nie wyszło?'], ['zmieniam', 'Co zmieniam w przyszłym tygodniu?']]);
const PYTANIA_KW = /** @type {[string, string][]} */ ([['wyszlo', 'Z czego jestem zadowolona w tym kwartale?'], ['nie', 'Co poszło inaczej, niż planowałam?'], ['zmieniam', 'Co zmieniam w następnym kwartale?']]);

/** @type {HTMLDialogElement|null} */ let dialog = null;
/** @param {string} tytul @param {(HTMLElement|null)[]} tresc @param {() => Promise<void>} zapisz @param {HTMLElement|null} [usunBtn] */
function pokazDialog(tytul, tresc, zapisz, usunBtn = null) {
  dialog?.remove();
  const z = bezPowtorzen(zapisz);
  dialog = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog', 'aria-labelledby': 'tydz-dialog-tytul' },
    h('form', { class: 'dialog__tresc', novalidate: true, on: { submit: (/** @type {Event} */ e) => { e.preventDefault(); z(); } } },
      h('div', { class: 'dialog__naglowek' }, h('h2', { id: 'tydz-dialog-tytul', text: tytul }),
        h('button', { type: 'button', class: 'przycisk-ikona', 'data-zamknij': '', 'aria-label': 'Zamknij', text: '✕' })),
      ...tresc.filter((x) => x != null),
      h('div', { class: 'dialog__stopka' }, usunBtn,
        h('button', { type: 'button', class: 'btn btn-drugorzedny', 'data-zamknij': '', text: 'Anuluj' }),
        h('button', { type: 'submit', class: 'btn btn-glowny', text: 'Zapisz' })))));
  dialog.addEventListener('close', () => dialog?.remove());
  document.body.append(dialog);
  otworzDialog(dialog);
}
const pole = (/** @type {string} */ id, /** @type {string} */ etykieta, /** @type {HTMLElement} */ we) => h('div', { class: 'pole' }, h('label', { for: id, text: etykieta }), we);

/** Edycja zadania. @param {any|null} z @param {string} [data] */
export async function otworzZadanie(z, data) {
  const rok = Number(ymd().slice(0, 4));
  const cele = (await db.wszystkie('goals')).filter((c) => c.status === 'active' && c.year >= rok);
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const tytulP = /** @type {HTMLInputElement} */ (h('input', { id: 'zad-tytul', type: 'text', maxlength: 160, value: z?.title ?? '' }));
  const dataP = /** @type {HTMLInputElement} */ (h('input', { id: 'zad-data', type: 'date', value: z ? (z.due_date ?? '') : (data ?? '') }));
  const godz = /** @type {HTMLInputElement} */ (h('input', { id: 'zad-godz', type: 'time', value: z?.due_time ? String(z.due_time).slice(0, 5) : '' }));
  const dl = /** @type {HTMLInputElement} */ (h('input', { id: 'zad-dl', type: 'number', min: 5, max: 1440, step: 5, inputmode: 'numeric', value: z?.duration_min ? String(z.duration_min) : '' }));
  const cel = /** @type {HTMLSelectElement} */ (h('select', { id: 'zad-cel' }, h('option', { value: '', text: '— bez celu —' }), cele.map((c) => h('option', { value: c.id, text: c.title, selected: c.id === z?.goal_id }))));
  const notatka = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'zad-notatka', rows: 2, maxlength: 1000 }));
  notatka.value = z?.note ?? '';
  const usunBtn = z ? /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly', text: 'Usuń' })) : null;
  if (z && usunBtn) dwaDotkniecia(usunBtn, async () => { const przywroc = await db.usunZCofnieciem([['tasks', z.id]]); dialog?.close(); toastCofnij('Zadanie usunięte', przywroc); });
  pokazDialog(z ? 'Zadanie' : 'Nowe zadanie', [
    pole('zad-tytul', 'Co', tytulP),
    h('div', { class: 'pola-2' }, pole('zad-data', 'Dzień (puste = kiedyś)', dataP), pole('zad-godz', 'Godzina', godz)),
    h('div', { class: 'pola-2' }, pole('zad-dl', 'Czas trwania (min)', dl), pole('zad-cel', 'Cel', cel)),
    pole('zad-notatka', 'Notatka', notatka), blad,
  ], async () => {
    const t = tytulP.value.trim();
    if (!t) { pokazBlad(blad, 'Wpisz, co jest do zrobienia.'); tytulP.focus(); return; }
    const minuty = dl.value ? Math.round(Number(dl.value)) : null;
    if (minuty != null && !(minuty >= 5 && minuty <= 1440)) { pokazBlad(blad, 'Czas trwania: od 5 do 1440 minut.'); dl.focus(); return; }
    await db.zapisz('tasks', { ...(z ?? {}), title: t, due_date: dataP.value || null, due_time: godz.value || null, duration_min: minuty, goal_id: cel.value || null, note: notatka.value.trim() || null });
    dialog?.close();
  }, usunBtn);
  tytulP.focus();
}

/**
 * Przegląd tygodnia albo kwartału: 3 krótkie pytania.
 * @param {'week'|'quarter'} rodzaj @param {string} poczatek @param {any} [istniejacy]
 */
export function otworzPrzeglad(rodzaj, poczatek, istniejacy) {
  const pytania = rodzaj === 'week' ? PYTANIA_TYG : PYTANIA_KW;
  const odp = istniejacy?.answers ?? {};
  const pola = pytania.map(([k, p]) => {
    const t = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: `prz-${k}`, rows: 2, maxlength: 600 }));
    t.value = odp[k] ?? '';
    return /** @type {[string, HTMLTextAreaElement, string]} */ ([k, t, p]);
  });
  const [r, m] = poczatek.split('-').map(Number);
  const tytulOkna = rodzaj === 'week' ? `Przegląd tygodnia ${krotko(poczatek)} – ${krotko(przesunDzien(poczatek, 6))}` : `Przegląd Q${Math.floor((m - 1) / 3) + 1} ${r}`;
  pokazDialog(tytulOkna, [
    h('p', { class: 'drobny', text: 'Kilka zdań wystarczy. Odpowiedzi widzisz tylko Ty.' }),
    ...pola.map(([k, t, p]) => pole(`prz-${k}`, p, t)),
  ], async () => {
    const answers = Object.fromEntries(pola.map(([k, t]) => [k, t.value.trim()]));
    const nowy = !istniejacy;
    await db.zapisz('reviews', { ...(istniejacy ?? {}), kind: rodzaj, period_start: poczatek, answers });
    dialog?.close();
    if (nowy && Object.values(answers).some(Boolean)) { konfetti(20); toast('Przegląd zapisany. Dobra robota!'); }
  });
}
