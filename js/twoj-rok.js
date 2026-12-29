// @ts-check
/**
 * „Twój rok” (0.22.0): podsumowanie roku w kartach do przewijania — książki i cytaty, nawyki i ogród,
 * cele, zadania i koło życia, XP i poziom oraz zdrowie w skrócie. Dostępne od 1 grudnia (bieżący rok)
 * i zawsze za poprzednie lata. Karty można zapisać jako obrazki PNG; karta o zdrowiu zostaje tylko w aplikacji.
 */
import * as db from './db.js';
import { h, toast } from './utils.js';
import { ymd } from './obliczenia.js';
import { obliczXP, poziom, najdluzszaSeria } from './postepy.js';
import { statystykiRoku } from './statystyki-czytania.js';
import { rysujRoslinePoziomu } from './roslina-poziomu.js';
import { wlaczony } from './tryb.js';
import { wg } from './plec.js';
import { hashuj } from './ksiega.js';
import { bezRuchu, konfetti } from './animacje.js';

/** Czy podsumowanie roku jest już dostępne. @param {number} rok @param {string} [dzis] */
export const dostepny = (rok, dzis = ymd()) => rok < Number(dzis.slice(0, 4)) || (rok === Number(dzis.slice(0, 4)) && Number(dzis.slice(5, 7)) === 12);

export const tys = (/** @type {number} */ x) => Math.round(x).toLocaleString('pl-PL');
const wRoku = (/** @type {any} */ x, /** @type {number} */ rok) => String(x ?? '').startsWith(String(rok));
export const odm = (/** @type {number} */ n, /** @type {[string, string, string]} */ [j, m, w]) => (n === 1 ? j : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? m : w);

/** Dane do policzenia XP do końca dnia `d` (włącznie). @param {any} p @param {string} d */
export function doDnia(p, d) {
  const dataZ = (/** @type {any} */ t) => (t ? ymd(new Date(t)) : null);
  return {
    ...p,
    logi: p.logi.filter((/** @type {any} */ l) => l.log_date <= d),
    wpisy: p.wpisy.filter((/** @type {any} */ w) => w.entry_date <= d),
    kamienie: p.kamienie.map((/** @type {any} */ k) => (k.done_at && /** @type {string} */ (dataZ(k.done_at)) > d ? { ...k, done_at: null } : k)),
    cele: p.cele.map((/** @type {any} */ c) => (c.status === 'done' && c.done_at && /** @type {string} */ (dataZ(c.done_at)) > d ? { ...c, status: 'active' } : c)),
    zadania: p.zadania.map((/** @type {any} */ z) => (z.done_at && /** @type {string} */ (dataZ(z.done_at)) > d ? { ...z, done_at: null } : z)),
    ksiazki: p.ksiazki.filter((/** @type {any} */ k) => !(k.status === 'done' && k.finished_on > d)),
    przeglady: p.przeglady.filter((/** @type {any} */ r) => r.period_start <= d),
    wdziecznosc: (p.wdziecznosc ?? []).filter((/** @type {any} */ g) => g.entry_date <= d),
  };
}

/** Najdłuższa seria nawyku w roku. @param {any} n @param {any[]} logi @param {number} rok */
const seriaWRoku = (n, logi, rok) => najdluzszaSeria(n, logi, `${rok}-01-01`, `${rok}-12-31`);

/**
 * @typedef {{ id: string, motyw: string, nad: string, tytul: string, duza?: string, podpis?: string, linie: string[], cytat?: boolean, roslina?: number, prywatna?: boolean }} Karta
 */

