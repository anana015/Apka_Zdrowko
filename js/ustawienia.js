// @ts-check
/** Ekran „Ustawienia”: profil, motyw, znaczniki, eksport/import, dane przykładowe, usunięcie danych. */
import * as db from './db.js';
import { $, h, toast, dwaDotkniecia, wartoscRadia, ustawRadio } from './utils.js';
import { ymd, formatPelny, hhmm } from './obliczenia.js';
import { pobierzTagi, usunTag } from './tagi.js';
import { zbudujEksport, sprawdzImport, doCSV, pobierzPlik, KOLUMNY, TABELE_EKSPORTU } from './eksport.js';
import { generujDaneDemo } from './demo.js';
import { WERSJA_APLIKACJI, DOMYSLNE_TAGI } from './teksty.js';
import { WERSJA_LISTY, ZWERYFIKOWANO } from './flagi.js';
import { skonfigurowano, biezacyUzytkownik, wyloguj, LIMIT_NIEAKTYWNOSCI_MIN } from './auth.js';
import { synchronizuj, usunDaneZSerwera } from './synchronizacja.js';
import { ustawModulPlanu } from './tryb.js';

export const tytul = 'Ustawienia';

const strefaUrzadzenia = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function init() {
  const lista = $('#lista-stref');
  const strefy = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Europe/Warsaw'];
  lista.replaceChildren(...strefy.map((s) => h('option', { value: s })));

  $('#form-profil').addEventListener('submit', async (e) => {
    e.preventDefault();
    const profil = (await db.meta('profil', {})) ?? {};
    const strefa = /** @type {HTMLInputElement} */ ($('#profil-strefa')).value.trim() || 'Europe/Warsaw';
    await db.ustawMeta('profil', {
      ...profil,
      display_name: /** @type {HTMLInputElement} */ ($('#profil-imie')).value.trim() || null,
      timezone: strefa,
    });
    toast('Zapisano profil.');
  });

  for (const r of document.querySelectorAll('input[name="motyw"]')) {
    r.addEventListener('change', async () => {
      const m = wartoscRadia($('#ekran-ustawienia'), 'motyw') ?? 'system';
      document.documentElement.dataset.motyw = m;
      await db.ustawMeta('motyw', m);
    });
  }

  $('#ust-plan').addEventListener('change', async () => {
    const wlaczony = /** @type {HTMLInputElement} */ ($('#ust-plan')).checked;
    await db.ustawMeta('modulPlanu', wlaczony);
    ustawModulPlanu(wlaczony);
    toast(wlaczony ? 'Cele i nawyki włączone.' : 'Cele i nawyki ukryte. Dane zostają, możesz je włączyć w każdej chwili.');
  });

  $('#eksport-json').addEventListener('click', eksportujJSON);
  $('#eksport-csv').addEventListener('click', eksportujCSV);
  $('#import-plik').addEventListener('change', wczytajPlik);

  if (skonfigurowano) {
    // Z kontem na serwerze dane przykładowe trafiłyby na konto, więc ich nie oferujemy.
    $('#dane-demo').hidden = true;
    $('#demo-opis').hidden = true;
    $('#import-opis').textContent = 'Wczytanie kopii zastępuje dane na tym urządzeniu i wysyła je na Twoje konto. Wpisy z serwera, których nie ma w kopii, zostaną.';
    $('#dane-usun').textContent = 'Usuń dane z tego urządzenia';
  }

  dwaDotkniecia(/** @type {HTMLButtonElement} */ ($('#dane-demo')), async () => {
    const d = generujDaneDemo();
    await db.zastapWszystko(d, { tagi: d.tagi });
    toast('Wczytano dane przykładowe (90 dni).');
    location.hash = '#wykresy';
  }, 'Zastąpić moje dane przykładowymi?');

  dwaDotkniecia(/** @type {HTMLButtonElement} */ ($('#dane-usun')), async () => {
    await db.wyczyscWszystko();
    if (skonfigurowano) await wyloguj();
    location.hash = '#dzis';
    location.reload();
  }, skonfigurowano ? 'Niewysłane zmiany przepadną. Usunąć?' : 'Usunąć wszystko z tego urządzenia?');
}

