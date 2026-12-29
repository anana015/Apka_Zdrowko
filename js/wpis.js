// @ts-check
/**
 * Ekran „Dziś”: wpis dzienny (sen, nastrój, energia, stres, znaczniki, notatka),
 * przycisk „Zaczął się ból”, leki na dziś, dolegliwości z danego dnia.
 * Cel: wpis w < 30 s i ≤ 3 dotknięcia (poprzedni dzień jako podpowiedź, bez wstawiania wartości – od 0.17.0).
 */
import * as db from './db.js';
import { $, $$, h, ikona, toast, toastCofnij, ustawRadio, wartoscRadia, dwaDotkniecia, bezPowtorzen } from './utils.js';
import {
  ymd, dodajDni, formatDzien, formatKrotki, zbudujCzasySnu, godzinySnu, formatGodziny, hhmm,
  poprzedniWpis, dawkiNaDzien, dzienEpizodu, nazwaEpizodu, czasNaDate, parsujLiczbe, roznicaDni, parsujSenZeSchowka, parsujNoceZeSchowka, czyBol, czyBolGlowy, liczbaPL,
} from './obliczenia.js';
import { pobierzTagi, dodajTag, budujChipy, zaznaczoneChipy, dolaczChip } from './tagi.js';
import { otworzEpizod, zacznijBol, zakonczBol, zacznijInfekcje } from './dolegliwosci.js';
import { otworzPrzyjecie, renderPytaniePomoglo } from './leki.js';
import { zdarzeniaAuth } from './auth.js';
import { renderNawykiDnia } from './nawyki.js';
import { renderZadaniaDnia } from './tydzien.js';
import { renderInspiracja } from './tablica.js';
import { renderCytatDnia } from './cytaty.js';
import { renderWdziecznosc } from './wdziecznosc.js';
import { renderKartaKola } from './kolo.js';
import { dostepny } from './twoj-rok.js';
import { przyciskTwojRok } from './rok.js';
import { bezPlanu, wlaczony as dzialWlaczony, ustawienia } from './tryb.js';
import { pasekPoziomu } from './poziom.js';
import { renderTydzienNaDzis } from './twoj-tydzien.js';
import { plec } from './plec.js';
import { zalecanySen, wiek } from './osoba.js';
import { obliczXP, seriaAplikacji } from './postepy.js';

export const tytul = 'Dziś';

let data = ymd();
/** @type {any|null} */ let biezacyWpis = null;
/** Ostatnio zaznaczone radio w każdej skali — pozwala odznaczyć wartość drugim dotknięciem. */
const ostatnieWSkali = new WeakMap();

