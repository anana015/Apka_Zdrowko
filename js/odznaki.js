// @ts-check
/**
 * Osiągnięcia (0.23.0): odznaki liczone z danych (bez osobnej tabeli i bez XP), w grupach: serie, utrzymanie
 * nawyku, nawyki, XP, książki, wpisy dnia, cele, zadania, koło życia, tablica. Grupy wyłączonych działów
 * („Co śledzę”) są ukryte. Nowo zdobyte odznaki zapamiętuje urządzenie, żeby raz pogratulować.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { obliczXP, najdluzszaSeria, wartosciNawyku, seriaAplikacji } from './postepy.js';
import { wlaczony, bezPlanu } from './tryb.js';

/**
 * @typedef {{ id: string, grupa: string, ikona: string, nazwa: string, opis: string, wartosc: number, prog: number, zdobyta: boolean }} Odznaka
 */

/** Grupy: [id, nazwa, czy widoczna]. */
const GRUPY = /** @type {[string, string, () => boolean][]} */ ([
  ['seria', 'Passa', () => wlaczony('nawyki')],
  ['utrzymanie', 'Utrzymany nawyk', () => wlaczony('nawyki')],
  ['nawyki', 'Nawyki', () => wlaczony('nawyki')],
  ['xp', 'Punkty XP', () => !bezPlanu()],
  ['ksiazki', 'Książki', () => wlaczony('ksiazki')],
  ['wpisy', 'Wpisy dnia', () => wlaczony('zdrowie')],
  ['cele', 'Cele i kamienie milowe', () => wlaczony('cele')],
  ['zadania', 'Zadania', () => wlaczony('tydzien')],
  ['kolo', 'Koło życia', () => wlaczony('kolo')],
  ['tablica', 'Tablica marzeń', () => wlaczony('tablica')],
  ['wdziecznosc', 'Dziennik wdzięczności', () => wlaczony('wdziecznosc')],
  ['aktywnosc', 'Seria w aplikacji', () => true],
]);
export const NAZWY_GRUP = Object.fromEntries(GRUPY.map(([id, n]) => [id, n]));

