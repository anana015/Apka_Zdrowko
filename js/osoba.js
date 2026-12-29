// @ts-check
/**
 * „O Tobie” (0.27.0): płeć, rok urodzenia, wzrost, waga i cele — żeby aplikacja lepiej pasowała.
 * Każde pole można pominąć. Dane osobowe w ustawieniach konta (profiles.preferences, synchronizowane),
 * waga w tabeli weight_entries (wykres zmian). Zalecenia snu i wody ze źródłami; BMI tylko do wglądu, bez ocen.
 */
import * as db from './db.js';
import { h, toast, toastCofnij } from './utils.js';
import { ymd } from './obliczenia.js';
import { ustawienia, zapiszTryb, wlaczony, elementZdrowia } from './tryb.js';
import { WSZYSTKIE } from './katalog-nawykow.js';

/** Cele z ankiety i nawyki, które do nich pasują (nazwy z katalogu gotowych nawyków). */
export const CELE = Object.freeze([
  { id: 'sen', nazwa: 'Lepszy sen', ikona: '😴', nawyki: ['Sen przed 23:00', 'Bez telefonu w łóżku'] },
  { id: 'stres', nazwa: 'Mniej stresu', ikona: '🌿', nawyki: ['Medytacja', 'Świeże powietrze', 'Dziennik'] },
  { id: 'ruch', nazwa: 'Więcej ruchu', ikona: '🏃', nawyki: ['Spacer', 'Trening siłowy', 'Joga'] },
  { id: 'jedzenie', nazwa: 'Zdrowsze jedzenie', ikona: '🥗', nawyki: ['Warzywa i owoce', 'Woda', 'Bez słodyczy'] },
  { id: 'czytanie', nazwa: 'Więcej czytania', ikona: '📚', nawyki: ['Czytanie'] },
  { id: 'telefon', nazwa: 'Mniej telefonu', ikona: '📵', nawyki: ['Bez telefonu w łóżku', 'Świeże powietrze'] },
  { id: 'organizacja', nazwa: 'Lepsza organizacja', ikona: '📋', nawyki: ['Planowanie dnia', 'Sprzątanie 15 min'] },
  { id: 'finanse', nazwa: 'Oszczędzanie', ikona: '🐷', nawyki: ['Odkładanie pieniędzy'] },
  { id: 'relacje', nazwa: 'Bliskie relacje', ikona: '💞', nawyki: ['Kontakt z bliskimi'] },
  { id: 'nastroj', nazwa: 'Lepszy nastrój', ikona: '☀️', nawyki: ['Świeże powietrze', 'Spacer'] },
  { id: 'rozwoj', nazwa: 'Nauka i rozwój', ikona: '🎓', nawyki: ['Nauka języka', 'Podcast lub audiobook'] },
  { id: 'nalogi', nazwa: 'Rzucić nałóg', ikona: '🚭', nawyki: ['Bez papierosów', 'Bez alkoholu', 'Bez słodyczy'] },
]);

/** Źródła zaleceń (pokazywane przy podpowiedziach). */
export const ZRODLA = Object.freeze({
  sen: { opis: 'National Sleep Foundation (Hirshkowitz i in., Sleep Health 2015)', url: 'https://doi.org/10.1016/j.sleh.2014.12.010' },
  woda: { opis: 'EFSA, Dietary reference values for water (EFSA Journal 2010)', url: 'https://doi.org/10.2903/j.efsa.2010.1459' },
});

/** Wiek w latach (przybliżony — z samego roku urodzenia). @param {number|null|undefined} rok @param {string} [dzis] */
export const wiek = (rok, dzis = ymd()) => (rok ? Number(dzis.slice(0, 4)) - rok : null);

/**
 * Zalecana liczba godzin snu wg NSF 2015: 14–17 lat 8–10 h, 18–64 lata 7–9 h, 65+ 7–8 h.
 * @param {number|null} w wiek @returns {{ od: number, do: number }|null}
 */
export function zalecanySen(w) {
  if (w == null || w < 14) return null;
  if (w <= 17) return { od: 8, do: 10 };
  if (w <= 64) return { od: 7, do: 9 };
  return { od: 7, do: 8 };
}

/**
 * Picie wg EFSA 2010: wystarczające spożycie wody ogółem 2,0 l (kobiety) i 2,5 l (mężczyźni), z czego ok. 80% z napojów,
 * czyli ok. 1,6 l i 2,0 l. Szklanka = 250 ml. Bez podanej płci: zakres.
 * @param {'k'|'m'|null} plec
 */