/** Karty podsumowania roku z danych. @param {number} rok @returns {Promise<Karta[]>} */
export async function kartyRoku(rok) {
  const p = await db.wczytajPostepy();
  const profil = (await db.meta('profil', {})) ?? {};
  const imie = profil.display_name ? `, ${profil.display_name}` : '';
  /** @type {Karta[]} */ const karty = [];
  karty.push({ id: 'start', motyw: 'noc', nad: 'Podsumowanie', tytul: `Twój rok ${rok}${imie}`, linie: ['Zobacz, co udało się zrobić.', 'Przesuń w bok albo dotknij „Dalej”.'] });

  if (wlaczony('ksiazki')) {
    const st = statystykiRoku(p.ksiazki, rok);
    if (st.ile) {
      karty.push({ id: 'ksiazki', motyw: 'drewno', nad: 'Książki', tytul: 'Przeczytane w tym roku', duza: String(st.ile), podpis: odm(st.ile, ['książkę', 'książki', 'książek']),
        linie: [st.strony ? `${tys(st.strony)} stron` : '', st.ulubiona ? `Najwyżej oceniona: ${st.ulubiona.title}` : '', st.najdluzsza ? `Najdłuższa: ${st.najdluzsza.title} (${tys(Number(st.najdluzsza.pages_total))} str.)` : '',
          st.autor && st.autor.ile > 1 ? `Ulubiony autor: ${st.autor.nazwa}` : '', st.gatunek ? `Najczęstszy gatunek: ${st.gatunek.nazwa}` : ''].filter(Boolean) });
    }
    const poId = new Map(p.ksiazki.map((k) => [k.id, k]));
    const cytaty = p.cytaty.filter((c) => wRoku(c.created_at, rok) && poId.has(c.book_id)).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (cytaty.length) {
      const c = cytaty[hashuj(`rok:${rok}`) % cytaty.length];
      const k = poId.get(c.book_id);
      karty.push({ id: 'cytat', motyw: 'papier', nad: cytaty.length > 1 ? `Cytat roku · 1 z ${cytaty.length} zapisanych` : 'Cytat roku', tytul: c.body.length > 360 ? `${c.body.slice(0, 340).trim()}…` : c.body, cytat: true,
        linie: [`${k.title}${k.author ? `, ${k.author}` : ''}`] });
    }
  }

  if (wlaczony('nawyki')) {
    const logiRoku = p.logi.filter((l) => wRoku(l.log_date, rok) && !l.skipped);
    const poId = new Map(p.nawyki.map((n) => [n.id, n]));
    const wykonane = logiRoku.filter((l) => poId.has(l.habit_id) && Number(l.value) >= Number(poId.get(l.habit_id).target ?? 1));
    if (wykonane.length) {
      /** @type {Map<string, number>} */ const ile = new Map();
      for (const l of wykonane) ile.set(l.habit_id, (ile.get(l.habit_id) ?? 0) + 1);
      const [ulubiony, razy] = [...ile.entries()].sort((a, b) => b[1] - a[1])[0];
      const serie = p.nawyki.map((n) => ({ n, s: seriaWRoku(n, p.logi, rok) })).sort((a, b) => b.s - a.s);
      const rosliny = p.nawyki.filter((n) => n.active !== false || ile.has(n.id)).length;
      karty.push({ id: 'nawyki', motyw: 'ogrod', nad: 'Nawyki i ogród', tytul: 'Odhaczone nawyki', duza: tys(wykonane.length), podpis: odm(wykonane.length, ['raz', 'razy', 'razy']),
        linie: [`Najczęściej: ${poId.get(ulubiony)?.name} (${razy} ${odm(razy, ['raz', 'razy', 'razy'])})`, serie[0]?.s >= 3 ? `Najdłuższa seria: ${serie[0].s} dni — ${serie[0].n.name}` : '',
          rosliny ? `W ogrodzie rośnie ${rosliny} ${odm(rosliny, ['roślina', 'rośliny', 'roślin'])}` : ''].filter(Boolean) });
    }
  }

  const celeRoku = wlaczony('cele') ? p.cele.filter((c) => c.year === rok) : [];
  const osiagniete = celeRoku.filter((c) => c.status === 'done');
  const kamienie = wlaczony('cele') ? p.kamienie.filter((k) => k.done_at && wRoku(ymd(new Date(k.done_at)), rok)) : [];
  const zadania = wlaczony('tydzien') ? p.zadania.filter((z) => z.done_at && wRoku(ymd(new Date(z.done_at)), rok)) : [];
  if (osiagniete.length || kamienie.length || zadania.length) {
    karty.push({ id: 'cele', motyw: 'zloto', nad: 'Cele i zadania', tytul: osiagniete.length ? 'Osiągnięte cele' : 'Zrobione zadania', duza: String(osiagniete.length || zadania.length),
      podpis: osiagniete.length ? `z ${celeRoku.length} ${odm(celeRoku.length, ['celu', 'celów', 'celów'])}` : odm(zadania.length, ['zadanie', 'zadania', 'zadań']),
      linie: [...osiagniete.slice(0, 3).map((c) => `✓ ${c.title}`), kamienie.length ? `${kamienie.length} ${odm(kamienie.length, ['kamień milowy', 'kamienie milowe', 'kamieni milowych'])}` : '',
        osiagniete.length && zadania.length ? `${tys(zadania.length)} ${odm(zadania.length, ['zrobione zadanie', 'zrobione zadania', 'zrobionych zadań'])}` : ''].filter(Boolean) });
  }

  if (wlaczony('kolo')) {
    const kola = p.przeglady.filter((r) => r.kind === 'wheel' && r.answers?.wyniki && wRoku(r.period_start, rok)).sort((a, b) => String(a.period_start).localeCompare(String(b.period_start)));
    if (kola.length) {
      const sr = (/** @type {any} */ k) => { const v = Object.values(/** @type {Record<string, number>} */ (k.answers.wyniki)); return v.reduce((a, b) => a + b, 0) / v.length; };
      const [pierwsze, ostatnie] = [kola[0], kola[kola.length - 1]];
      const fmt = (/** @type {number} */ x) => x.toFixed(1).replace('.', ',');
      const { OBSZARY_KOLA } = await import('./kolo.js');
      const zmiany = OBSZARY_KOLA.map((o) => ({ o, z: (ostatnie.answers.wyniki[o.id] ?? 0) - (pierwsze.answers.wyniki[o.id] ?? 0) })).sort((a, b) => b.z - a.z);
      karty.push({ id: 'kolo', motyw: 'lawenda', nad: 'Koło życia', tytul: kola.length > 1 ? 'Średnia ocena życia' : 'Twoje koło życia', duza: fmt(sr(ostatnie)), podpis: '/ 10',
        linie: [kola.length > 1 ? `Na początku roku: ${fmt(sr(pierwsze))} (${kola.length} ${odm(kola.length, ['koło', 'koła', 'kół'])})` : '',
          kola.length > 1 && zmiany[0].z >= 0.5 ? `Najbardziej wzrosło: ${zmiany[0].o.nazwa} (+${fmt(zmiany[0].z)})` : ''].filter(Boolean) });
    }
  }

  if (!['nawyki', 'tydzien', 'cele', 'ksiazki', 'kolo', 'tablica'].every((id) => !wlaczony(id))) {
    const xpKoniec = obliczXP(doDnia(p, `${rok}-12-31`)).suma;
    const xpPoczatek = obliczXP(doDnia(p, `${rok - 1}-12-31`)).suma;
    const pz = poziom(xpKoniec);
    if (xpKoniec - xpPoczatek > 0) {
      karty.push({ id: 'xp', motyw: 'noc', nad: 'Poziom', tytul: `Poziom ${pz.poziom} · ${pz.nazwa}`, duza: `+${tys(xpKoniec - xpPoczatek)}`, podpis: 'XP w tym roku', roslina: pz.poziom,
        linie: [`Razem ${tys(xpKoniec)} XP`] });
    }
  }

  if (wlaczony('wdziecznosc')) {
    const wpisyWdz = (p.wdziecznosc ?? []).filter((g) => wRoku(g.entry_date, rok) && (g.items ?? []).length);
    if (wpisyWdz.length) {
      const wszystkie = wpisyWdz.flatMap((g) => g.items);
      const wybrane = [...wpisyWdz].sort((a, b) => hashuj(`${rok}${a.entry_date}`) - hashuj(`${rok}${b.entry_date}`)).slice(0, 3).map((g) => `„${g.items[0]}”`);
      karty.push({ id: 'wdziecznosc', motyw: 'papier', nad: 'Dziennik wdzięczności', tytul: wg('Rzeczy, za które byłaś wdzięczna', 'Rzeczy, za które byłeś wdzięczny', 'Rzeczy, za które czuć było wdzięczność'), duza: tys(wszystkie.length), podpis: `w ${wpisyWdz.length} ${odm(wpisyWdz.length, ['dzień', 'dni', 'dni'])}`, linie: wybrane });
    }
  }

  if (wlaczony('zdrowie')) {
    const wpisy = p.wpisy.filter((w) => wRoku(w.entry_date, rok));
    const sen = wpisy.map((w) => Number(w.sleep_hours)).filter((x) => x > 0);
    const nastroj = wpisy.map((w) => Number(w.mood)).filter((x) => x > 0);
    if (wpisy.length) {
      const sr = (/** @type {number[]} */ a) => a.reduce((x, y) => x + y, 0) / a.length;
      karty.push({ id: 'zdrowie', motyw: 'mieta', nad: 'Zdrowie w skrócie · tylko dla Ciebie', tytul: 'Wpisy dnia', duza: tys(wpisy.length), podpis: odm(wpisy.length, ['dzień', 'dni', 'dni']), prywatna: true,
        linie: [sen.length ? `Średnio ${sr(sen).toFixed(1).replace('.', ',')} h snu` : '', nastroj.length ? `Średni nastrój ${sr(nastroj).toFixed(1).replace('.', ',')} / 5` : ''].filter(Boolean) });
    }
  }
  karty.push({ id: 'koniec', motyw: 'noc', nad: `${rok} → ${rok + 1}`, tytul: 'Dziękuję, że prowadzisz swój rok', linie: [`Do zobaczenia w ${rok + 1}. Małymi krokami.`] });
  return karty;
}

