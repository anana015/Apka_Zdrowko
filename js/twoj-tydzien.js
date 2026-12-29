// @ts-check
/**
 * „Twój tydzień” (0.26.0): krótkie podsumowanie tygodnia (poniedziałek–niedziela) w kartach, jak „Twój rok”.
 * Na ekranie Dziś karta pojawia się w niedzielę i w poniedziałek (wtedy o tygodniu, który się skończył);
 * z ekranu Tydzień można je otworzyć dla każdego tygodnia.
 */
import * as db from './db.js';
import { h } from './utils.js';
import { ymd, snuZWpisu } from './obliczenia.js';
import { obliczXP, wartosciNawyku, zaplanowany, odpuszczone, seria } from './postepy.js';
import { wlaczony, elementZdrowia } from './tryb.js';
import { hashuj } from './ksiega.js';
import { otworzKarty, tys, odm } from './twoj-rok.js';

const MIES = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
/** @param {string} d @param {number} n */
const przesun = (d, n) => { const [r, m, dz] = d.split('-').map(Number); return ymd(new Date(r, m - 1, dz + n)); };
/** @param {string} d */
const dzienTyg = (d) => { const [r, m, dz] = d.split('-').map(Number); return new Date(r, m - 1, dz).getDay(); };
/** Poniedziałek tygodnia z dniem d. @param {string} d */
export const poniedzialek = (d) => przesun(d, -((dzienTyg(d) + 6) % 7));

/** „21–27 gru” albo „29 gru – 4 sty”. @param {string} pon */
export function zakresTygodnia(pon) {
  const nd = przesun(pon, 6);
  const [, m1, d1] = pon.split('-').map(Number), [, m2, d2] = nd.split('-').map(Number);
  return m1 === m2 ? `${d1}–${d2} ${MIES[m2 - 1]}` : `${d1} ${MIES[m1 - 1]} – ${d2} ${MIES[m2 - 1]}`;
}

/** Tydzień karty na Dziś: w niedzielę bieżący, w poniedziałek poprzedni, w inne dni żaden. @param {string} [dzis] */
export function tydzienNaDzis(dzis = ymd()) {
  const dt = dzienTyg(dzis);
  if (dt === 0) return poniedzialek(dzis);
  if (dt === 1) return przesun(dzis, -7);
  return null;
}

const fmt1 = (/** @type {number} */ x) => x.toFixed(1).replace('.', ',');
const sr = (/** @type {number[]} */ a) => a.reduce((x, y) => x + y, 0) / a.length;
const codzienny = (/** @type {any} */ n) => (n.frequency?.type ?? 'daily') !== 'weekly';

/**
 * Karty tygodnia z danych (bez dostępu do bazy — do testów).
 * @param {any} p dane z wczytajPostepy @param {string} pon poniedziałek @param {{ imie?: string, dzis?: string }} [o]
 * @returns {import('./twoj-rok.js').Karta[]}
 */