export function zalecanePicie(plec) {
  if (plec === 'k') return { litry: 1.6, szklanki: 6.5, opis: 'ok. 1,6 l napojów dziennie (6–7 szklanek)' };
  if (plec === 'm') return { litry: 2.0, szklanki: 8, opis: 'ok. 2 l napojów dziennie (8 szklanek)' };
  return { litry: 1.8, szklanki: 7, opis: '1,6–2 l napojów dziennie (6–8 szklanek)' };
}

/** BMI z dokładnością do 0,1 (bez oceny). @param {number|null|undefined} kg @param {number|null|undefined} cm */
export function bmi(kg, cm) {
  if (!kg || !cm) return null;
  return Math.round((kg / (cm / 100) ** 2) * 10) / 10;
}

const fmt = (/** @type {number} */ x, n = 1) => x.toLocaleString('pl-PL', { maximumFractionDigits: n });

/** Ostatni pomiar wagi. */
export async function ostatniaWaga() {
  const w = (await db.wszystkie('weight_entries')).sort((a, b) => b.measured_on.localeCompare(a.measured_on));
  return w[0] ?? null;
}

/** Zapis wagi (jeden pomiar na dzień — nowszy zastępuje). @param {number} kg @param {string} [data] */
export async function zapiszWage(kg, data = ymd()) {
  const istn = (await db.wszystkie('weight_entries')).find((w) => w.measured_on === data);
  return db.zapisz('weight_entries', { ...(istn ?? {}), measured_on: data, weight_kg: Math.round(kg * 10) / 10 });
}

/**
 * Formularz „O Tobie”.
 * @param {import('./tryb.js').Osoba|null} o @param {number|null} waga
 */
function formularz(o, waga) {
  const rokTeraz = Number(ymd().slice(0, 4));
  const radio = (/** @type {string} */ v, /** @type {string} */ t) => h('label', { class: 'chip' }, h('input', { type: 'radio', name: 'os-plec', value: v, checked: (o?.plec ?? '') === v }), h('span', { text: t }));
  const plec = h('fieldset', { class: 'pole os-plec' }, h('legend', { text: 'Płeć' }),
    h('p', { class: 'drobny', text: 'Dopasuję formy („zrobiłaś / zrobiłeś”) i ukryję to, co Cię nie dotyczy (np. znacznik „okres”).' }),
    h('div', { class: 'chipy' }, radio('k', 'Kobieta'), radio('m', 'Mężczyzna'), radio('', 'Wolę nie mówić')));
  const liczba = (/** @type {string} */ id, /** @type {Record<string, any>} */ a) => /** @type {HTMLInputElement} */ (h('input', { id, type: 'number', inputmode: 'decimal', ...a }));
  const rok = liczba('os-rok', { min: rokTeraz - 110, max: rokTeraz - 13, placeholder: 'np. 1992', value: o?.rokUrodzenia ?? '' });
  const wzrost = liczba('os-wzrost', { min: 100, max: 230, placeholder: 'cm', value: o?.wzrost ?? '' });
  const kg = liczba('os-waga', { min: 25, max: 300, step: 0.1, placeholder: 'kg', value: waga ?? '' });
  const pole = (/** @type {string} */ id, /** @type {string} */ t, /** @type {HTMLElement} */ el, /** @type {string} */ opis = '') =>
    h('div', { class: 'pole' }, h('label', { for: id, text: t }), opis ? h('p', { class: 'drobny', text: opis }) : null, el);
  const cele = new Set(o?.cele ?? []);
  const celeEl = h('fieldset', { class: 'pole' }, h('legend', { text: 'Na czym Ci zależy?' }), h('p', { class: 'drobny', text: 'Zaznacz dowolne. Podpowiem pasujące nawyki na start.' }),
    h('div', { class: 'chipy os-cele' }, ...CELE.map((c) => {
      const p = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox', value: c.id, checked: cele.has(c.id) }));
      p.addEventListener('change', () => (p.checked ? cele.add(c.id) : cele.delete(c.id)));
      return h('label', { class: 'chip' }, p, h('span', { text: `${c.ikona} ${c.nazwa}` }));
    })));
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const el = h('div', { class: 'os-formularz' }, plec,
    h('div', { class: 'pola-2' }, pole('os-rok', 'Rok urodzenia', rok), pole('os-wzrost', 'Wzrost (cm)', wzrost)),
    pole('os-waga', 'Waga (kg)', kg, 'Zapisze się jako pierwszy pomiar do wykresu. BMI zobaczysz tylko w Ustawieniach, bez ocen.'),
    celeEl, blad,
    h('p', { class: 'drobny', text: '🔒 Te dane widzisz tylko Ty. Zapisują się na Twoim koncie, żeby były na każdym urządzeniu. Każde pole możesz pominąć.' }));
  const zakres = (/** @type {HTMLInputElement} */ p, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {string} */ nazwa) => {
    if (!p.value) return null;
    const v = Number(p.value.replace(',', '.'));
    if (!Number.isFinite(v) || v < lo || v > hi) throw new Error(`${nazwa}: podaj wartość od ${lo} do ${hi}.`);
    return v;
  };
  const wartosc = () => {
    try {
      blad.hidden = true;
      const p = /** @type {HTMLInputElement|null} */ (el.querySelector('input[name="os-plec"]:checked'));
      return {
        osoba: { plec: /** @type {'k'|'m'|null} */ (p?.value || null), rokUrodzenia: zakres(rok, rokTeraz - 110, rokTeraz - 13, 'Rok urodzenia'),
          wzrost: zakres(wzrost, 100, 230, 'Wzrost'), cele: [...cele], zapytano: new Date().toISOString() },
        waga: zakres(kg, 25, 300, 'Waga'),
      };
    } catch (e) { blad.textContent = /** @type {Error} */ (e).message; blad.hidden = false; return null; }
  };
  return { el, wartosc };
}