function renderKonto() {
  const kontener = $('#konto-stan');
  const u = biezacyUzytkownik();
  if (!skonfigurowano || !u) {
    kontener.replaceChildren(h('p', { class: 'pusty', text: 'Serwer nie jest skonfigurowany: dane są tylko na tym urządzeniu.' }));
    return;
  }
  const usunSerwer = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny', text: 'Usuń moje dane z serwera' }));
  dwaDotkniecia(usunSerwer, async () => {
    try {
      await usunDaneZSerwera();
      toast('Usunięto Twoje dane z serwera i z tego urządzenia.');
    } catch (e) {
      toast(`Nie udało się usunąć danych: ${/** @type {Error} */ (e).message}`);
    }
  }, 'Tego nie da się cofnąć. Usunąć?');
  kontener.replaceChildren(
    h('p', {}, 'Zalogowano jako ', h('strong', { text: u.email ?? '' }), '.'),
    h('p', { class: 'drobny', text: `Logowanie wymaga hasła. Po ${LIMIT_NIEAKTYWNOSCI_MIN} minutach bez aktywności aplikacja wyloguje Cię automatycznie.` }),
    h('div', { class: 'przyciski' },
      h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Synchronizuj teraz', on: { click: () => synchronizuj() } }),
      h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Wyloguj', on: { click: () => wyloguj('Wylogowano.') } })),
    h('p', { class: 'drobny', text: 'Zapomniane hasło ustawia od nowa administrator w panelu Supabase (Authentication → Users). Samo konto też usuwa administrator.' }),
    usunSerwer,
  );
}

export async function render() {
  /** @type {HTMLInputElement} */ ($('#ust-plan')).checked = (await db.meta('modulPlanu', true)) !== false;
  renderKonto();
  const profil = (await db.meta('profil', {})) ?? {};
  /** @type {HTMLInputElement} */ ($('#profil-imie')).value = profil.display_name ?? '';
  /** @type {HTMLInputElement} */ ($('#profil-strefa')).value = profil.timezone ?? 'Europe/Warsaw';
  const urz = strefaUrzadzenia();
  $('#profil-strefa-uwaga').textContent = (profil.timezone ?? 'Europe/Warsaw') === urz
    ? ''
    : `To urządzenie używa strefy ${urz}. W tej wersji daty dni liczone są według strefy urządzenia.`;
  ustawRadio($('#ekran-ustawienia'), 'motyw', (await db.meta('motyw', 'system')) ?? 'system');

  const tagi = await pobierzTagi();
  $('#ustawienia-tagi').replaceChildren(...(tagi.length ? tagi.map((t) => h('li', {},
    h('span', { class: 'lista__tresc', text: t }),
    h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Usuń', 'aria-label': `Usuń znacznik ${t}`, on: { click: () => usunTag(t) } }))) : [
    h('li', {}, h('span', { class: 'lista__tresc drobny', text: 'Lista jest pusta.' }),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Przywróć domyślne', on: { click: () => db.ustawMeta('tagi', [...DOMYSLNE_TAGI]) } })),
  ]));

  $('#zastrzezenie-data').textContent = profil.disclaimer_accepted_at
    ? `Potwierdzono ${formatPelny(ymd(new Date(profil.disclaimer_accepted_at)))}, ${hhmm(profil.disclaimer_accepted_at)}.`
    : '';
  $('#zgoda-data').textContent = profil.privacy_accepted_at
    ? `Zgoda na przechowywanie danych: ${formatPelny(ymd(new Date(profil.privacy_accepted_at)))}, ${hhmm(profil.privacy_accepted_at)}.`
    : '';
  $('#wersja').textContent = `Wersja aplikacji ${WERSJA_APLIKACJI}. Lista sytuacji alarmowych ${WERSJA_LISTY}${ZWERYFIKOWANO ? '' : ', wersja robocza przed weryfikacją medyczną'}.`;
}

async function zebrane() {
  const { wpisy, epizody, leki, przyjecia, wyniki } = await db.wczytajWszystko();
  return {
    daily_entries: wpisy, symptom_episodes: epizody, medications: leki,
    medication_intakes: przyjecia, lab_results: wyniki,
  };
}

async function eksportujJSON() {
  const dane = await zebrane();
  const meta = { profil: await db.meta('profil', {}), tagi: await pobierzTagi(), motyw: await db.meta('motyw', 'system') };
  pobierzPlik(`dziennik-zdrowia-${ymd()}.json`, JSON.stringify(zbudujEksport(dane, meta), null, 2), 'application/json');
  $('#dane-stan').textContent = 'Pobrano kopię. Przechowuj plik w bezpiecznym miejscu: zawiera dane o zdrowiu.';
}

async function eksportujCSV() {
  const dane = await zebrane();
  // Osobny plik na tabelę; przeglądarka może zapytać o zgodę na pobranie kilku plików.
  for (const [i, t] of TABELE_EKSPORTU.entries()) {
    setTimeout(() => pobierzPlik(`dziennik-zdrowia-${t}-${ymd()}.csv`, doCSV(/** @type {any} */ (dane)[t], KOLUMNY[t]), 'text/csv;charset=utf-8'), i * 400);
  }
  $('#dane-stan').textContent = `Pobieranie ${TABELE_EKSPORTU.length} plików CSV (separator: średnik).`;
}

/** @param {Event} e */
async function wczytajPlik(e) {
  const input = /** @type {HTMLInputElement} */ (e.target);
  const stan = $('#dane-stan');
  const plik = input.files?.[0];
  if (!plik) return;
  let obj;
  try {
    obj = JSON.parse(await plik.text());
  } catch {
    stan.textContent = 'Nie udało się odczytać pliku. Wybierz plik JSON pobrany przyciskiem „Pobierz kopię”.';
    input.value = '';
    return;
  }
  const wynik = sprawdzImport(obj);
  if ('blad' in wynik) { stan.textContent = wynik.blad; input.value = ''; return; }
  const { dane, meta } = wynik;
  const przycisk = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny', text: 'Zastąp dane na tym urządzeniu' }));
  dwaDotkniecia(przycisk, async () => {
    const nowaMeta = {};
    if (Array.isArray(meta.tagi)) Object.assign(nowaMeta, { tagi: meta.tagi });
    if (meta.profil && typeof meta.profil === 'object') {
      const obecny = (await db.meta('profil', {})) ?? {};
      Object.assign(nowaMeta, { profil: { ...obecny, display_name: meta.profil.display_name ?? obecny.display_name ?? null } });
    }
    try {
      await db.zastapWszystko(dane, nowaMeta);
    } catch (e) {
      stan.textContent = `Nie udało się wczytać kopii: ${/** @type {Error|null} */ (e)?.message ?? 'nieznany błąd'}. Dotychczasowe dane bez zmian.`;
      return;
    }
    stan.textContent = 'Wczytano kopię.';
    input.value = '';
  }, 'Na pewno zastąpić?');
  stan.replaceChildren(
    h('span', { text: `Plik zawiera: ${dane.daily_entries.length} wpisów dziennych, ${dane.symptom_episodes.length} dolegliwości, ${dane.medications.length} leków, ${dane.lab_results.length} wyników badań. ` }),
    przycisk);
}