/** Kolory gatunków roślinki do obrazka PNG (te same co w style.css). */
const STYL_GATUNKOW = '.rosl__lodyga--kaktus{fill:#5FAE72;stroke:#4F9A62;stroke-width:9;stroke-linecap:round}.rosl__lodyga--pien{stroke:#8A5A35;stroke-width:6}.rosl__lodyga--cienka{stroke-width:2.5}.rosl__lisc--korona{fill:#6CC283;opacity:.92}.rosl__owoc{fill:#E5484D}.rosl__lisc--monstera{fill:#3F9A5C}.rosl__dziurka{fill:#1E1638;opacity:.55}.rosl--slonecznik .rosl__platek{fill:#F7C948}.rosl--slonecznik .rosl__srodek{fill:#7A4E2D}.rosl--roza .rosl__platek{fill:#E5484D}.rosl--roza .rosl__srodek{fill:#B3262B}.rosl--roza .rosl__pak{fill:#C9303A}.rosl--jablon .rosl__platek{fill:#FBE3EC}.rosl--jablon .rosl__srodek{fill:#F6D36B}.rosl--kaktus .rosl__platek{fill:#F48FB1}.rosl--kaktus .rosl__srodek{fill:#FFE27A}.rosl__platek--klos{fill:#9C7AD9}.rosl--lawenda .rosl__lisc{fill:#8DB59A}';