const wielkaLitera = (/** @type {string} */ t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Buduje skale 1–5 z atrybutów data-* w index.html. */
function zbudujSkale() {
  for (const fs of $$('fieldset[data-skala]')) {
    const nazwa = /** @type {string} */ (fs.dataset.skala);
    const legenda = fs.querySelector('legend')?.textContent ?? nazwa;
    const opcje = h('div', { class: 'skala__opcje' });
    for (let w = 1; w <= 5; w++) {
      const id = `skala-${nazwa}-${w}`;
      const opis = w === 1 ? ` – ${fs.dataset.min}` : w === 5 ? ` – ${fs.dataset.max}` : '';
      opcje.append(
        h('input', { type: 'radio', name: nazwa, id, value: String(w), 'aria-label': `${legenda}: ${w} z 5${opis}` }),
        h('label', { for: id, 'data-w': String(w), 'aria-hidden': 'true', text: String(w) }),
      );
    }
    fs.append(opcje, h('div', { class: 'skala__krance', 'aria-hidden': 'true' },
      h('span', { text: fs.dataset.min ?? '' }), h('span', { text: fs.dataset.max ?? '' })));
    fs.addEventListener('click', (e) => {
      const input = /** @type {HTMLElement} */ (e.target).closest('input');
      if (!input) return;
      if (ostatnieWSkali.get(fs) === input) {
        input.checked = false;
        ostatnieWSkali.set(fs, null);
        oznaczZmiany();
      } else {
        ostatnieWSkali.set(fs, input);
      }
    });
  }
}

/**
 * Podpowiedź z poprzedniego wpisu: „wczoraj: 3” przy skalach i przycisk „Sen jak …”, bez wstawiania wartości.
 * @param {any} w poprzedni wpis albo null
 */
function pokazWczoraj(w) {
  const etykietaDnia = w ? (roznicaDni(w.entry_date, data) === 1 ? 'wczoraj' : formatKrotki(w.entry_date)) : '';
  for (const fs of $$('fieldset[data-skala]')) {
    const pole = /** @type {string} */ (fs.dataset.skala);
    const v = w?.[pole];
    let znacznik = fs.querySelector('.skala__wczoraj');
    if (!znacznik) { znacznik = h('span', { class: 'skala__wczoraj' }); fs.querySelector('legend')?.append(' ', znacznik); }
    znacznik.textContent = v != null ? `${etykietaDnia}: ${v}` : '';
    for (const l of fs.querySelectorAll('label[data-w]')) l.classList.toggle('skala__opcja--wczoraj', v != null && /** @type {HTMLElement} */ (l).dataset.w === String(v));
  }
  const sen = $('#wpis-sen-jak-wczoraj');
  const godziny = w?.sleep_start && w?.sleep_end ? `${hhmm(w.sleep_start)}–${hhmm(w.sleep_end)}` : w?.sleep_hours != null ? `${String(w.sleep_hours).replace('.', ',')} h` : '';
  sen.hidden = !godziny;
  sen.textContent = godziny ? `Sen jak ${etykietaDnia}: ${godziny}` : '';
  sen.onclick = () => {
    if (w.sleep_start && w.sleep_end) {
      ustawRadio(/** @type {HTMLFormElement} */ ($('#form-wpis')), 'tryb_snu', 'czasy');
      /** @type {HTMLInputElement} */ ($('#wpis-zasniecie')).value = hhmm(w.sleep_start);
      /** @type {HTMLInputElement} */ ($('#wpis-pobudka')).value = hhmm(w.sleep_end);
    } else {
      ustawRadio(/** @type {HTMLFormElement} */ ($('#form-wpis')), 'tryb_snu', 'liczba');
      /** @type {HTMLInputElement} */ ($('#wpis-godziny')).value = String(w.sleep_hours);
    }
    pokazTrybSnu();
    $('#wpis-zasniecie').dispatchEvent(new Event('input', { bubbles: true }));
    sen.hidden = true;
  };
}

function synchronizujSkale() {
  for (const fs of $$('fieldset[data-skala]')) ostatnieWSkali.set(fs, fs.querySelector('input:checked'));
}

function pokazTrybSnu() {
  const tryb = wartoscRadia($('#form-wpis'), 'tryb_snu');
  for (const el of $$('.pola-snu')) el.hidden = el.dataset.tryb !== tryb;
  przeliczSen();
}

function przeliczSen() {
  const z = /** @type {HTMLInputElement} */ ($('#wpis-zasniecie')).value;
  const p = /** @type {HTMLInputElement} */ ($('#wpis-pobudka')).value;
  const wyj = $('#wpis-sen-wynik');
  if (z && p) {
    const c = zbudujCzasySnu(data, z, p);
    wyj.textContent = `${formatGodziny(godzinySnu(c.sleep_start, c.sleep_end))} snu`;
  } else {
    wyj.textContent = '';
  }
}

// ---------- Szkic niezapisanego wpisu ----------
// Pola zmienione przez użytkownika trafiają po chwili do IndexedDB (meta „szkic:RRRR-MM-DD”), więc przetrwają zmianę
// zakładki, wylogowanie po bezczynności, odświeżenie po synchronizacji, północ i zamknięcie aplikacji przez system.
const POLA_TEKSTOWE = ['wpis-zasniecie', 'wpis-pobudka', 'wpis-godziny', 'wpis-wybudzenia', 'wpis-notatka'];
const POLA_WYBORU = ['tryb_snu', 'sleep_quality', 'mood', 'energy', 'stress'];
/** Stan formularza tuż po wypełnieniu z bazy: szkic to różnice względem niego. @type {Record<string, any>} */
let stanBazowy = {};
let szkicCzeka = false;
/** Czy ekran pokazuje bieżący dzień, a nie dzień wybrany z historii. */
let sledziDzis = true;
let potwierdzonyDlugiSen = false;
/** @type {ReturnType<typeof setTimeout>|undefined} */ let zegarSzkicu;

function stanFormularza() {
  /** @type {Record<string, any>} */ const s = {};
  for (const id of POLA_TEKSTOWE) s[id] = /** @type {HTMLInputElement} */ ($(`#${id}`)).value;
  for (const n of POLA_WYBORU) s[n] = wartoscRadia($('#form-wpis'), n);
  s.tagi = zaznaczoneChipy($('#wpis-tagi'), 'tagi').sort();
  return s;
}

function oznaczZmiany() {
  potwierdzonyDlugiSen = false;
  szkicCzeka = true;
  $('#wpis-stan').textContent = 'Masz niezapisane zmiany';
  clearTimeout(zegarSzkicu);
  zegarSzkicu = setTimeout(zachowajSzkic, 400);
}

async function zachowajSzkic() {
  clearTimeout(zegarSzkicu);
  if (!szkicCzeka) return;
  szkicCzeka = false;
  const teraz = stanFormularza();
  const zmienione = Object.fromEntries(Object.entries(teraz).filter(([k, v]) => k !== 'tagi' && v !== stanBazowy[k]));
  const dodane = teraz.tagi.filter((/** @type {string} */ t) => !stanBazowy.tagi.includes(t));
  const usuniete = stanBazowy.tagi.filter((/** @type {string} */ t) => !teraz.tagi.includes(t));
  const pusty = !Object.keys(zmienione).length && !dodane.length && !usuniete.length;
  await db.ustawMetaCicho(`szkic:${data}`, pusty ? null : { zmienione, dodane, usuniete });
}

/** @param {{ zmienione: Record<string, any>, dodane: string[], usuniete: string[] }} szkic */
function wstawSzkic({ zmienione, dodane, usuniete }) {
  for (const [k, v] of Object.entries(zmienione)) {
    if (POLA_TEKSTOWE.includes(k)) /** @type {HTMLInputElement} */ ($(`#${k}`)).value = v;
    else ustawRadio($('#form-wpis'), k, v);
  }
  for (const t of dodane) dolaczChip($('#wpis-tagi'), 'tagi', t);
  for (const el of /** @type {NodeListOf<HTMLInputElement>} */ ($('#wpis-tagi').querySelectorAll('input'))) if (usuniete.includes(el.value)) el.checked = false;
  if (zmienione['wpis-notatka']) pokazZwiniete('#wpis-notatka-pokaz', '#wpis-notatka-pole', true);
}

/** Po powrocie do aplikacji: jeśli minęła północ, zachowaj szkic starego dnia i pokaż nowy. */
export async function sprawdzZmianeDnia() {
  if (!sledziDzis || data === ymd()) return;
  const stary = data;
  await render(new URLSearchParams());
  if (await db.meta(`szkic:${stary}`, null)) toast(`Zaczął się nowy dzień. Niezapisany wpis (${formatKrotki(stary)}) czeka pod strzałką w lewo.`);
}

export function init() {
  zbudujSkale();
  const form = /** @type {HTMLFormElement} */ ($('#form-wpis'));
  for (const r of $$('input[name="tryb_snu"]')) r.addEventListener('change', pokazTrybSnu);
  $('#wpis-zasniecie').addEventListener('input', przeliczSen);
  $('#wpis-pobudka').addEventListener('input', przeliczSen);
  form.addEventListener('input', oznaczZmiany);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') zachowajSzkic(); });
  zdarzeniaAuth.addEventListener('wylogowano', zachowajSzkic);

  for (const b of $$('[data-licznik]')) {
    b.addEventListener('click', () => {
      const pole = /** @type {HTMLInputElement} */ ($('#wpis-wybudzenia'));
      const obecna = parsujLiczbe(pole.value) ?? 0;
      pole.value = String(Math.max(0, Math.min(30, obecna + Number(b.dataset.licznik))));
      oznaczZmiany();
    });
  }

  const nowyTag = /** @type {HTMLInputElement} */ ($('#wpis-nowy-tag'));
  const dodaj = async () => {
    const t = await dodajTag(nowyTag.value);
    if (!t) return;
    dolaczChip($('#wpis-tagi'), 'tagi', t);
    nowyTag.value = '';
    oznaczZmiany();
  };
  $('#wpis-dodaj-tag').addEventListener('click', dodaj);
  // Rzadziej używane pola są zwinięte, żeby formularz był krótszy.
  $('#wpis-tag-pokaz').addEventListener('click', () => { pokazZwiniete('#wpis-tag-pokaz', '#wpis-tag-pole', true); nowyTag.focus(); });
  $('#wpis-notatka-pokaz').addEventListener('click', () => { pokazZwiniete('#wpis-notatka-pokaz', '#wpis-notatka-pole', true); $('#wpis-notatka').focus(); });
  nowyTag.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); dodaj(); } });

  form.addEventListener('submit', (e) => { e.preventDefault(); zapiszWpisRaz(); });

  $('#dzis-poprzedni').addEventListener('click', () => { location.hash = `#dzis?data=${dodajDni(data, -1)}`; });
  $('#dzis-nastepny').addEventListener('click', () => {
    const nast = dodajDni(data, 1);
    location.hash = nast >= ymd() ? '#dzis' : `#dzis?data=${nast}`;
  });
  $('#dzis-dodaj-epizod').addEventListener('click', () => otworzEpizod(null, { data }));
  zainicjujSenZeZdrowia();
  $('#dzis-dorazny').addEventListener('click', () => otworzPrzyjecie({ data }));
}