/** Progi: [próg, nazwa, opis]. */
const PROGI = /** @type {Record<string, { ikona: string, wartosc: string, progi: [number, string, string][] }>} */ ({
  seria: { ikona: '🔥', wartosc: 'dni passy', progi: [[3, 'Rozbieg', '3 dni z rzędu jednego nawyku'], [7, 'Tydzień w rytmie', '7 dni z rzędu'], [10, '10 dni passy', '10 dni z rzędu'], [21, '21 dni passy', '21 dni z rzędu'],
    [30, 'Miesiąc bez przerwy', '30 dni z rzędu'], [50, '50 dni passy', '50 dni z rzędu'], [100, '100 dni passy', '100 dni z rzędu'], [365, 'Rok passy', '365 dni z rzędu']] },
  utrzymanie: { ikona: '🌳', wartosc: 'wykonań jednego nawyku', progi: [[30, 'Nawyk się przyjmuje', 'Jeden nawyk wykonany 30 razy'],
    [66, 'Nawyk zakorzeniony', 'Jeden nawyk wykonany 66 razy: mniej więcej tyle trwa, zanim nawyk staje się automatyczny'], [100, 'Sto razy', 'Jeden nawyk wykonany 100 razy'],
    [250, 'Część codzienności', 'Jeden nawyk wykonany 250 razy'], [365, 'Rok z nawykiem', 'Jeden nawyk wykonany 365 razy']] },
  nawyki: { ikona: '✅', wartosc: 'odhaczeń', progi: [[1, 'Pierwszy krok', 'Pierwszy wykonany nawyk'], [100, '100 odhaczeń', 'Razem 100 wykonanych nawyków'], [500, '500 odhaczeń', 'Razem 500'], [1000, 'Tysiąc odhaczeń', 'Razem 1000']] },
  xp: { ikona: '⭐', wartosc: 'XP', progi: [[100, '100 XP', 'Zdobyte 100 XP'], [500, '500 XP', 'Zdobyte 500 XP'], [1000, '1000 XP', 'Zdobyte 1000 XP'], [2500, '2500 XP', 'Zdobyte 2500 XP'], [5000, '5000 XP', 'Zdobyte 5000 XP'], [10000, '10 000 XP', 'Zdobyte 10 000 XP']] },
  ksiazki: { ikona: '📚', wartosc: 'przeczytanych', progi: [[1, 'Pierwsza na półce', 'Pierwsza przeczytana książka'], [5, '5 książek', '5 przeczytanych'], [10, '10 książek', '10 przeczytanych'], [25, '25 książek', '25 przeczytanych'], [50, '50 książek', '50 przeczytanych'], [100, 'Setka', '100 przeczytanych']] },
  cel_czytania: { ikona: '🏆', wartosc: 'osiągniętych celów czytelniczych', progi: [[1, 'Cel czytelniczy', 'Przeczytane tyle książek, ile w celu na rok']] },
  wpisy: { ikona: '📓', wartosc: 'dni z wpisem', progi: [[7, 'Tydzień wpisów', '7 dni z wpisem dnia'], [30, 'Miesiąc wpisów', '30 dni z wpisem'], [100, '100 wpisów', '100 dni z wpisem'], [365, 'Rok wpisów', '365 dni z wpisem']] },
  kamienie: { ikona: '🚩', wartosc: 'kamieni milowych', progi: [[1, 'Pierwszy kamień milowy', 'Osiągnięty pierwszy kamień milowy'], [10, '10 kamieni milowych', '10 osiągniętych']] },
  cele: { ikona: '🎯', wartosc: 'osiągniętych celów', progi: [[1, 'Cel osiągnięty', 'Pierwszy osiągnięty cel'], [3, '3 cele', '3 osiągnięte cele']] },
  zadania: { ikona: '☑️', wartosc: 'zrobionych zadań', progi: [[10, '10 zadań', '10 zrobionych zadań'], [50, '50 zadań', '50 zrobionych'], [200, '200 zadań', '200 zrobionych']] },
  kolo: { ikona: '◔', wartosc: 'kwartałów z kołem', progi: [[1, 'Pierwsze koło', 'Pierwsze koło życia'], [4, 'Cały rok refleksji', 'Koło życia w 4 różnych kwartałach']] },
  wdziecznosc: { ikona: '🙏', wartosc: 'dni wdzięczności', progi: [[1, 'Pierwsza wdzięczność', 'Pierwszy wpis w Dzienniku wdzięczności'], [7, 'Tydzień wdzięczności', '7 dni z wpisem'], [30, 'Miesiąc wdzięczności', '30 dni z wpisem'], [100, '100 dni wdzięczności', '100 dni z wpisem'], [365, 'Rok wdzięczności', '365 dni z wpisem']] },
  aktywnosc: { ikona: '📅', wartosc: 'dni z rzędu w aplikacji', progi: [[7, 'Tydzień z aplikacją', '7 dni z rzędu z jakąkolwiek aktywnością'], [30, 'Miesiąc z aplikacją', '30 dni z rzędu'], [100, '100 dni z aplikacją', '100 dni z rzędu'], [365, 'Rok z aplikacją', '365 dni z rzędu']] },
  tablica: { ikona: '✨', wartosc: 'inspiracji', progi: [[1, 'Pierwsza inspiracja', 'Pierwsza karteczka na tablicy marzeń'], [10, '10 inspiracji', '10 karteczek na tablicy']] },
});
/** Rodzaj progów → grupa wyświetlania. */
const GRUPA = /** @type {Record<string, string>} */ ({ seria: 'seria', utrzymanie: 'utrzymanie', nawyki: 'nawyki', xp: 'xp', ksiazki: 'ksiazki', cel_czytania: 'ksiazki',
  wpisy: 'wpisy', kamienie: 'cele', cele: 'cele', zadania: 'zadania', kolo: 'kolo', tablica: 'tablica', wdziecznosc: 'wdziecznosc', aktywnosc: 'aktywnosc' });

/**
 * Wartości do odznak z danych.
 * @param {Awaited<ReturnType<typeof db.wczytajPostepy>>} p @param {any[]} tablica
 */