/** Kolory motywów kart (ekran i obrazek): [tło od, tło do, tekst, akcent]. */
const MOTYWY = /** @type {Record<string, [string, string, string, string]>} */ ({
  noc: ['#2A1E52', '#5B3F9E', '#FFFFFF', '#FFD66B'], drewno: ['#3B2618', '#7A4E2D', '#FFF4E2', '#E8C77A'], papier: ['#F7F0E3', '#EADBC2', '#3B2A1A', '#8A5A35'],
  ogrod: ['#1F4A35', '#4F9A62', '#F4FFF6', '#FFE27A'], zloto: ['#5E3A10', '#C08A2E', '#FFF8E8', '#FFFFFF'], lawenda: ['#4B3A8C', '#A78BDA', '#FFFFFF', '#FFE6F0'],
  mieta: ['#E6F6EE', '#BFE6D2', '#1E3B2E', '#2E7D5B'],
});

/** Zawijanie tekstu na płótnie. @param {CanvasRenderingContext2D} c @param {string} t @param {number} szer */
function wiersze(c, t, szer) {
  /** @type {string[]} */ const w = [];
  for (const akapit of t.split('\n')) {
    let linia = '';
    for (const slowo of akapit.split(/\s+/)) {
      const proba = linia ? `${linia} ${slowo}` : slowo;
      if (c.measureText(proba).width > szer && linia) { w.push(linia); linia = slowo; } else linia = proba;
    }
    w.push(linia);
  }
  return w;
}