/** @param {URLSearchParams} parametry */
export async function render(parametry) {
  await zachowajSzkic(); // zanim zmieni się data i formularz
  const dzis = ymd();
  const zParam = parametry.get('data');
  data = zParam && /^\d{4}-\d{2}-\d{2}$/.test(zParam) && zParam <= dzis ? zParam : dzis;
  sledziDzis = data === dzis;

  const roznica = roznicaDni(data, dzis);
  $('#dzis-tytul').textContent = roznica === 0 ? 'Dziś' : roznica === 1 ? 'Wczoraj' : wielkaLitera(formatDzien(data));
  $('#dzis-data').textContent = roznica <= 1 ? wielkaLitera(formatDzien(data)) : 'Uzupełniasz wcześniejszy dzień';
  /** @type {HTMLButtonElement} */ ($('#dzis-nastepny')).disabled = data >= dzis;

  await wypelnijFormularz();
  await odswiez();
  // Zalecenie snu dla wieku (0.27.0, NSF 2015) — tylko gdy podano rok urodzenia.
  const sen = zalecanySen(wiek(ustawienia().osoba?.rokUrodzenia));
  const zal = $('#wpis-sen-zalecenie');
  zal.hidden = !sen;
  zal.textContent = sen ? `Zalecane dla Twojego wieku: ${sen.od}–${sen.do} h snu (National Sleep Foundation).` : '';
}