export function wartosci(p, tablica) {
  const dzis = ymd();
  const poId = new Map(p.nawyki.map((n) => [n.id, n]));
  const wykonane = p.logi.filter((l) => !l.skipped && poId.has(l.habit_id) && Number(l.value) >= Number(poId.get(l.habit_id).target ?? 1));
  /** @type {Map<string, number>} */ const naNawyk = new Map();
  for (const l of wykonane) naNawyk.set(l.habit_id, (naNawyk.get(l.habit_id) ?? 0) + 1);
  const przeczytane = p.ksiazki.filter((k) => k.status === 'done');
  const celeCzytania = p.cele.filter((c) => c.progress_mode === 'books' && Number(c.metric_target) > 0
    && przeczytane.filter((k) => String(k.finished_on ?? '').startsWith(String(c.year))).length >= Number(c.metric_target)).length;
  const kwartaly = new Set(p.przeglady.filter((r) => r.kind === 'wheel').map((r) => `${String(r.period_start).slice(0, 4)}-${Math.floor((Number(String(r.period_start).slice(5, 7)) - 1) / 3)}`));
  return {
    seria: Math.max(0, ...p.nawyki.map((n) => najdluzszaSeria(n, p.logi, '2000-01-01', dzis))),
    utrzymanie: Math.max(0, ...naNawyk.values()),
    nawyki: wykonane.length,
    xp: obliczXP(p).suma,
    ksiazki: przeczytane.length,
    cel_czytania: celeCzytania,
    wpisy: new Set(p.wpisy.filter((w) => w.mood != null || w.sleep_hours != null || w.energy != null || w.stress != null || (w.tags ?? []).length || w.note).map((w) => w.entry_date)).size,
    kamienie: p.kamienie.filter((k) => k.done_at).length,
    cele: p.cele.filter((c) => c.status === 'done').length,
    zadania: p.zadania.filter((z) => z.done_at).length,
    kolo: kwartaly.size,
    tablica: tablica.length,
    wdziecznosc: (p.wdziecznosc ?? []).filter((g) => (g.items ?? []).some((/** @type {string} */ x) => String(x).trim())).length,
    aktywnosc: seriaAplikacji(p).najdluzsza,
    wody: wartosciNawyku(p.logi, p.nawyki.find((n) => n.special === 'water')?.id ?? '').size,
  };
}

/** Wszystkie odznaki (widoczne przy obecnym „Co śledzę”). @returns {Promise<Odznaka[]>} */
export async function odznaki() {
  const [p, tablica] = await Promise.all([db.wczytajPostepy(), db.wszystkie('vision_items')]);
  const w = /** @type {Record<string, number>} */ (wartosci(p, tablica));
  const widoczne = new Set(GRUPY.filter(([, , pokaz]) => pokaz()).map(([id]) => id));
  /** @type {Odznaka[]} */ const lista = [];
  for (const [rodzaj, def] of Object.entries(PROGI)) {
    const grupa = GRUPA[rodzaj];
    if (!widoczne.has(grupa)) continue;
    for (const [prog, nazwa, opis] of def.progi) {
      lista.push({ id: `${rodzaj}-${prog}`, grupa, ikona: def.ikona, nazwa, opis, wartosc: w[rodzaj] ?? 0, prog, zdobyta: (w[rodzaj] ?? 0) >= prog });
    }
  }
  return lista;
}

/** Opis postępu do następnej odznaki z progów. @param {Odznaka} o */
export const postep = (o) => `${Math.min(o.wartosc, o.prog).toLocaleString('pl-PL')} / ${o.prog.toLocaleString('pl-PL')}`;

/**
 * Sprawdza nowe odznaki (od ostatniego razu na tym urządzeniu). Pierwszy raz zapamiętuje obecne bez gratulacji.
 * @returns {Promise<{ nowe: Odznaka[], pierwszyRaz: boolean, ile: number }>}
 */
export async function noweOdznaki() {
  const lista = (await odznaki()).filter((o) => o.zdobyta);
  const znane = await db.meta('odznakiZdobyte', null);
  const ids = lista.map((o) => o.id);
  if (!Array.isArray(znane)) { await db.ustawMetaCicho('odznakiZdobyte', ids); return { nowe: [], pierwszyRaz: true, ile: ids.length }; }
  const nowe = lista.filter((o) => !znane.includes(o.id));
  if (nowe.length) await db.ustawMetaCicho('odznakiZdobyte', [...new Set([...znane, ...ids])]);
  return { nowe, pierwszyRaz: false, ile: ids.length };
}
