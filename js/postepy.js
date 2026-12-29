// @ts-check
/**
 * Czyste funkcje: nawyki (czy na dziś, seria, skuteczność), postęp celów, punkty XP i poziomy.
 * XP nie jest nigdzie zapisywane — zawsze liczone z danych, więc nie ma konfliktów między urządzeniami.
 * Celowo bez XP za leki: punkty za leki doraźne nagradzałyby branie środków przeciwbólowych.
 */
import { ymd, snuZWpisu, dzienEpizodu, czyBolGlowy } from './obliczenia.js';

/** @typedef {{ id: string, name: string, icon?: string|null, color?: string, frequency?: { type: 'daily'|'days'|'weekly', days?: number[], times?: number }, target?: number, unit?: string|null, cue?: string|null, goal_id?: string|null, special?: string|null, active?: boolean, sort?: number, start_date?: string, created_at?: string }} Nawyk */
/** @typedef {{ id: string, habit_id: string, log_date: string, value: number, skipped?: boolean }} WpisNawyku */
/** @typedef {{ id: string, year: number, title: string, area: string, top?: boolean, status?: string, progress_mode?: string, progress_manual?: number|null, deadline?: string|null, done_at?: string|null }} Cel */
/** @typedef {{ id: string, goal_id: string, title: string, due_date?: string|null, done_at?: string|null, sort?: number }} KamienMilowy */

export const OBSZARY = Object.freeze([
  { id: 'zdrowie', nazwa: 'Zdrowie' }, { id: 'praca', nazwa: 'Praca' }, { id: 'relacje', nazwa: 'Relacje' },
  { id: 'finanse', nazwa: 'Finanse' }, { id: 'rozwoj', nazwa: 'Rozwój' }, { id: 'dom', nazwa: 'Dom' }, { id: 'inne', nazwa: 'Inne' },
]);
export const KOLORY = Object.freeze(['lawenda', 'mieta', 'brzoskwinia', 'niebo', 'roz', 'piasek']);

/** Punkty za poszczególne działania (opis pokazywany w aplikacji). */
export const XP = Object.freeze({
  nawyk: 10, nawykCzesc: 3, wpisDnia: 15, wdziecznosc: 5, zadanie: 5, ksiazka: 100, kolo: 30, kamien: 50, cel: 200, celGlowny: 300,
  serie: /** @type {[number, number][]} */ ([[7, 25], [30, 100], [66, 200], [100, 300], [365, 1000]]),
});