/** Propozycje nawyków do celów (tylko tych, których jeszcze nie ma). @param {string[]} cele @param {any[]} nawyki */
export function propozycjeNawykow(cele, nawyki) {
  const masz = new Set(nawyki.map((n) => n.name.toLowerCase()));
  const nazwy = [...new Set(CELE.filter((c) => cele.includes(c.id)).flatMap((c) => c.nawyki))].filter((n) => !masz.has(n.toLowerCase()));
  return nazwy.map((n) => WSZYSTKIE.find((s) => s.name === n)).filter(Boolean).slice(0, 6);
}

/**
 * Okno „O Tobie” (pierwsze uruchomienie, raz po aktualizacji do 0.27 albo z Ustawień).
 * @param {{ pierwszyRaz?: boolean }} [o] @returns {Promise<boolean>} czy zapisano
 */
export async function oknoOsoby({ pierwszyRaz = false } = {}) {
  const ost = await ostatniaWaga();
  const f = formularz(ustawienia().osoba, ost ? Number(ost.weight_kg) : null);
  return new Promise((rozwiaz) => {
    const zapisz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-glowny', text: 'Zapisz' }));
    const pomin = h('button', { type: 'button', class: 'btn btn-drugorzedny', text: pierwszyRaz ? 'Pomiń' : 'Anuluj' });
    const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog dialog--osoba', 'aria-labelledby': 'os-tytul' },
      h('div', { class: 'dialog__tresc' },
        h('p', { class: 'start__nad', text: pierwszyRaz ? 'Kilka pytań' : 'Ustawienia' }), h('h2', { id: 'os-tytul', text: 'O Tobie' }),
        h('p', { class: 'drobny', text: 'Dzięki temu aplikacja lepiej do Ciebie pasuje: formy zwracania się, zalecenia snu i picia, podpowiedzi nawyków.' }),
        f.el, h('div', { class: 'dialog__stopka' }, pomin, zapisz))));
    const koniec = (/** @type {boolean} */ wynik) => { d.close(); d.remove(); rozwiaz(wynik); };
    pomin.addEventListener('click', async () => {
      if (pierwszyRaz) await zapiszTryb({ osoba: { ...(ustawienia().osoba ?? { plec: null, rokUrodzenia: null, wzrost: null, cele: [] }), zapytano: new Date().toISOString() } });
      koniec(false);
    });
    d.addEventListener('cancel', (e) => { e.preventDefault(); pomin.click(); });
    zapisz.addEventListener('click', async () => {
      const w = f.wartosc();
      if (!w) return;
      zapisz.disabled = true;
      await zapiszTryb({ osoba: w.osoba });
      if (w.waga && (!ost || Number(ost.weight_kg) !== w.waga)) await zapiszWage(w.waga);
      d.close(); d.remove();
      // Najpierw propozycje nawyków, dopiero potem kolejne okna (np. wybór roślinki).
      if (wlaczony('nawyki') && w.osoba.cele.length) await zaproponujNawyki(w.osoba.cele);
      else if (!pierwszyRaz) toast('Zapisano.');
      rozwiaz(true);
    });
    document.body.append(d);
    d.showModal();
  });
}