async function wypelnijFormularz() {
  await zachowajSzkic();
  const form = /** @type {HTMLFormElement} */ ($('#form-wpis'));
  form.reset();
  biezacyWpis = await db.wpisZDnia(data);
  const wszystkie = await db.wszystkie('daily_entries');
  const podpowiedz = $('#wpis-zrodlo');

  /** @type {any} */ const zrodlo = biezacyWpis;
  /** Poprzedni wpis jako podpowiedź (0.17.0: bez wstawiania wartości, bo zapis bez zmian tworzył sztuczne dane). @type {any} */
  let wczoraj = null;
  if (biezacyWpis) {
    podpowiedz.hidden = true;
  } else {
    const poprz = poprzedniWpis(wszystkie, data);
    if (poprz) {
      wczoraj = poprz;
      podpowiedz.textContent = `Kropka przy liczbie pokazuje Twoją odpowiedź z ${formatKrotki(poprz.entry_date)}. Zaznacz, jak jest dziś. Puste pola nie są zapisywane.`;
      podpowiedz.hidden = false;
    } else {
      podpowiedz.textContent = 'Pierwszy wpis. Wypełnij tyle, ile chcesz — każde pole jest opcjonalne.';
      podpowiedz.hidden = false;
    }
  }

  const wzor = zrodlo ?? wczoraj;
  const tryb = wzor?.sleep_start ? 'czasy' : wzor?.sleep_hours != null ? 'liczba' : 'czasy';
  ustawRadio(form, 'tryb_snu', tryb);
  /** @type {HTMLInputElement} */ ($('#wpis-zasniecie')).value = zrodlo?.sleep_start ? hhmm(zrodlo.sleep_start) : '';
  /** @type {HTMLInputElement} */ ($('#wpis-pobudka')).value = zrodlo?.sleep_end ? hhmm(zrodlo.sleep_end) : '';
  /** @type {HTMLInputElement} */ ($('#wpis-godziny')).value = zrodlo?.sleep_hours != null ? String(zrodlo.sleep_hours) : '';
  for (const pole of ['sleep_quality', 'mood', 'energy', 'stress']) ustawRadio(form, pole, zrodlo?.[pole]);
  synchronizujSkale();
  pokazWczoraj(wczoraj);
  /** @type {HTMLInputElement} */ ($('#wpis-wybudzenia')).value = zrodlo?.awakenings != null ? String(zrodlo.awakenings) : '';
  /** @type {HTMLTextAreaElement} */ ($('#wpis-notatka')).value = zrodlo?.note ?? '';
  pokazZwiniete('#wpis-notatka-pokaz', '#wpis-notatka-pole', Boolean(zrodlo?.note));
  // Znacznik „okres” nie pokazuje się mężczyznom (0.27.0), chyba że był już zaznaczony w tym wpisie.
  const zaznaczone = zrodlo?.tags ?? [];
  budujChipy($('#wpis-tagi'), 'tagi', (await pobierzTagi()).filter((t) => t !== 'okres' || plec() !== 'm' || zaznaczone.includes(t)), zaznaczone);
  stanBazowy = stanFormularza();
  potwierdzonyDlugiSen = false;
  const szkic = await db.meta(`szkic:${data}`, null);
  if (szkic) {
    wstawSzkic(szkic);
    synchronizujSkale();
    pokazTrybSnu();
    podpowiedz.replaceChildren('Przywrócono niezapisane zmiany. ',
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Odrzuć', on: { click: async () => { await db.ustawMetaCicho(`szkic:${data}`, null); await wypelnijFormularz(); } } }));
    podpowiedz.hidden = false;
    $('#wpis-stan').textContent = 'Masz niezapisane zmiany';
    return;
  }
  pokazTrybSnu();

  $('#wpis-stan').textContent = biezacyWpis
    ? `Zapisano lokalnie ${ymd(new Date(biezacyWpis.updated_at)) === ymd() ? `o ${hhmm(biezacyWpis.updated_at)}` : formatKrotki(ymd(new Date(biezacyWpis.updated_at)))}`
    : 'Jeszcze nie zapisano';
}

const zapiszWpisRaz = bezPowtorzen(() => zapiszWpis());

async function zapiszWpis() {
  const form = /** @type {HTMLFormElement} */ ($('#form-wpis'));
  const stan = $('#wpis-stan');
  const liczba = (/** @type {string} */ n) => { const v = wartoscRadia(form, n); return v == null ? null : Number(v); };

  /** @type {string|null} */ let sleep_start = null;
  /** @type {string|null} */ let sleep_end = null;
  /** @type {number|null} */ let sleep_hours = null;
  if (wartoscRadia(form, 'tryb_snu') === 'czasy') {
    const z = /** @type {HTMLInputElement} */ ($('#wpis-zasniecie')).value;
    const p = /** @type {HTMLInputElement} */ ($('#wpis-pobudka')).value;
    if (z && p) {
      ({ sleep_start, sleep_end } = zbudujCzasySnu(data, z, p));
      sleep_hours = godzinySnu(sleep_start, sleep_end);
    } else if (z || p) {
      stan.textContent = 'Uzupełnij obie godziny snu albo przełącz na liczbę godzin.';
      /** @type {HTMLInputElement} */ ($(z ? '#wpis-pobudka' : '#wpis-zasniecie')).focus();
      return;
    }
  } else {
    const pole = /** @type {HTMLInputElement} */ ($('#wpis-godziny'));
    sleep_hours = parsujLiczbe(pole.value);
    if (sleep_hours != null && (sleep_hours < 0 || sleep_hours > 24)) {
      stan.textContent = 'Liczba godzin snu musi mieścić się między 0 a 24.';
      pole.setAttribute('aria-invalid', 'true');
      pole.focus();
      return;
    }
    pole.removeAttribute('aria-invalid');
    if (sleep_hours != null) sleep_hours = Math.round(sleep_hours * 10) / 10;
  }
  if (sleep_hours != null && sleep_hours > 16 && !potwierdzonyDlugiSen) {
    potwierdzonyDlugiSen = true;
    stan.textContent = `Wychodzi ${formatGodziny(sleep_hours)} snu. Sprawdź godziny albo zapisz jeszcze raz, jeśli się zgadza.`;
    return;
  }
  const wybudzenia = parsujLiczbe(/** @type {HTMLInputElement} */ ($('#wpis-wybudzenia')).value);

  // Zawsze świeżo z bazy: synchronizacja mogła podmienić wpis (także jego id), a data jest unikalna.
  const istniejacy = await db.wpisZDnia(data);
  const rekord = {
    ...(istniejacy ?? {}),
    entry_date: data,
    sleep_start, sleep_end, sleep_hours,
    sleep_quality: liczba('sleep_quality'),
    awakenings: wybudzenia == null ? null : Math.max(0, Math.round(wybudzenia)),
    mood: liczba('mood'),
    energy: liczba('energy'),
    stress: liczba('stress'),
    tags: zaznaczoneChipy($('#wpis-tagi'), 'tagi'),
    note: /** @type {HTMLTextAreaElement} */ ($('#wpis-notatka')).value.trim() || null,
  };
  try {
    biezacyWpis = await db.zapisz('daily_entries', rekord);
  } catch (e) {
    stan.textContent = `Nie udało się zapisać: ${/** @type {Error} */ (e).message}`;
    return;
  }
  szkicCzeka = false;
  clearTimeout(zegarSzkicu);
  await db.ustawMetaCicho(`szkic:${data}`, null);
  stanBazowy = stanFormularza();
  $('#wpis-zrodlo').hidden = true;
  stan.textContent = `Zapisano lokalnie o ${hhmm(biezacyWpis.updated_at)}`;
  toast('Wpis zapisany');
}

/** Przełącza zwinięte pole: przycisk „+ …” albo samo pole. @param {string} przycisk @param {string} pole @param {boolean} widoczne */
function pokazZwiniete(przycisk, pole, widoczne) {
  $(pole).hidden = !widoczne;
  $(przycisk).hidden = widoczne;
  $(przycisk).setAttribute('aria-expanded', String(widoczne));
}

/** Odświeża listy (bez czyszczenia formularza, w którym ktoś może pisać). */
export async function odswiez() {
  const dane = await db.wczytajWszystko();
  const postepy = await db.wczytajPostepy();
  renderSeria(postepy, data);
  if (dzialWlaczony('wdziecznosc')) renderWdziecznosc($('#dzis-wdziecznosc'), data);
  if (!bezPlanu()) pasekPoziomu($('#dzis-poziom'), obliczXP(postepy, data), { dzienEtykieta: data === ymd() ? 'dziś' : 'tego dnia' });
  if (!bezPlanu()) await Promise.all([renderNawykiDnia($('#dzis-nawyki'), data), renderZadaniaDnia($('#dzis-zadania'), data), renderInspiracja($('#dzis-inspiracja'), data),
    renderCytatDnia($('#dzis-cytat'), data), renderKartaKola($('#dzis-kolo'), data)]);
  // „Twój rok” na Dziś w grudniu (bieżący rok).
  const r = Number(ymd().slice(0, 4));
  $('#dzis-twoj-rok').replaceChildren(data === ymd() && dostepny(r) && Number(ymd().slice(5, 7)) === 12 ? przyciskTwojRok(r) : '');
  renderTydzienNaDzis($('#dzis-twoj-tydzien'), data);
  renderBol(dane);
  renderLeki(dane);
  renderEpizody(dane);
}

/** @param {Awaited<ReturnType<typeof db.wczytajWszystko>>} dane */
function renderBol({ epizody }) {
  const strefa = $('#dzis-bol');
  if (data !== ymd()) { strefa.replaceChildren(); strefa.hidden = true; return; }
  strefa.hidden = false;
  const teraz = Date.now();
  // Ból: trwający z ostatnich 72 h. Infekcja trwa dniami, więc pokazujemy ją do 30 dni.
  const trwajace = epizody
    .filter((e) => !e.ended_at && new Date(e.started_at).getTime() >= teraz - (e.kind === 'infection' ? 30 * 24 : 72) * 3600000)
    .sort((a, b) => (a.started_at < b.started_at ? 1 : -1));
  const karty = trwajace.slice(0, 2).map((e) => {
    const dni = roznicaDni(dzienEpizodu(e), ymd()); // dni kalendarzowe: wczoraj wieczorem = 2. dzień
    const opis = e.kind === 'infection'
      ? `${nazwaEpizodu(e)} trwa ${dni < 1 ? 'od dziś' : `${dni + 1}. dzień (od ${formatKrotki(dzienEpizodu(e))})`}${e.temperature != null ? `, najwyżej ${liczbaPL(e.temperature, 1)}°C` : ''}`
      : `${nazwaEpizodu(e)} trwa od ${hhmm(e.started_at)}${dzienEpizodu(e) !== data ? ` (${formatKrotki(dzienEpizodu(e))})` : ''}`;
    return h('div', { class: `trwa-bol${czyBol(e) ? '' : ' trwa-bol--spokojna'}` },
      h('p', { text: opis }),
      h('div', { class: 'przyciski' },
        h('button', { type: 'button', class: 'btn btn-glowny', text: czyBol(e) ? 'Ból minął' : 'Już minęło', on: { click: () => zakonczBol(e.id) } }),
        h('button', { type: 'button', class: 'btn btn-drugorzedny', text: e.kind === 'infection' ? 'Objawy, temperatura' : 'Uzupełnij szczegóły', on: { click: () => otworzEpizod(e.id) } }),
      ));
  });
  const bolTrwa = trwajace.some(czyBolGlowy); // przycisk zapisuje ból głowy, więc trwający ból pleców go nie ukrywa
  const infekcjaTrwa = trwajace.some((e) => e.kind === 'infection');
  strefa.replaceChildren(
    ...karty,
    bolTrwa ? '' : h('button', { type: 'button', class: 'btn-bol', on: { click: zacznijBol } }, ikona('bol'), 'Zaczął się ból'),
    h('div', { class: 'strefa-bolu__inne' },
      infekcjaTrwa ? '' : h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Przeziębienie, grypa', on: { click: zacznijInfekcje } }),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Inna dolegliwość', on: { click: () => otworzEpizod(null, { data }) } })),
  );
}