/** Karta jako obrazek PNG 1080 × 1350 (rysowana na płótnie, bez zewnętrznych bibliotek). @param {Karta} k @param {string} stopka np. „Mój rok · 2026” */
export async function obrazekKarty(k, stopka) {
  const [od, doKol, kolor, akcent] = MOTYWY[k.motyw] ?? MOTYWY.noc;
  const W = 1080, H = 1350, M = 96;
  const p = document.createElement('canvas');
  p.width = W; p.height = H;
  const c = /** @type {CanvasRenderingContext2D} */ (p.getContext('2d'));
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, od); g.addColorStop(1, doKol);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.08; c.fillStyle = '#FFFFFF';
  c.beginPath(); c.arc(W * 0.85, H * 0.15, 260, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(W * 0.1, H * 0.9, 200, 0, Math.PI * 2); c.fill();
  c.globalAlpha = 1;
  const szeryf = 'Georgia, "Times New Roman", serif';
  const bez = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  let y = M + 40;
  c.fillStyle = akcent; c.font = `700 34px ${bez}`;
  c.fillText(k.nad.toUpperCase(), M, y);
  y += 90;
  c.fillStyle = kolor;
  c.font = k.cytat ? `italic 54px ${szeryf}` : `700 64px ${szeryf}`;
  const tytul = wiersze(c, k.cytat ? `„${k.tytul}”` : k.tytul, W - 2 * M);
  for (const l of tytul.slice(0, k.cytat ? 11 : 4)) { c.fillText(l, M, y); y += k.cytat ? 70 : 78; }
  if (k.duza) {
    y += 40;
    c.font = `800 260px ${szeryf}`; c.fillStyle = akcent;
    c.fillText(k.duza, M - 8, y + 200);
    y += 240;
    if (k.podpis) { c.font = `600 52px ${bez}`; c.fillStyle = kolor; c.fillText(k.podpis, M, y + 30); y += 80; }
  }
  if (k.roslina != null) {
    const svg = /** @type {SVGSVGElement} */ (rysujRoslinePoziomu(k.roslina, 'rosl'));
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', '320'); svg.setAttribute('height', '340');
    const style = '.rosl__ziemia{fill:#6B4E2E;opacity:.8}.rosl__nasiono{fill:#C99A5B}.rosl__lodyga{fill:none;stroke:#6CC283;stroke-width:5;stroke-linecap:round}.rosl__lisc{fill:#7BD08F}.rosl__platek{fill:#F4A7C7}.rosl__srodek{fill:#FFD66B}.rosl__pak{fill:#E98DB4}' + STYL_GATUNKOW;
    const tekstSvg = new XMLSerializer().serializeToString(svg).replace('>', `><style>${style}</style>`);
    const obraz = new Image();
    obraz.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tekstSvg)}`;
    await obraz.decode().catch(() => {});
    if (obraz.complete && obraz.naturalWidth) c.drawImage(obraz, W - M - 320, H - M - 460, 320, 340);
  }
  y += 30;
  c.font = `500 40px ${bez}`; c.fillStyle = kolor;
  for (const linia of k.linie) for (const l of wiersze(c, linia, W - 2 * M - (k.roslina != null ? 340 : 0))) { if (y > H - M - 60) break; c.fillText(l, M, y); y += 56; }
  c.globalAlpha = 0.75; c.font = `600 30px ${bez}`; c.fillStyle = kolor;
  c.fillText(stopka, M, H - M + 20);
  c.globalAlpha = 1;
  return /** @type {Promise<Blob>} */ (new Promise((r, e) => p.toBlob((b) => (b ? r(b) : e(new Error('Nie udało się zapisać obrazka.'))), 'image/png')));
}

/** Zapis obrazka: udostępnianie systemowe (telefon), a bez niego pobranie pliku. @param {Blob} blob @param {string} nazwa */
async function zapiszObrazek(blob, nazwa) {
  const plik = new File([blob], nazwa, { type: 'image/png' });
  if (navigator.canShare?.({ files: [plik] })) {
    try { await navigator.share({ files: [plik] }); return; } catch (e) { if (/** @type {Error} */ (e).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: nazwa });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Zapisano obrazek.');
}

/** Karta na ekranie. @param {Karta} k @param {{ stopka: string, plik: string }} o @param {number} i @param {number} ile */
function kartaEl(k, o, i, ile) {
  const [od, doKol, kolor, akcent] = MOTYWY[k.motyw] ?? MOTYWY.noc;
  const el = h('section', { class: `rok-karta rok-karta--${k.id}${k.cytat ? ' rok-karta--cytat' : ''}`, 'aria-roledescription': 'karta', 'aria-label': `${i + 1} z ${ile}: ${k.nad}` },
    h('p', { class: 'rok-karta__nad', text: k.nad }),
    k.cytat ? h('blockquote', { class: 'rok-karta__cytat', text: `„${k.tytul}”` }) : h('h3', { class: 'rok-karta__tytul', text: k.tytul }),
    k.duza ? h('p', { class: 'rok-karta__duza' }, h('span', { text: k.duza }), k.podpis ? h('span', { class: 'rok-karta__podpis', text: ` ${k.podpis}` }) : null) : null,
    k.roslina != null ? rysujRoslinePoziomu(k.roslina, 'rosl', 'rok-karta__roslina') : null,
    k.linie.length ? h('ul', { class: 'rok-karta__linie' }, ...k.linie.map((l) => h('li', { text: l }))) : null,
    k.prywatna ? h('p', { class: 'rok-karta__prywatna', text: '🔒 Ta karta zostaje w aplikacji (bez zapisu jako obrazek).' })
      : h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly rok-karta__zapisz', text: 'Zapisz jako obrazek',
        on: { click: async (/** @type {Event} */ e) => {
          const b = /** @type {HTMLButtonElement} */ (e.currentTarget);
          b.disabled = true;
          try { await zapiszObrazek(await obrazekKarty(k, o.stopka), `${o.plik}-${k.id}.png`); } catch (err) { toast(/** @type {Error} */ (err).message); } finally { b.disabled = false; }
        } } }));
  el.style.setProperty('--od', od); el.style.setProperty('--do', doKol); el.style.setProperty('--kolor', kolor); el.style.setProperty('--akcent', akcent);
  return el;
}

/** Otwiera „Twój rok”. @param {number} rok */
export async function otworzTwojRok(rok) {
  otworzKarty({ tytul: `Twój rok ${rok}`, karty: await kartyRoku(rok), stopka: `Mój rok · ${rok}`, plik: `moj-rok-${rok}`, konfetti: true });
}

/**
 * Okno z kartami do przewijania (Twój rok, Twój tydzień).
 * @param {{ tytul: string, karty: Karta[], stopka: string, plik: string, konfetti?: boolean }} o
 */
export function otworzKarty(o) {
  const { karty, tytul } = o;
  const tasma = h('div', { class: 'rok-karty', tabindex: 0, 'aria-label': `${tytul}, karty do przewijania` }, ...karty.map((k, i) => kartaEl(k, o, i, karty.length)));
  const kropki = h('div', { class: 'rok-kropki', 'aria-hidden': 'true' }, ...karty.map(() => h('span')));
  const wstecz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Wstecz' }));
  const dalej = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-glowny btn-maly', text: 'Dalej' }));
  const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'twoj-rok', 'aria-label': tytul },
    h('div', { class: 'twoj-rok__gora' }, h('h2', { class: 'twoj-rok__tytul', text: tytul }),
      h('button', { type: 'button', class: 'przycisk-ikona', 'aria-label': 'Zamknij', text: '✕', on: { click: () => d.close() } })),
    tasma, h('div', { class: 'twoj-rok__dol' }, wstecz, kropki, dalej)));
  let i = 0;
  const idz = (/** @type {number} */ n) => { i = Math.max(0, Math.min(karty.length - 1, n)); tasma.scrollTo({ left: i * tasma.clientWidth, behavior: bezRuchu() ? 'auto' : 'smooth' }); };
  const odswiez = () => {
    i = Math.round(tasma.scrollLeft / Math.max(1, tasma.clientWidth));
    [...kropki.children].forEach((k, j) => k.classList.toggle('wl', j === i));
    wstecz.disabled = i === 0;
    dalej.textContent = i === karty.length - 1 ? 'Zamknij' : 'Dalej';
  };
  tasma.addEventListener('scroll', () => requestAnimationFrame(odswiez), { passive: true });
  wstecz.addEventListener('click', () => idz(i - 1));
  dalej.addEventListener('click', () => (i === karty.length - 1 ? d.close() : idz(i + 1)));
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') idz(i + 1); else if (e.key === 'ArrowLeft') idz(i - 1); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  odswiez();
  dalej.focus();
  if (o.konfetti && !bezRuchu()) setTimeout(() => konfetti(40), 300);
}