/** Okno z nawykami pasującymi do celów; zaznaczone dodają się jednym przyciskiem. @param {string[]} cele */
async function zaproponujNawyki(cele) {
  const lista = propozycjeNawykow(cele, await db.wszystkie('habits'));
  if (!lista.length) { toast('Zapisano.'); return; }
  const { scenaNawyku, rodzajSceny } = await import('./sceny-nawykow.js');
  const wybrane = new Set(lista.slice(0, 3).map((s) => s?.name));
  return new Promise((rozwiaz) => {
    const dodaj = h('button', { type: 'button', class: 'btn btn-glowny', text: 'Dodaj zaznaczone' });
    const nie = h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Nie teraz' });
    const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog dialog--propozycje', 'aria-labelledby': 'prop-tytul' },
      h('div', { class: 'dialog__tresc' }, h('h2', { id: 'prop-tytul', text: 'Nawyki na start' }),
        h('p', { class: 'drobny', text: 'Pasują do tego, na czym Ci zależy. Lepiej zacząć od 1–3 niż od wszystkich naraz. Cel i częstotliwość zmienisz później.' }),
        h('ul', { class: 'propozycje' }, ...lista.map((sz) => {
          const s = /** @type {import('./katalog-nawykow.js').Szablon} */ (sz);
          const p = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox', checked: wybrane.has(s.name) }));
          p.addEventListener('change', () => (p.checked ? wybrane.add(s.name) : wybrane.delete(s.name)));
          return h('li', {}, h('label', { class: 'propozycja' }, p, s.special === 'water' ? h('span', { class: 'gotowy__emoji', 'aria-hidden': 'true', text: '💧' }) : scenaNawyku(rodzajSceny(s), 1),
            h('span', { text: s.name })));
        })),
        h('div', { class: 'dialog__stopka' }, nie, dodaj))));
    const koniec = () => { d.close(); d.remove(); rozwiaz(undefined); };
    nie.addEventListener('click', koniec);
    d.addEventListener('cancel', koniec);
    dodaj.addEventListener('click', async () => {
      const dzis = ymd();
      let i = (await db.wszystkie('habits')).length;
      const osoba = ustawienia().osoba;
      for (const sz of lista) {
        if (!sz || !wybrane.has(sz.name)) continue;
        const cel = sz.special === 'water' ? Math.round(zalecanePicie(osoba?.plec ?? null).szklanki) : sz.target;
        await db.zapisz('habits', { frequency: { type: 'daily' }, ...sz, target: cel ?? 1, active: true, start_date: dzis, sort: i++ });
      }
      koniec();
      toast(`Dodano nawyki: ${wybrane.size}. Znajdziesz je na ekranie Dziś.`);
    });
    document.body.append(d);
    d.showModal();
  });
}

/** Podsumowanie w Ustawieniach: dane, zalecenia ze źródłami, BMI. @param {HTMLElement} kontener */
export async function renderOsoba(kontener) {
  const o = ustawienia().osoba;
  const ost = await ostatniaWaga();
  const w = wiek(o?.rokUrodzenia);
  const sen = zalecanySen(w);
  const picie = zalecanePicie(o?.plec ?? null);
  const b = bmi(ost ? Number(ost.weight_kg) : null, o?.wzrost);
  const wiersz = (/** @type {string} */ k, /** @type {any} */ v) => h('div', { class: 'os-wiersz' }, h('dt', { text: k }), h('dd', {}, v));
  const zrodlo = (/** @type {{ opis: string, url: string }} */ z) => h('a', { href: z.url, target: '_blank', rel: 'noopener', class: 'link drobny', text: z.opis });
  kontener.replaceChildren(
    h('dl', { class: 'os-dane' },
      wiersz('Płeć', o?.plec === 'k' ? 'kobieta' : o?.plec === 'm' ? 'mężczyzna' : '—'),
      wiersz('Wiek', w != null ? `ok. ${w} lat` : '—'),
      wiersz('Wzrost', o?.wzrost ? `${o.wzrost} cm` : '—'),
      wiersz('Waga', ost ? `${fmt(Number(ost.weight_kg))} kg (${ost.measured_on.split('-').reverse().join('.')})` : '—'),
      wiersz('BMI', b != null ? fmt(b) : '—'),
      wiersz('Na czym Ci zależy', o?.cele?.length ? o.cele.map((id) => CELE.find((c) => c.id === id)?.nazwa).filter(Boolean).join(', ') : '—')),
    h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: o?.zapytano ? 'Zmień dane' : 'Uzupełnij', on: { click: async () => { if (await oknoOsoby()) renderOsoba(kontener); } } }),
    h('h3', { class: 'os-podtytul', text: 'Zalecenia dla Ciebie' }),
    h('ul', { class: 'os-zalecenia' },
      h('li', {}, h('strong', { text: 'Sen: ' }), sen ? `${sen.od}–${sen.do} h na dobę` : 'podaj rok urodzenia, żeby zobaczyć zalecenie dla Twojego wieku', h('br'), zrodlo(ZRODLA.sen)),
      h('li', {}, h('strong', { text: 'Picie: ' }), picie.opis, ' — więcej przy upale i wysiłku', h('br'), zrodlo(ZRODLA.woda))),
    h('p', { class: 'drobny', text: 'To zalecenia dla zdrowych dorosłych, nie porada lekarska. BMI to tylko liczba z wagi i wzrostu — nie mówi o składzie ciała.' }),
  );
}