/** Stały identyfikator wpisu nawyku: z id nawyku i daty (poprawny format UUID). @param {string} habitId @param {string} data */
export function idWpisu(habitId, data) {
  const hex = habitId.replace(/-/g, '').slice(0, 24) + data.replace(/-/g, '');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** @param {string} d @param {number} n */
const przesun = (d, n) => { const [r, m, dz] = d.split('-').map(Number); return ymd(new Date(r, m - 1, dz + n)); };
/** Dzień tygodnia 1 (pon) – 7 (niedz). @param {string} d */
export const dzienTygodnia = (d) => { const [r, m, dz] = d.split('-').map(Number); return ((new Date(r, m - 1, dz).getDay() + 6) % 7) + 1; };
/** Poniedziałek tygodnia. @param {string} d */
export const poczatekTygodnia = (d) => przesun(d, 1 - dzienTygodnia(d));

/** @param {Nawyk} n */
const poczatek = (n) => n.start_date ?? (n.created_at ? ymd(new Date(n.created_at)) : '2000-01-01');
const cel = (/** @type {Nawyk} */ n) => Number(n.target ?? 1);

/** Wartości nawyku po dniach. @param {WpisNawyku[]} logi @param {string} habitId */
export function wartosciNawyku(logi, habitId) {
  /** @type {Map<string, number>} */ const m = new Map();
  for (const l of logi) if (l.habit_id === habitId) m.set(l.log_date, Math.max(m.get(l.log_date) ?? 0, Number(l.value)));
  return m;
}

/** Dni, w które nawyk odpuszczono („dziś odpuszczam”, 0.22.0). @param {any[]} logi @param {string} habitId */
export function odpuszczone(logi, habitId) {
  return new Set(logi.filter((l) => l.habit_id === habitId && l.skipped).map((l) => l.log_date));
}

/** Czy w tygodniu dnia d nawyk był już odpuszczony (limit: raz w tygodniu). @param {Set<string>} odp @param {string} d */
export function odpuszczonyWTygodniu(odp, d) {
  const pon = poczatekTygodnia(d);
  for (let i = 0; i < 7; i++) if (odp.has(przesun(pon, i))) return przesun(pon, i);
  return null;
}

/**
 * Najdłuższa seria nawyku w okresie: dni z rzędu (zaplanowane), odpuszczone dni nie przerywają (0.23.0).
 * Dla „X razy w tygodniu” — 0 (serie liczą się tam w tygodniach).
 * @param {Nawyk} n @param {WpisNawyku[]} logi @param {string} od @param {string} do_
 */
export function najdluzszaSeria(n, logi, od, do_) {
  if ((n.frequency?.type ?? 'daily') === 'weekly') return 0;
  const w = wartosciNawyku(logi, n.id);
  if (!w.size) return 0;
  const odp = odpuszczone(logi, n.id);
  const daty = [...w.keys()].filter((d) => d >= od && d <= do_).sort();
  if (!daty.length) return 0;
  let naj = 0, s = 0;
  for (let d = daty[0], i = 0; d <= daty[daty.length - 1] && i < 4000; d = przesun(d, 1), i++) {
    if (!zaplanowany(n, d) || odp.has(d)) continue;
    if ((w.get(d) ?? 0) >= cel(n)) { s++; naj = Math.max(naj, s); } else s = 0;
  }
  return naj;
}

/**
 * Seria aplikacji (0.25.0): dni z rzędu z jakąkolwiek aktywnością — wykonany nawyk, wpis dnia, zrobione zadanie,
 * Dziennik wdzięczności, cytat. Dziś liczy się, jeśli już coś było; jeśli nie, seria trwa od wczoraj.
 * @param {any} p dane z wczytajPostepy @param {string} [dzis] @returns {{ dni: number, dzisAktywny: boolean, najdluzsza: number }}
 */
export function seriaAplikacji(p, dzis = ymd()) {
  /** @type {Set<string>} */ const dni = new Set();
  const poId = new Map((p.nawyki ?? []).map((/** @type {any} */ n) => [n.id, n]));
  for (const l of p.logi ?? []) if (!l.skipped && Number(l.value) > 0 && poId.has(l.habit_id)) dni.add(l.log_date);
  for (const w of p.wpisy ?? []) if (w.mood != null || w.sleep_hours != null || w.energy != null || w.stress != null || w.note || (w.tags ?? []).length) dni.add(w.entry_date);
  for (const z of p.zadania ?? []) if (z.done_at) dni.add(ymd(new Date(z.done_at)));
  for (const w of p.wdziecznosc ?? []) if ((w.items ?? []).some((/** @type {string} */ x) => String(x).trim())) dni.add(w.entry_date);
  for (const c of p.cytaty ?? []) if (c.created_at) dni.add(ymd(new Date(c.created_at)));
  const dzisAktywny = dni.has(dzis);
  let d = dzisAktywny ? dzis : przesun(dzis, -1), ile = 0;
  while (dni.has(d) && ile < 5000) { ile++; d = przesun(d, -1); }
  let najdluzsza = 0, s = 0, poprzedni = '';
  for (const x of [...dni].sort()) { s = poprzedni && przesun(poprzedni, 1) === x ? s + 1 : 1; najdluzsza = Math.max(najdluzsza, s); poprzedni = x; }
  return { dni: ile, dzisAktywny, najdluzsza };
}

/** Czy nawyk jest zaplanowany na dany dzień (dla „X razy w tygodniu” — każdy dzień tygodnia). @param {Nawyk} n @param {string} d */
export function zaplanowany(n, d) {
  if (d < poczatek(n)) return false;
  const f = n.frequency ?? { type: 'daily' };
  if (f.type === 'days') return (f.days ?? []).includes(dzienTygodnia(d));
  return true;
}

/** Ile razy wykonano nawyk w tygodniu zawierającym dzień d. @param {Map<string, number>} w @param {Nawyk} n @param {string} d */
export function wykonaniaWTygodniu(w, n, d) {
  const pon = poczatekTygodnia(d);
  let ile = 0;
  for (let i = 0; i < 7; i++) if ((w.get(przesun(pon, i)) ?? 0) >= cel(n)) ile++;
  return ile;
}

/**
 * Łagodna seria: jeden opuszczony zaplanowany dzień nie zeruje serii, dopiero dwa z rzędu.
 * Dzisiejszy dzień bez wykonania nie przerywa serii (dzień jeszcze trwa). Dla „X razy w tygodniu” seria liczy tygodnie.
 * Dzień odpuszczony („dziś odpuszczam”) jest neutralny: nie liczy się do serii, ale jej nie przerywa.
 * @param {Nawyk} n @param {Map<string, number>} w @param {string} dzis @param {Set<string>} [odp]
 */
export function seria(n, w, dzis, odp = new Set()) {
  const f = n.frequency ?? { type: 'daily' };
  const start = poczatek(n);
  if (f.type === 'weekly') {
    const razy = Math.max(1, f.times ?? 1);
    let s = 0, pon = poczatekTygodnia(dzis);
    if (wykonaniaWTygodniu(w, n, pon) >= razy) s++;
    pon = przesun(pon, -7);
    while (przesun(pon, 6) >= start) {
      if (wykonaniaWTygodniu(w, n, pon) < razy) break;
      s++;
      pon = przesun(pon, -7);
    }
    return s;
  }
  let s = 0, opuszczone = 0;
  let d = (w.get(dzis) ?? 0) >= cel(n) ? dzis : przesun(dzis, -1);
  for (let i = 0; i < 3660 && d >= start; i++, d = przesun(d, -1)) {
    if (!zaplanowany(n, d) || odp.has(d)) continue;
    if ((w.get(d) ?? 0) >= cel(n)) { s++; opuszczone = 0; } else if (++opuszczone >= 2) break;
  }
  return s;
}

/** Odsetek wykonanych zaplanowanych dni w ostatnich `dni` dniach (dla tygodniowych: wykonania / oczekiwane); odpuszczone dni się nie liczą. @param {Nawyk} n @param {Map<string, number>} w @param {string} dzis @param {number} [dni] @param {Set<string>} [odp] */
export function skutecznosc(n, w, dzis, dni = 30, odp = new Set()) {
  const f = n.frequency ?? { type: 'daily' };
  let plan = 0, wyk = 0;
  for (let i = 0; i < dni; i++) {
    const d = przesun(dzis, -i);
    if (d < poczatek(n)) break;
    if (f.type === 'weekly') { plan += Math.max(1, f.times ?? 1) / 7; if ((w.get(d) ?? 0) >= cel(n)) wyk++; continue; }
    if (!zaplanowany(n, d) || odp.has(d)) continue;
    plan++;
    if ((w.get(d) ?? 0) >= cel(n)) wyk++;
  }
  return plan ? Math.min(1, wyk / plan) : null;
}

/** Miary celów zdrowotnych: z wpisów z ostatnich 30 dni. `wiecej` = im więcej, tym lepiej. */
export const MIARY = Object.freeze({
  sen: { nazwa: 'Średni sen', jednostka: 'h', wiecej: true, domyslnie: 7 },
  nastroj: { nazwa: 'Średni nastrój', jednostka: '/5', wiecej: true, domyslnie: 4 },
  energia: { nazwa: 'Średnia energia', jednostka: '/5', wiecej: true, domyslnie: 4 },
  stres: { nazwa: 'Średni stres', jednostka: '/5', wiecej: false, domyslnie: 2 },
  bol: { nazwa: 'Dni z bólem głowy w 30 dniach', jednostka: 'dni', wiecej: false, domyslnie: 4 },
});

/**
 * Wartość miary zdrowotnej z ostatnich 30 dni (null, gdy za mało danych: mniej niż 7 dni z wpisem).
 * @param {keyof typeof MIARY} miara @param {any[]} wpisy @param {any[]} epizody @param {string} dzis
 */
export function wartoscMiary(miara, wpisy, epizody, dzis) {
  const [r, m, d] = dzis.split('-').map(Number);
  const od = ymd(new Date(r, m - 1, d - 29));
  const okno = wpisy.filter((w) => w.entry_date >= od && w.entry_date <= dzis);
  if (miara === 'bol') {
    if (okno.length < 7) return null;
    return new Set(epizody.filter(czyBolGlowy).map(dzienEpizodu).filter((x) => x >= od && x <= dzis)).size;
  }
  const pole = { sen: null, nastroj: 'mood', energia: 'energy', stres: 'stress' }[miara];
  const wart = okno.map((w) => (pole ? w[pole] : snuZWpisu(w))).filter((x) => x != null).map(Number);
  return wart.length >= 7 ? Math.round((wart.reduce((a, b) => a + b, 0) / wart.length) * 10) / 10 : null;
}

/**
 * Postęp celu 0–1 albo null, gdy nie da się policzyć.
 * @param {Cel & { metric?: string|null, metric_target?: number|null }} c @param {KamienMilowy[]} kamienie @param {Nawyk[]} nawyki @param {WpisNawyku[]} logi @param {string} dzis
 * @param {{ wpisy?: any[], epizody?: any[], ksiazki?: any[] }} [zdrowie]
 */
export function postepCelu(c, kamienie, nawyki, logi, dzis, zdrowie = {}) {
  if (c.status === 'done') return 1;
  if (c.progress_mode === 'health' && c.metric && c.metric in MIARY && c.metric_target != null) {
    const mi = MIARY[/** @type {keyof typeof MIARY} */ (c.metric)];
    const v = wartoscMiary(/** @type {keyof typeof MIARY} */ (c.metric), zdrowie.wpisy ?? [], zdrowie.epizody ?? [], dzis);
    if (v == null) return null;
    const cel = Number(c.metric_target);
    if (mi.wiecej) return cel > 0 ? Math.min(1, v / cel) : 1;
    return v <= cel ? 1 : Math.max(0, cel / v);
  }
  if (c.progress_mode === 'books' && c.metric_target) {
    const ile = (zdrowie.ksiazki ?? []).filter((k) => k.status === 'done' && String(k.finished_on ?? '').startsWith(String(c.year))).length;
    return Math.min(1, ile / Number(c.metric_target));
  }
  if (c.progress_mode === 'manual') return c.progress_manual == null ? null : c.progress_manual / 100;
  if (c.progress_mode === 'habits') {
    const s = nawyki.filter((n) => n.goal_id === c.id && n.active !== false)
      .map((n) => skutecznosc(n, wartosciNawyku(logi, n.id), dzis)).filter((x) => x != null);
    return s.length ? /** @type {number[]} */ (s).reduce((a, b) => a + b, 0) / s.length : null;
  }
  const k = kamienie.filter((m) => m.goal_id === c.id);
  return k.length ? k.filter((m) => m.done_at).length / k.length : null;
}

/** Łączna liczba XP potrzebna do osiągnięcia poziomu L (L2 = 100, L3 = 300, L5 = 1000, L10 = 4500). @param {number} L */
export const progPoziomu = (L) => 50 * L * (L - 1);
const NAZWY = ['Nasionko', 'Kiełek', 'Sadzonka', 'Pąk', 'Kwiat', 'Krzew', 'Młode drzewo', 'Drzewo', 'Stary dąb', 'Las'];
/** @param {number} L */
export const nazwaPoziomu = (L) => (L <= NAZWY.length ? NAZWY[L - 1] : `Las ${L - NAZWY.length + 1}`);

/** @param {number} xp */
export function poziom(xp) {
  const L = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * Math.max(0, xp))) / 2));
  const od = progPoziomu(L), do_ = progPoziomu(L + 1);
  return { poziom: L, nazwa: nazwaPoziomu(L), xp, wPoziomie: xp - od, naPoziom: do_ - od, ulamek: (xp - od) / (do_ - od) };
}