/** @param {Awaited<ReturnType<typeof db.wczytajWszystko>>} dane */
function renderLeki({ leki, przyjecia, epizody }) {
  if (data === ymd()) renderPytaniePomoglo($('#dzis-pomoglo'), leki, przyjecia); else $('#dzis-pomoglo').replaceChildren();
  const kontener = $('#dzis-leki');
  const fokus = /** @type {HTMLElement|null} */ (document.activeElement)?.dataset?.klucz;
  const dawki = dawkiNaDzien(leki, data);
  const przyjeciaDnia = przyjecia.filter((p) => ymd(new Date(p.taken_at)) === data);
  // Także dawki, których godziny nie ma już w harmonogramie (zmieniona godzina, lek odstawiony): inaczej znikają z ekranu.
  const wHarmonogramie = new Set(dawki.map((d) => `${d.lek.id}@${d.godzina}`));
  const dorazne = przyjeciaDnia.filter((p) => !p.scheduled_time || !wHarmonogramie.has(`${p.medication_id}@${p.scheduled_time}`)).sort((a, b) => (a.taken_at < b.taken_at ? -1 : 1));
  const lekPoId = new Map(leki.map((l) => [l.id, l]));

  const odhaczone = dawki.filter(({ lek, godzina }) => przyjeciaDnia.some((p) => p.medication_id === lek.id && p.scheduled_time === godzina)).length;
  $('#dzis-leki-postep').textContent = dawki.length ? `${odhaczone} z ${dawki.length}` : '';
  if (!dawki.length && !dorazne.length) {
    kontener.replaceChildren(h('p', { class: 'pusty' },
      leki.length ? 'Brak stałych dawek na ten dzień.' : 'Nie masz jeszcze leków ani suplementów. ',
      leki.length ? null : h('a', { href: '#leki', text: 'Dodaj je w zakładce Leki' })));
    return;
  }

  const elementy = dawki.map(({ lek, godzina }) => {
    const klucz = `${lek.id}@${godzina}`;
    const przyjecie = przyjeciaDnia.find((p) => p.medication_id === lek.id && p.scheduled_time === godzina);
    return h('label', { class: 'lek-dnia' },
      h('input', {
        type: 'checkbox', checked: Boolean(przyjecie), 'data-klucz': klucz,
        on: {
          change: async (/** @type {Event} */ e) => {
            const zaznaczony = /** @type {HTMLInputElement} */ (e.target).checked;
            if (zaznaczony) {
              await db.zapisz('medication_intakes', {
                medication_id: lek.id,
                taken_at: data === ymd() ? new Date().toISOString() : czasNaDate(data, godzina).toISOString(),
                dose_text: lek.dose_text ?? null, reason: null, episode_id: null, scheduled_time: godzina,
              });
            } else if (przyjecie) {
              await db.usun('medication_intakes', przyjecie.id);
            }
          },
        },
      }),
      h('span', { class: 'lek-dnia__godzina', text: godzina }),
      h('span', { class: 'lek-dnia__nazwa', text: `${lek.name}${lek.dose_text ? `, ${lek.dose_text}` : ''}` }));
  });

  const listaDoraznych = dorazne.length ? h('ul', { class: 'lista lista--zwarta' }, dorazne.map((p) => {
    const lek = lekPoId.get(p.medication_id);
    const ep = p.episode_id ? epizody.find((e) => e.id === p.episode_id) : null;
    const usun = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Usuń', 'aria-label': `Usuń przyjęcie ${lek?.name ?? ''} o ${hhmm(p.taken_at)}` }));
    dwaDotkniecia(usun, async () => toastCofnij('Usunięto przyjęcie.', await db.usunZCofnieciem([['medication_intakes', p.id]])), 'Na pewno?');
    return h('li', {},
      h('div', { class: 'lista__tresc' },
        h('p', { class: 'lista__tytul', text: `${hhmm(p.taken_at)} ${lek?.name ?? 'Usunięty lek'}` }),
        h('p', { class: 'lista__opis', text: [p.dose_text, p.scheduled_time ? `dawka z ${p.scheduled_time}` : null, p.reason, ep ? `przy: ${nazwaEpizodu(ep).toLowerCase()}` : null].filter(Boolean).join(', ') || 'doraźnie' })),
      usun);
  })) : null;

  kontener.replaceChildren(...elementy, ...(listaDoraznych ? [h('h3', { class: 'drobny', text: 'Przyjęte poza listą' }), listaDoraznych] : []));
  if (fokus) /** @type {HTMLElement|null} */ (kontener.querySelector(`[data-klucz="${CSS.escape(fokus)}"]`))?.focus();
}