export function kartyTygodniaZ(p, pon, { imie = '', dzis = ymd() } = {}) {
  const nd = przesun(pon, 6);
  const koniec = nd < dzis ? nd : dzis;
  const wTyg = (/** @type {any} */ d) => { const s = String(d ?? '').slice(0, 10); return s >= pon && s <= nd; };
  const dataZ = (/** @type {any} */ t) => (t ? ymd(new Date(t)) : '');
  /** @type {import('./twoj-rok.js').Karta[]} */ const karty = [];
  karty.push({ id: 'start', motyw: 'lawenda', nad: 'Podsumowanie tygodnia', tytul: `Twój tydzień${imie ? `, ${imie}` : ''}`, linie: [zakresTygodnia(pon), 'Krótko: co się udało w tych siedmiu dniach.'] });

  if (wlaczony('nawyki')) {
    const aktywne = p.nawyki.filter((/** @type {any} */ n) => n.active !== false && codzienny(n));
    const dane = aktywne.map((/** @type {any} */ n) => ({ n, w: wartosciNawyku(p.logi, n.id), odp: odpuszczone(p.logi, n.id) }));
    let plan = 0, zrob = 0, pelne = 0;
    /** @type {{ n: any, z: number, pl: number }[]} */ const wyniki = dane.map(() => ({ n: null, z: 0, pl: 0 }));
    for (let d = pon; d <= koniec; d = przesun(d, 1)) {
      let naDzis = 0, zrobDzis = 0;
      dane.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
        if (!zaplanowany(x.n, d) || x.odp.has(d)) return;
        naDzis++; wyniki[i].n = x.n; wyniki[i].pl++;
        if ((x.w.get(d) ?? 0) >= Number(x.n.target ?? 1)) { zrobDzis++; wyniki[i].z++; }
      });
      plan += naDzis; zrob += zrobDzis;
      if (naDzis && zrobDzis === naDzis) pelne++;
    }
    if (plan) {
      const naj = wyniki.filter((x) => x.pl).sort((a, b) => b.z / b.pl - a.z / a.pl || b.z - a.z)[0];
      const serie = dane.map((/** @type {any} */ x) => ({ n: x.n, s: seria(x.n, x.w, koniec, x.odp) })).sort((/** @type {any} */ a, /** @type {any} */ b) => b.s - a.s);
      karty.push({ id: 'nawyki', motyw: 'ogrod', nad: 'Nawyki', tytul: 'Wykonane nawyki', duza: `${Math.round((zrob / plan) * 100)}%`, podpis: `${zrob} z ${plan}`,
        linie: [pelne ? `${pelne} ${odm(pelne, ['dzień', 'dni', 'dni'])} ze wszystkim zrobionym` : '', naj?.z ? `Najlepiej: ${naj.n.name} (${naj.z}/${naj.pl})` : '',
          serie[0]?.s >= 3 ? `Najdłuższa seria: ${serie[0].s} — ${serie[0].n.name}` : ''].filter(Boolean) });
    }
  }

  const zadania = wlaczony('tydzien') ? p.zadania.filter((/** @type {any} */ z) => z.done_at && wTyg(dataZ(z.done_at))) : [];
  const kamienie = wlaczony('cele') ? p.kamienie.filter((/** @type {any} */ k) => k.done_at && wTyg(dataZ(k.done_at))) : [];
  if (zadania.length || kamienie.length) {
    const glowne = zadania.length ? zadania : kamienie;
    karty.push({ id: 'zadania', motyw: 'zloto', nad: 'Zadania i cele', tytul: zadania.length ? 'Zrobione zadania' : 'Kamienie milowe', duza: String(glowne.length),
      podpis: zadania.length ? odm(zadania.length, ['zadanie', 'zadania', 'zadań']) : odm(kamienie.length, ['kamień milowy', 'kamienie milowe', 'kamieni milowych']),
      linie: [...glowne.slice(0, 3).map((/** @type {any} */ x) => `✓ ${x.title}`),
        zadania.length && kamienie.length ? `I ${kamienie.length} ${odm(kamienie.length, ['kamień milowy', 'kamienie milowe', 'kamieni milowych'])}` : ''].filter(Boolean) });
  }

  if (wlaczony('ksiazki')) {
    const skonczone = p.ksiazki.filter((/** @type {any} */ k) => k.status === 'done' && wTyg(k.finished_on));
    const cytaty = (p.cytaty ?? []).filter((/** @type {any} */ c) => wTyg(dataZ(c.created_at)));
    const czytane = p.ksiazki.filter((/** @type {any} */ k) => k.status === 'reading');
    if (skonczone.length || cytaty.length) {
      karty.push({ id: 'ksiazki', motyw: 'drewno', nad: 'Książki', tytul: skonczone.length ? 'Skończone w tym tygodniu' : 'Zapisane cytaty', duza: String(skonczone.length || cytaty.length),
        podpis: skonczone.length ? odm(skonczone.length, ['książka', 'książki', 'książek']) : odm(cytaty.length, ['cytat', 'cytaty', 'cytatów']),
        linie: [...skonczone.slice(0, 3).map((/** @type {any} */ k) => `📖 ${k.title}`), skonczone.length && cytaty.length ? `${cytaty.length} ${odm(cytaty.length, ['zapisany cytat', 'zapisane cytaty', 'zapisanych cytatów'])}` : '',
          czytane[0] ? `Teraz czytasz: ${czytane[0].title}` : ''].filter(Boolean) });
    }
  }

  if (wlaczony('wdziecznosc')) {
    const wpisy = (p.wdziecznosc ?? []).filter((/** @type {any} */ g) => wTyg(g.entry_date) && (g.items ?? []).length);
    if (wpisy.length) {
      const g = wpisy[hashuj(`tydz:${pon}`) % wpisy.length];
      karty.push({ id: 'wdziecznosc', motyw: 'papier', nad: `Wdzięczność · ${wpisy.length} ${odm(wpisy.length, ['dzień', 'dni', 'dni'])}`, tytul: g.items[0], cytat: true, linie: [] });
    }
  }

  if (wlaczony('zdrowie')) {
    const wpisy = p.wpisy.filter((/** @type {any} */ w) => wTyg(w.entry_date));
    if (wpisy.length) {
      const sam = elementZdrowia('samopoczucie');
      const sen = elementZdrowia('sen') ? wpisy.map((/** @type {any} */ w) => snuZWpisu(w)).filter((/** @type {any} */ x) => x != null && x > 0).map(Number) : [];
      const nastroj = sam ? wpisy.filter((/** @type {any} */ w) => w.mood != null).map((/** @type {any} */ w) => Number(w.mood)) : [];
      const energia = sam ? wpisy.filter((/** @type {any} */ w) => w.energy != null).map((/** @type {any} */ w) => Number(w.energy)) : [];
      const najlepszy = sam ? wpisy.filter((/** @type {any} */ w) => w.mood != null).sort((/** @type {any} */ a, /** @type {any} */ b) => b.mood - a.mood)[0] : null;
      const dni = Math.min(7, Math.round((Date.parse(koniec) - Date.parse(pon)) / 864e5) + 1);
      karty.push({ id: 'zdrowie', motyw: 'mieta', nad: 'Zdrowie · tylko dla Ciebie', tytul: 'Wpisy dnia', duza: String(wpisy.length), podpis: `z ${dni} ${odm(dni, ['dnia', 'dni', 'dni'])}`, prywatna: true,
        linie: [sen.length ? `Średnio ${fmt1(sr(sen))} h snu` : '', nastroj.length ? `Średni nastrój ${fmt1(sr(nastroj))} / 5` : '', energia.length ? `Średnia energia ${fmt1(sr(energia))} / 5` : '',
          najlepszy && najlepszy.mood >= 4 ? `Najlepszy dzień: ${DNI[dzienTyg(najlepszy.entry_date)]}` : ''].filter(Boolean) });
    }
  }

  if (!['nawyki', 'tydzien', 'cele', 'ksiazki', 'kolo', 'tablica', 'wdziecznosc'].every((id) => !wlaczony(id))) {
    let xp = 0;
    for (let d = pon; d <= koniec; d = przesun(d, 1)) xp += obliczXP(p, d).wDniu;
    if (xp > 0) karty.push({ id: 'xp', motyw: 'noc', nad: 'Punkty', tytul: 'Zdobyte w tym tygodniu', duza: `+${tys(xp)}`, podpis: 'XP', linie: [] });
  }

  const cos = karty.length > 1;
  karty.push({ id: 'koniec', motyw: 'lawenda', nad: 'Następny tydzień', tytul: cos ? 'Dobra robota. Odpocznij i ruszaj dalej' : 'Nowy tydzień, nowy start',
    linie: [cos ? 'Wybierz jedną rzecz, na której skupisz się w kolejnym tygodniu.' : 'W tym tygodniu nie było jeszcze wpisów — następny może być Twój.'] });
  return karty;
}