/**
 * Punkty XP z danych (zadania opcjonalnie: zrobione zadanie +5). Zwraca sumę, punkty z wybranego dnia i rozbicie na źródła.
 * Książka przeczytana +100, koło życia +30 (najwyżej jedno w miesiącu).
 * Dziennik wdzięczności: +5 za dzień z co najmniej jedną rzeczą (0.25.0).
 * @param {{ wpisy: any[], nawyki: Nawyk[], logi: WpisNawyku[], cele: Cel[], kamienie: KamienMilowy[], zadania?: any[], ksiazki?: any[], przeglady?: any[], wdziecznosc?: any[] }} dane
 * @param {string} [dzien] dzień, dla którego liczymy „dziś +X XP”
 */
export function obliczXP({ wpisy, nawyki, logi, cele, kamienie, zadania = [], ksiazki = [], przeglady = [], wdziecznosc = [] }, dzien = ymd()) {
  const r = { nawyki: 0, serie: 0, wpisy: 0, wdziecznosc: 0, zadania: 0, ksiazki: 0, kolo: 0, kamienie: 0, cele: 0 };
  let wDniuWdz = 0;
  for (const w of wdziecznosc) {
    if (!(w.items ?? []).some((/** @type {string} */ x) => String(x).trim())) continue;
    r.wdziecznosc += XP.wdziecznosc;
    if (w.entry_date === dzien) wDniuWdz += XP.wdziecznosc;
  }
  let wDniu = wDniuWdz;
  const poId = new Map(nawyki.map((n) => [n.id, n]));
  for (const l of logi) {
    const n = poId.get(l.habit_id);
    if (!n || l.skipped) continue; // „dziś odpuszczam” nie daje XP
    const p = Number(l.value) >= cel(n) ? XP.nawyk : XP.nawykCzesc;
    r.nawyki += p;
    if (l.log_date === dzien) wDniu += p;
  }
  // Bonusy za serie: przy każdym osiągniętym progu, przechodząc po historii dzień po dniu.
  for (const n of nawyki) {
    const w = wartosciNawyku(logi, n.id);
    if (!w.size || (n.frequency?.type ?? 'daily') === 'weekly') continue;
    const odp = odpuszczone(logi, n.id);
    const daty = [...w.keys()].sort();
    let s = 0, opuszczone = 0, d = poczatek(n) < daty[0] ? daty[0] : poczatek(n);
    const koniec = daty[daty.length - 1];
    for (let i = 0; d <= koniec && i < 3660; i++, d = przesun(d, 1)) {
      if (!zaplanowany(n, d) || odp.has(d)) continue;
      if ((w.get(d) ?? 0) >= cel(n)) {
        s++; opuszczone = 0;
        const bonus = XP.serie.find(([prog]) => prog === s)?.[1] ?? 0;
        r.serie += bonus;
        if (d === dzien) wDniu += bonus;
      } else if (++opuszczone >= 2) { s = 0; opuszczone = 0; }
    }
  }
  for (const w of wpisy) {
    if (w.mood == null && w.sleep_hours == null && w.energy == null && w.stress == null) continue;
    r.wpisy += XP.wpisDnia;
    if (w.entry_date === dzien) wDniu += XP.wpisDnia;
  }
  for (const k of kamienie) if (k.done_at) { r.kamienie += XP.kamien; if (ymd(new Date(k.done_at)) === dzien) wDniu += XP.kamien; }
  for (const c of cele) {
    if (c.status !== 'done') continue;
    const p = c.top ? XP.celGlowny : XP.cel;
    r.cele += p;
    if (c.done_at && ymd(new Date(c.done_at)) === dzien) wDniu += p;
  }
  for (const z of zadania) if (z.done_at) { r.zadania += XP.zadanie; if (ymd(new Date(z.done_at)) === dzien) wDniu += XP.zadanie; }
  for (const k of ksiazki) if (k.status === 'done' && k.finished_on) { r.ksiazki += XP.ksiazka; if (k.finished_on === dzien) wDniu += XP.ksiazka; }
  /** @type {Set<string>} */ const miesiace = new Set();
  for (const p of [...przeglady].filter((x) => x.kind === 'wheel').sort((a, b) => String(a.period_start).localeCompare(String(b.period_start)))) {
    const m = String(p.period_start).slice(0, 7);
    if (miesiace.has(m)) continue;
    miesiace.add(m);
    r.kolo += XP.kolo;
    if (p.period_start === dzien) wDniu += XP.kolo;
  }
  const suma = r.nawyki + r.serie + r.wpisy + r.wdziecznosc + r.zadania + r.ksiazki + r.kolo + r.kamienie + r.cele;
  return { suma, wDniu, rozbicie: r };
}