/** Sekcja „Masa ciała” na ekranie Wykresy: szybki wpis, wykres i ostatnie pomiary. @param {HTMLElement} kontener @param {(w: any[], szer: number) => Element} wykres */
export async function renderWaga(kontener, wykres) {
  if (!elementZdrowia('waga')) { kontener.replaceChildren(); return; }
  const wpisy = (await db.wszystkie('weight_entries')).sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const pole = /** @type {HTMLInputElement} */ (h('input', { id: 'waga-kg', type: 'number', inputmode: 'decimal', min: 25, max: 300, step: 0.1, placeholder: 'kg' }));
  const data = /** @type {HTMLInputElement} */ (h('input', { id: 'waga-data', type: 'date', value: ymd(), max: ymd() }));
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const form = h('form', { class: 'waga-form', on: { submit: async (/** @type {Event} */ e) => {
    e.preventDefault();
    const kg = Number(pole.value.replace(',', '.'));
    if (!Number.isFinite(kg) || kg < 25 || kg > 300) { blad.textContent = 'Podaj wagę od 25 do 300 kg.'; blad.hidden = false; return; }
    await zapiszWage(kg, data.value || ymd());
    toast('Zapisano pomiar.');
    renderWaga(kontener, wykres);
  } } },
  h('div', { class: 'pole' }, h('label', { for: 'waga-kg', text: 'Waga (kg)' }), pole),
  h('div', { class: 'pole' }, h('label', { for: 'waga-data', text: 'Dzień' }), data),
  h('button', { type: 'submit', class: 'btn btn-glowny btn-maly', text: 'Zapisz' }));
  const ost = wpisy.at(-1), pierwszy = wpisy[0];
  const zmiana = ost && pierwszy && ost !== pierwszy ? Number(ost.weight_kg) - Number(pierwszy.weight_kg) : null;
  const podsum = ost ? h('p', { class: 'drobny', text: `Ostatnio ${fmt(Number(ost.weight_kg))} kg (${ost.measured_on.split('-').reverse().join('.')})${zmiana != null ? ` · od pierwszego pomiaru ${zmiana > 0 ? '+' : zmiana < 0 ? '−' : ''}${fmt(Math.abs(zmiana))} kg` : ''} · pomiarów: ${wpisy.length}` })
    : h('p', { class: 'drobny', text: 'Wpisuj wagę co jakiś czas (np. raz w tygodniu, rano). Pojawi się tu wykres zmian.' });
  const lista = wpisy.length ? h('details', { class: 'rozwijane' }, h('summary', { text: 'Pomiary' }),
    h('ul', { class: 'waga-lista' }, ...[...wpisy].reverse().slice(0, 30).map((w) => h('li', {},
      h('span', { text: `${w.measured_on.split('-').reverse().join('.')}: ${fmt(Number(w.weight_kg))} kg` }),
      h('button', { type: 'button', class: 'link drobny', text: 'Usuń', 'aria-label': `Usuń pomiar z ${w.measured_on}`, on: { click: async () => {
        const przywroc = await db.usunZCofnieciem([['weight_entries', w.id]]);
        renderWaga(kontener, wykres);
        toastCofnij('Usunięto pomiar.', przywroc, { poCofnieciu: () => renderWaga(kontener, wykres) });
      } } }))))) : null;
  kontener.replaceChildren(form, blad, podsum);
  if (wpisy.length) kontener.append(h('div', { class: 'wykres' }, wykres(wpisy, kontener.clientWidth || 640)));
  if (lista) kontener.append(lista);
}