/** Otwiera „Twój tydzień”. @param {string} pon */
export async function otworzTwojTydzien(pon) {
  const p = await db.wczytajPostepy();
  const profil = (await db.meta('profil', {})) ?? {};
  otworzKarty({ tytul: `Twój tydzień · ${zakresTygodnia(pon)}`, karty: kartyTygodniaZ(p, pon, { imie: profil.display_name ?? '' }),
    stopka: `Mój rok · ${zakresTygodnia(pon)} ${pon.slice(0, 4)}`, plik: `moj-tydzien-${pon}` });
}

/** Przycisk-karta „Twój tydzień”. @param {string} pon @param {{ onUkryj?: () => void }} [o] */
export function przyciskTwojTydzien(pon, { onUkryj } = {}) {
  return h('div', { class: 'twoj-tydzien-wejscie' },
    h('button', { type: 'button', class: 'twoj-rok-wejscie twoj-rok-wejscie--tydzien', on: { click: () => otworzTwojTydzien(pon) } },
      h('span', { class: 'twoj-rok-wejscie__ikona', 'aria-hidden': 'true', text: '🗓' }),
      h('span', {}, h('strong', { text: 'Twój tydzień' }), h('span', { class: 'drobny', text: `${zakresTygodnia(pon)} · podsumowanie w kartach` })),
      h('span', { 'aria-hidden': 'true', text: '›' })),
    onUkryj ? h('button', { type: 'button', class: 'link drobny twoj-tydzien-wejscie__ukryj', text: 'Ukryj na ten tydzień', on: { click: onUkryj } }) : null);
}

/** Karta na ekranie Dziś (niedziela, poniedziałek), dopóki jej nie ukryjesz. @param {HTMLElement} kontener @param {string} data */
export async function renderTydzienNaDzis(kontener, data) {
  const pon = data === ymd() ? tydzienNaDzis(data) : null;
  if (!pon || (await db.meta('tydzienUkryty', '')) === pon) { kontener.replaceChildren(); return; }
  kontener.replaceChildren(przyciskTwojTydzien(pon, { onUkryj: async () => { await db.ustawMeta('tydzienUkryty', pon); kontener.replaceChildren(); } }));
}
