// @ts-check
/**
 * Wyszukiwarka (0.25.0): jedno pole dla książek, cytatów, Dziennika wdzięczności, notatek dnia, nawyków,
 * celów i kamieni milowych, zadań, tablicy marzeń i leków. Bez względu na wielkość liter i polskie znaki.
 * Szuka tylko w działach włączonych w „Co śledzę”. Wszystko dzieje się na urządzeniu.
 */
import * as db from './db.js';
import { $, h } from './utils.js';
import { wlaczony, elementZdrowia } from './tryb.js';

/** Tekst do porównań: małe litery, bez polskich znaków. @param {any} t */
export const normalizuj = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');

/**
 * @typedef {{ grupa: string, tytul: string, opis?: string, data?: string, idz: () => void }} Wynik
 */

const dataPl = (/** @type {string} */ d) => new Date(`${String(d).slice(0, 10)}T12:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

/** Fragment tekstu wokół trafienia. @param {string} tekst @param {string} q */
function fragment(tekst, q) {
  const t = String(tekst ?? '');
  const i = normalizuj(t).indexOf(q);
  if (i < 0 || t.length <= 110) return t.slice(0, 110);
  const od = Math.max(0, i - 40);
  return `${od ? '…' : ''}${t.slice(od, od + 110).trim()}…`;
}

/** Przejście do ekranu i (opcjonalnie) otwarcie elementu po narysowaniu. @param {string} hash @param {() => void} [potem] */
function przejdz(hash, potem) {
  location.hash = hash;
  if (potem) setTimeout(potem, 450);
}

/**
 * Wyszukiwanie (frazy oddzielone spacją muszą wystąpić wszystkie).
 * @param {string} zapytanie @returns {Promise<Wynik[]>}
 */
export async function szukaj(zapytanie) {
  const slowa = normalizuj(zapytanie).split(/\s+/).filter((x) => x.length >= 2);
  if (!slowa.length) return [];
  const pasuje = (/** @type {any[]} */ ...pola) => { const t = normalizuj(pola.filter(Boolean).join(' ')); return slowa.every((s) => t.includes(s)); };
  const q = slowa[0];
  /** @type {Wynik[]} */ const w = [];
  const [ksiazki, cytaty, wdz, wpisy, nawyki, cele, kamienie, zadania, tablica, leki] = await Promise.all(
    ['books', 'book_quotes', 'gratitude_entries', 'daily_entries', 'habits', 'goals', 'milestones', 'tasks', 'vision_items', 'medications'].map((t) => db.wszystkie(/** @type {any} */ (t)).catch(() => [])));
  const poId = new Map(ksiazki.map((k) => [k.id, k]));
  if (wlaczony('ksiazki')) {
    for (const k of ksiazki) if (pasuje(k.title, k.author, k.series, k.genre, k.note, k.description)) w.push({ grupa: 'Książki', tytul: k.title, opis: [k.author, k.series, pasuje(k.title, k.author) ? '' : fragment(k.note || k.description, q)].filter(Boolean).join(' · '),
      idz: () => przejdz('#ksiazki', () => import('./ksiazki.js').then((m) => m.otworzKsiazke(k))) });
    for (const c of cytaty) if (poId.has(c.book_id) && pasuje(c.body, c.comment)) { const k = poId.get(c.book_id); w.push({ grupa: 'Cytaty', tytul: `„${fragment(c.body, q)}”`, opis: `${k.title}${c.page ? `, s. ${c.page}` : ''}`,
      idz: () => przejdz('#ksiazki', () => import('./cytaty.js').then((m) => m.otworzCytat(k, c))) }); }
  }
  if (wlaczony('wdziecznosc')) for (const g of wdz) if (pasuje(...(g.items ?? []))) w.push({ grupa: 'Dziennik wdzięczności', tytul: fragment((g.items ?? []).find((/** @type {string} */ x) => normalizuj(x).includes(q)) ?? g.items?.[0], q), data: g.entry_date, idz: () => przejdz(`#dzis?data=${g.entry_date}`) });
  if (elementZdrowia('znaczniki')) for (const e of wpisy) if (e.note && pasuje(e.note)) w.push({ grupa: 'Notatki dnia', tytul: fragment(e.note, q), data: e.entry_date, idz: () => przejdz(`#dzis?data=${e.entry_date}`) });
  if (wlaczony('nawyki')) for (const n of nawyki) if (pasuje(n.name, n.unit)) w.push({ grupa: 'Nawyki', tytul: `${n.icon ?? ''} ${n.name}`.trim(), opis: n.active === false ? 'zarchiwizowany' : '', idz: () => przejdz('#nawyki', () => import('./nawyki.js').then((m) => m.otworzEdycje(n))) });
  if (wlaczony('cele')) {
    for (const c of cele) if (pasuje(c.title, c.why, c.note)) w.push({ grupa: 'Cele', tytul: c.title, opis: String(c.year ?? ''), idz: () => przejdz('#rok', () => import('./rok.js').then((m) => m.otworzCel(c))) });
    const celId = new Map(cele.map((c) => [c.id, c]));
    for (const k of kamienie) if (pasuje(k.title)) w.push({ grupa: 'Kamienie milowe', tytul: k.title, opis: celId.get(k.goal_id)?.title ?? '', idz: () => przejdz('#rok') });
  }
  if (wlaczony('tydzien')) for (const z of zadania) if (pasuje(z.title, z.note)) w.push({ grupa: 'Zadania', tytul: z.title, opis: z.done_at ? 'zrobione' : '', data: z.due_date ?? undefined, idz: () => przejdz('#tydzien') });
  if (wlaczony('tablica')) for (const t of tablica) if (pasuje(t.title, t.body, t.author)) w.push({ grupa: 'Tablica marzeń', tytul: t.title || fragment(t.body, q), opis: t.author ?? '', idz: () => przejdz('#tablica') });
  if (elementZdrowia('leki')) for (const l of leki) if (pasuje(l.name, l.note)) w.push({ grupa: 'Leki', tytul: l.name, idz: () => przejdz('#leki') });
  return w;
}

