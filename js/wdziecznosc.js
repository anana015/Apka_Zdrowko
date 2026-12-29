// @ts-check
/**
 * Dziennik wdzięczności (0.25.0): codziennie do 3 rzeczy. Gdy brak weny — pytanie pomocnicze (inne każdego dnia,
 * można losować dalej). Zapis sam, po chwili od wpisania. Wcześniejsze dni w rozwijanej liście.
 */
import * as db from './db.js';
import { h } from './utils.js';
import { idWpisu } from './postepy.js';
import { hashuj } from './ksiega.js';

export const PYTANIA = Object.freeze([
  'Kto dziś sprawił, że uśmiechnęłaś się choć na chwilę?', 'Jaka mała rzecz poszła dziś lepiej, niż się spodziewałaś?', 'Co dobrego zjadłaś albo wypiłaś?',
  'Za jaką część swojego ciała jesteś dziś wdzięczna?', 'Jaki dźwięk, zapach albo widok dziś Cię ucieszył?', 'Komu chciałabyś dziś podziękować i za co?',
  'Co w Twoim domu sprawia, że czujesz się dobrze?', 'Czego nauczyłaś się dziś albo w tym tygodniu?', 'Jaka rozmowa była dziś miła?',
  'Co udało Ci się dziś zrobić, choćby drobnego?', 'Z czego jesteś dumna z ostatnich dni?', 'Jaka rzecz, którą masz, ułatwia Ci życie?',
  'Kto w Twoim życiu zawsze może na Ciebie liczyć, a Ty na niego?', 'Jaki moment dnia był najspokojniejszy?', 'Co Cię dziś rozśmieszyło?',
  'Jaka książka, film albo piosenka ostatnio Ci pomogła?', 'Za jaką pogodę albo porę roku jesteś wdzięczna?', 'Jakie wspomnienie dziś wróciło i było miłe?',
  'Jaką trudność już masz za sobą?', 'Co w Twojej pracy albo nauce dziś się udało?', 'Kto ostatnio Ci pomógł?',
  'Jaki przyjemny drobiazg zrobiłaś dziś dla siebie?', 'Czego nie musiałaś się dziś obawiać?', 'Za jakie miejsce w okolicy jesteś wdzięczna?',
]);

/** Id wpisu dnia: to samo na każdym urządzeniu (jeden wpis na dzień). @param {string} data */
export const idWdziecznosci = (data) => idWpisu('a7a7170de000000000000000', data);

/** Pytanie dnia (to samo przez cały dzień, „↻” losuje kolejne). @param {string} data @param {number} [przesuniecie] */
export const pytanieDnia = (data, przesuniecie = 0) => PYTANIA[(hashuj(`wdz:${data}`) + przesuniecie) % PYTANIA.length];

let zapisCzas = 0;

/**
 * Sekcja na ekranie Dziś.
 * @param {HTMLElement} kontener @param {string} data
 */
export async function renderWdziecznosc(kontener, data) {
  const wszystkie = (await db.wszystkie('gratitude_entries')).sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const wpis = wszystkie.find((w) => w.entry_date === data);
  let przes = 0;
  const pola = [0, 1, 2].map((i) => {
    const p = /** @type {HTMLInputElement} */ (h('input', { type: 'text', id: `wdz-${i}`, maxlength: 300, autocomplete: 'off', enterkeyhint: i < 2 ? 'next' : 'done', 'aria-label': `Wdzięczność ${i + 1}` }));
    p.value = wpis?.items?.[i] ?? '';
    p.placeholder = ['Jestem wdzięczna za…', 'I jeszcze za…', 'I za…'][i];
    p.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); (i < 2 ? pola[i + 1] : p).focus(); if (i === 2) p.blur(); } });
    return p;
  });
  const stan = h('span', { class: 'wdz__stan drobny', role: 'status' });
  const pytanie = h('p', { class: 'wdz__pytanie' });
  const pokazPytanie = () => { pytanie.textContent = `💡 ${pytanieDnia(data, przes)}`; };
  const zapisz = async () => {
    const items = pola.map((p) => p.value.trim().slice(0, 300));
    const pelne = items.filter(Boolean);
    const stary = await db.pobierz('gratitude_entries', idWdziecznosci(data));
    if (!pelne.length && !stary) return;
    if (stary && JSON.stringify(stary.items ?? []) === JSON.stringify(pelne)) return;
    if (!pelne.length) { await db.usun('gratitude_entries', idWdziecznosci(data)); stan.textContent = 'Usunięto wpis.'; return; }
    await db.zapisz('gratitude_entries', { ...(stary ?? {}), id: idWdziecznosci(data), entry_date: data, items: pelne, prompt: przes || !stary ? pytanieDnia(data, przes) : stary.prompt ?? null });
    stan.textContent = 'Zapisano ✓';
  };
  for (const p of pola) {
    p.addEventListener('input', () => { stan.textContent = ''; clearTimeout(zapisCzas); zapisCzas = window.setTimeout(zapisz, 900); });
    p.addEventListener('blur', () => { clearTimeout(zapisCzas); zapisz(); });
  }
  pokazPytanie();
  const wczesniej = wszystkie.filter((w) => w.entry_date < data).slice(0, 30);
  const fmt = (/** @type {string} */ d) => new Date(`${d}T12:00`).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'long' });
  kontener.replaceChildren(
    pytanie,
    h('div', { class: 'wdz__pytanie-przyciski' }, h('button', { type: 'button', class: 'link', text: '↻ Inne pytanie', on: { click: () => { przes++; pokazPytanie(); } } })),
    h('ol', { class: 'wdz__lista' }, ...pola.map((p) => h('li', {}, p))),
    stan,
    wczesniej.length ? h('details', { class: 'rozwijane wdz__historia' }, h('summary', { text: `Wcześniejsze dni (${wczesniej.length})` }),
      h('ul', { class: 'wdz__dni' }, ...wczesniej.map((w) => h('li', {}, h('strong', { text: fmt(w.entry_date) }), h('ul', {}, ...(w.items ?? []).map((x) => h('li', { text: x }))))))) : null);
}