/** @param {Awaited<ReturnType<typeof db.wczytajWszystko>>} dane */
function renderEpizody({ epizody }) {
  const lista = $('#dzis-epizody');
  const dnia = epizody.filter((e) => dzienEpizodu(e) === data).sort((a, b) => (a.started_at < b.started_at ? -1 : 1));
  if (!dnia.length) {
    lista.replaceChildren(h('li', { class: 'pusty' }, 'Brak dolegliwości tego dnia.'));
    return;
  }
  lista.replaceChildren(...dnia.map((e) => h('li', {},
    h('div', { class: 'lista__tresc' },
      h('p', { class: 'lista__tytul' }, nazwaEpizodu(e), ' ',
        e.intensity != null ? h('span', { class: 'znacznik znacznik--bol', text: `${e.intensity}/10` }) : null),
      h('p', { class: 'lista__opis', text: e.ended_at ? `${hhmm(e.started_at)}–${hhmm(e.ended_at)}` : `od ${hhmm(e.started_at)}, trwa` })),
    h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Edytuj', 'aria-label': `Edytuj: ${nazwaEpizodu(e)} od ${hhmm(e.started_at)}`, on: { click: () => otworzEpizod(e.id) } }))));
}

// ---------- Sen z aplikacji Zdrowie (iPhone, przez aplikację Skróty) ----------
const KLUCZ_CZEKAM = 'dziennik:czekamNaSen';
const NAZWA_SKROTU = 'Dziennik sen';

function zainicjujSenZeZdrowia() {
  const naIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!naIOS) return;
  $('#sen-zdrowie').hidden = false;
  const stan = $('#sen-zdrowie-stan');
  const wklej = $('#sen-wklej');
  const czeka = () => { try { return sessionStorage.getItem(KLUCZ_CZEKAM) === '1'; } catch { return false; } };

  $('#sen-pobierz').addEventListener('click', () => {
    try { sessionStorage.setItem(KLUCZ_CZEKAM, '1'); } catch { /* brak */ }
    wklej.hidden = false;
    stan.textContent = 'Po powrocie ze Skrótów dotknij „Wklej sen”.';
    location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(NAZWA_SKROTU)}`;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && czeka()) {
      wklej.hidden = false;
      stan.textContent = 'Dotknij „Wklej sen”, aby wstawić godziny z aplikacji Zdrowie.';
    }
  });

  wklej.addEventListener('click', async () => {
    let tekst = '';
    try {
      tekst = await navigator.clipboard.readText();
    } catch {
      stan.textContent = 'Nie udało się odczytać schowka. Zezwól na wklejenie, gdy iPhone zapyta.';
      return;
    }
    const noce = parsujNoceZeSchowka(tekst).filter((n) => n.dataPobudki <= ymd());
    if (noce.length > 1) {
      try { sessionStorage.removeItem(KLUCZ_CZEKAM); } catch { /* brak */ }
      stan.textContent = await importujNoce(noce);
      return;
    }
    const sen = parsujSenZeSchowka(tekst);
    if (!sen) {
      stan.textContent = 'W schowku nie ma godzin snu. Sprawdź skrót „Dziennik sen” (Ustawienia → Sen z aplikacji Zdrowie).';
      return;
    }
    const form = /** @type {HTMLFormElement} */ ($('#form-wpis'));
    ustawRadio(form, 'tryb_snu', 'czasy');
    /** @type {HTMLInputElement} */ ($('#wpis-zasniecie')).value = sen.zasniecie;
    /** @type {HTMLInputElement} */ ($('#wpis-pobudka')).value = sen.pobudka;
    pokazTrybSnu();
    oznaczZmiany();
    try { sessionStorage.removeItem(KLUCZ_CZEKAM); } catch { /* brak */ }
    const innyDzien = sen.dataPobudki && sen.dataPobudki !== data;
    stan.textContent = `Wstawiono sen ${sen.zasniecie}–${sen.pobudka}${innyDzien ? ` (pobudka ${formatKrotki(sen.dataPobudki)}, a wpis dotyczy innego dnia; sprawdź datę)` : ''}. Zapisz wpis.`;
  });
}

/**
 * Zapis wielu nocy naraz: brakujące dni dostają wpis z samym snem, istniejące — zaktualizowany sen
 * (pozostałe pola wpisu, np. nastrój i notatka, zostają bez zmian).
 * @param {ReturnType<typeof parsujNoceZeSchowka>} noce
 */
async function importujNoce(noce) {
  const wpisy = new Map((await db.wszystkie('daily_entries')).map((w) => [w.entry_date, w]));
  let nowe = 0, zmienione = 0, bezZmian = 0;
  for (const n of noce) {
    const w = wpisy.get(n.dataPobudki);
    if (w && w.sleep_start === n.sleep_start && w.sleep_end === n.sleep_end) { bezZmian++; continue; }
    await db.zapisz('daily_entries', {
      ...(w ?? { entry_date: n.dataPobudki, tags: [], note: null }),
      sleep_start: n.sleep_start, sleep_end: n.sleep_end, sleep_hours: n.godziny,
    });
    if (w) zmienione++; else nowe++;
  }
  await wypelnijFormularz();
  const od = formatKrotki(noce[0].dataPobudki), do_ = formatKrotki(noce[noce.length - 1].dataPobudki);
  return `Wczytano ${noce.length} nocy (${od}–${do_}): nowe wpisy ${nowe}, uzupełnione ${zmienione}, bez zmian ${bezZmian}.`;
}

/**
 * Seria aplikacji pod datą na ekranie Dziś (0.25.0): dni z rzędu z jakąkolwiek aktywnością.
 * @param {any} postepy @param {string} data
 */
function renderSeria(postepy, data) {
  const el = $('#dzis-seria');
  const { dni, dzisAktywny, najdluzsza } = seriaAplikacji(postepy);
  el.hidden = data !== ymd() || dni < 2;
  if (el.hidden) return;
  const forma = dni === 1 ? 'dzień' : 'dni';
  el.textContent = `🔥 ${dni} ${forma} z rzędu w aplikacji${dzisAktywny ? '' : ' · zrób dziś cokolwiek, żeby utrzymać serię'}${najdluzsza > dni ? ` · rekord ${najdluzsza}` : ''}`;
  el.classList.toggle('seria-aplikacji--czeka', !dzisAktywny);
}