/** Okno wyszukiwania. */
export function otworzSzukanie() {
  const pole = /** @type {HTMLInputElement} */ (h('input', { type: 'search', id: 'szukaj-pole', placeholder: 'Szukaj: książka, cytat, notatka, nawyk…', autocomplete: 'off', enterkeyhint: 'search', 'aria-describedby': 'szukaj-stan' }));
  const stan = h('p', { id: 'szukaj-stan', class: 'drobny', role: 'status', text: 'Wpisz co najmniej 2 litery.' });
  const lista = h('div', { class: 'szukaj__wyniki' });
  const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog dialog--szukaj', 'aria-label': 'Szukaj w aplikacji' },
    h('div', { class: 'dialog__tresc' },
      h('div', { class: 'szukaj__gora' }, h('label', { for: 'szukaj-pole', class: 'sr-only', text: 'Szukaj' }), pole,
        h('button', { type: 'button', class: 'przycisk-ikona', 'aria-label': 'Zamknij', text: '✕', on: { click: () => d.close() } })),
      stan, lista)));
  let czas = 0, nr = 0;
  const odswiez = async () => {
    const moj = ++nr;
    const wyniki = await szukaj(pole.value);
    if (moj !== nr) return;
    if (pole.value.trim().length < 2) { stan.textContent = 'Wpisz co najmniej 2 litery.'; lista.replaceChildren(); return; }
    stan.textContent = wyniki.length ? `Znaleziono: ${wyniki.length}` : 'Nic nie znaleziono. Spróbuj innego słowa.';
    const grupy = [...new Set(wyniki.map((x) => x.grupa))];
    lista.replaceChildren(...grupy.map((g) => {
      const wGrupie = wyniki.filter((x) => x.grupa === g).sort((a, b) => String(b.data ?? '').localeCompare(String(a.data ?? '')));
      return h('section', { class: 'szukaj__grupa' }, h('h3', { text: `${g} (${wGrupie.length})` }),
        h('ul', {}, ...wGrupie.slice(0, 30).map((x) => h('li', {}, h('button', { type: 'button', class: 'szukaj__wynik', on: { click: () => { d.close(); x.idz(); } } },
          h('span', { class: 'szukaj__tytul', text: x.tytul }),
          x.opis || x.data ? h('span', { class: 'szukaj__opis', text: [x.data ? dataPl(x.data) : '', x.opis].filter(Boolean).join(' · ') }) : null)))));
    }));
  };
  pole.addEventListener('input', () => { clearTimeout(czas); czas = window.setTimeout(odswiez, 150); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  pole.focus();
}

/** Przycisk lupy u góry. */
export function zainicjujSzukanie() {
  $('#szukaj').addEventListener('click', otworzSzukanie);
}
