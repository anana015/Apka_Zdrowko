// @ts-check
/**
 * Tablica marzeń: zdjęcia, cytaty i słowa-klucze, przypinane do obszarów i celów. Zdjęcia: zmniejszane na urządzeniu
 * (maks. 1600 px, JPEG, bez EXIF), wysyłane do prywatnego bucketu „tablica” i trzymane w pamięci podręcznej urządzenia.
 * Opisy kafelków synchronizują się jak pozostałe dane (tabela vision_items). Pokaz slajdów na pełnym ekranie.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { $, h, toastCofnij, uuid, dwaDotkniecia, pokazBlad } from './utils.js';
import { OBSZARY, postepCelu } from './postepy.js';
import { klient, biezacyUzytkownik, skonfigurowano } from './auth.js';
import { okno, zamknijOkno, pole } from './okno.js';
import { bezRuchu } from './animacje.js';

export const tytul = 'Tablica marzeń';
const BUCKET = 'tablica';
const MAKS_PX = 1600;

/** Kolory tła cytatów i słów: [tło od, tło do, tekst]. */
const TLA = Object.freeze({
  zmierzch: ['#6B4F9E', '#D97EA4', '#FFFFFF'], brzask: ['#F6C9A8', '#E9A3C0', '#3A2550'], las: ['#2F7A55', '#8CC9A6', '#FFFFFF'],
  morze: ['#2E6EA6', '#7DB6EA', '#FFFFFF'], piasek: ['#F3E3C3', '#E8C79A', '#4A3412'], noc: ['#241C3E', '#5A4E8C', '#F5E6B8'],
});
const NAZWY_TLA = { zmierzch: 'Zmierzch', brzask: 'Brzask', las: 'Las', morze: 'Morze', piasek: 'Piasek', noc: 'Noc' };

let filtr = '';
/** Adresy blob: dla wczytanych zdjęć (ścieżka → URL), żeby przerysowanie nie mrugało. */
const adresy = new Map();
/** @type {Map<string, Promise<string|null>>} */
const wczytywane = new Map();

const zalogowany = () => Boolean(skonfigurowano && klient && biezacyUzytkownik());

/** Adres zdjęcia: pamięć podręczna → serwer (i zapis w pamięci). @param {string} sciezka @returns {Promise<string|null>} */
export function adresZdjecia(sciezka) {
  if (adresy.has(sciezka)) return Promise.resolve(adresy.get(sciezka));
  if (wczytywane.has(sciezka)) return /** @type {Promise<string|null>} */ (wczytywane.get(sciezka));
  const p = (async () => {
    let blob = await db.obraz(sciezka).catch(() => null);
    if (!blob && zalogowany() && navigator.onLine) {
      const { data, error } = await klient.storage.from(BUCKET).download(sciezka);
      if (!error && data) { blob = data; await db.zapiszObraz(sciezka, data).catch(() => {}); }
    }
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    adresy.set(sciezka, url);
    return url;
  })().finally(() => wczytywane.delete(sciezka));
  wczytywane.set(sciezka, p);
  return p;
}

/** Element <img> wypełniany asynchronicznie. @param {string} sciezka @param {string} alt @param {string} [klasa] */
function zdjecie(sciezka, alt, klasa = 'wizja__zdjecie') {
  const img = /** @type {HTMLImageElement} */ (h('img', { class: klasa, alt, decoding: 'async' }));
  const zast = h('div', { class: `${klasa} wizja__zastepnik`, 'aria-hidden': 'true', text: '🖼' });
  const kont = h('div', { class: 'wizja__ramka' }, zast);
  adresZdjecia(sciezka).then((u) => {
    if (!u) { zast.textContent = 'Zdjęcie pojawi się po połączeniu z internetem.'; zast.classList.add('wizja__zastepnik--tekst'); return; }
    img.src = u;
    img.addEventListener('load', () => kont.replaceChildren(img), { once: true });
  });
  return kont;
}

/** Zmniejsza zdjęcie i zapisuje jako JPEG (canvas nie przenosi EXIF, więc znika np. lokalizacja). @param {File} plik @returns {Promise<Blob>} */
export async function przygotujZdjecie(plik) {
  const url = URL.createObjectURL(plik);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise((ok, zle) => { img.onload = ok; img.onerror = () => zle(new Error('Nie udało się odczytać zdjęcia. Spróbuj JPEG albo PNG.')); img.src = url; });
    const skala = Math.min(1, MAKS_PX / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * skala));
    c.height = Math.max(1, Math.round(img.naturalHeight * skala));
    const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, zle) => c.toBlob((b) => (b ? ok(b) : zle(new Error('Nie udało się przygotować zdjęcia.'))), 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function init() {
  $('#tab-zdjecie').addEventListener('click', () => otworzKafelek(null, 'image'));
  $('#tab-cytat').addEventListener('click', () => otworzKafelek(null, 'quote'));
  $('#tab-slowo').addEventListener('click', () => otworzKafelek(null, 'word'));
  $('#tab-pokaz').addEventListener('click', async () => pokaz(await posortowane()));
}

async function posortowane() {
  return (await db.wszystkie('vision_items')).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.created_at).localeCompare(String(b.created_at)));
}

export async function render() {
  const [kafelki, cele] = await Promise.all([posortowane(), db.wszystkie('goals')]);
  const obszary = OBSZARY.filter((o) => kafelki.some((k) => k.area === o.id));
  if (filtr && !obszary.some((o) => o.id === filtr)) filtr = '';
  /** @type {HTMLButtonElement} */ ($('#tab-pokaz')).disabled = !kafelki.length;
  $('#tab-filtry').replaceChildren(...(obszary.length > 1 ? [h('div', { class: 'chipy chipy--filtr', role: 'group', 'aria-label': 'Obszar' },
    [{ id: '', nazwa: 'Wszystko' }, ...obszary].map((o) => h('button', {
      type: 'button', class: 'chip-filtr', 'aria-pressed': String(filtr === o.id), text: o.nazwa,
      on: { click: () => { filtr = o.id; render(); } },
    })))] : []));
  const widoczne = kafelki.filter((k) => !filtr || k.area === filtr);
  if (!kafelki.length) {
    $('#tab-siatka').replaceChildren(h('div', { class: 'wizja-pusta' },
      h('p', { class: 'wizja-pusta__tytul', text: 'Jak ma wyglądać Twój rok?' }),
      h('p', { text: 'Dodaj zdjęcia miejsc, ludzi i chwil, do których zmierzasz, cytaty, które Cię niosą, i słowa na ten rok. Każdy kafelek możesz przypiąć do celu.' }),
      h('ul', { class: 'punkty drobny' }, ['zdjęcie miejsca, do którego chcesz pojechać', 'cytat na trudniejsze dni', 'jedno słowo na rok, np. „Spokój”', 'jak chcesz się czuć w swoim domu'].map((t) => h('li', { text: t })))));
    return;
  }
  const ruch = !bezRuchu();
  const siatka = h('div', { class: 'wizja-siatka korkowa' }, widoczne.map((k, i) => {
    const el = kafelek(k, cele);
    el.dataset.id = k.id;
    if (ruch && !pierwszeRysowanie.has(k.id)) el.style.animationDelay = `${Math.min(i, 12) * 70}ms`;
    else el.classList.add('wizja--bez-wejscia');
    pierwszeRysowanie.add(k.id);
    return el;
  }));
  przeciaganie(siatka);
  $('#tab-siatka').replaceChildren(siatka, kafelki.length > 1 ? h('p', { class: 'drobny tablica-wskazowka', text: 'Przytrzymaj kafelek i przeciągnij, żeby zmienić kolejność.' }) : '');
}

/** Kafelki już przypięte (animacja przypinania tylko przy pierwszym pojawieniu się). */
const pierwszeRysowanie = new Set();
/** Po przeciągnięciu nie otwieramy podglądu. */
let poPrzeciagnieciu = false;

/**
 * Zmiana kolejności przytrzymaniem i przeciągnięciem (myszą i palcem). Kafelek „odpina się”, przesuwa w siatce
 * i po puszczeniu przypina w nowym miejscu; kolejność zapisuje się w polu sort.
 * @param {HTMLElement} siatka
 */
function przeciaganie(siatka) {
  /** @type {HTMLElement|null} */ let chwycony = null;
  /** @type {ReturnType<typeof setTimeout>|undefined} */ let zegar;
  let x0 = 0, y0 = 0;
  const pusc = async () => {
    clearTimeout(zegar);
    if (!chwycony) return;
    const el = chwycony; chwycony = null;
    el.classList.remove('wizja--chwycona'); el.classList.add('wizja--przypieta');
    setTimeout(() => el.classList.remove('wizja--przypieta'), 600);
    poPrzeciagnieciu = true; setTimeout(() => { poPrzeciagnieciu = false; }, 50);
    const ids = [.../** @type {NodeListOf<HTMLElement>} */ (siatka.querySelectorAll('.wizja'))].map((x) => x.dataset.id);
    const wszystkie = await db.wszystkie('vision_items');
    const poId = new Map(wszystkie.map((k) => [k.id, k]));
    const stareSort = ids.map((id) => poId.get(id)?.sort ?? 0).sort((a, b) => a - b);
    for (const [i, id] of ids.entries()) {
      const k = poId.get(id);
      const nowy = stareSort[i] === stareSort[i - 1] ? (stareSort[i - 1] ?? 0) + i : stareSort[i];
      if (k && k.sort !== nowy) await db.zapisz('vision_items', { ...k, sort: nowy });
    }
  };
  siatka.addEventListener('pointerdown', (e) => {
    const k = /** @type {HTMLElement} */ (e.target).closest('.wizja');
    if (!k || e.button > 0) return;
    x0 = e.clientX; y0 = e.clientY;
    zegar = setTimeout(() => {
      chwycony = /** @type {HTMLElement} */ (k);
      chwycony.classList.add('wizja--chwycona');
      navigator.vibrate?.(12);
    }, 380);
  });
  siatka.addEventListener('pointermove', (e) => {
    if (!chwycony) { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) clearTimeout(zegar); return; }
    e.preventDefault();
    const pod = /** @type {HTMLElement|undefined} */ (document.elementsFromPoint(e.clientX, e.clientY).find((x) => x instanceof HTMLElement && x.classList.contains('wizja') && x !== chwycony));
    if (!pod) return;
    const lista = [...siatka.children];
    if (lista.indexOf(pod) < lista.indexOf(chwycony)) pod.before(chwycony); else pod.after(chwycony);
  });
  // iOS: po chwyceniu blokujemy przewijanie strony, żeby palec przesuwał kafelek.
  siatka.addEventListener('touchmove', (e) => { if (chwycony) e.preventDefault(); }, { passive: false });
  siatka.addEventListener('pointerup', pusc);
  siatka.addEventListener('pointercancel', pusc);
  siatka.addEventListener('contextmenu', (e) => { if (chwycony || zegar) e.preventDefault(); });
  siatka.addEventListener('click', (e) => { if (poPrzeciagnieciu) { e.stopPropagation(); e.preventDefault(); } }, true);
}

/** Kafelek na tablicy. @param {any} k @param {any[]} cele */
function kafelek(k, cele) {
  const cel = cele.find((c) => c.id === k.goal_id);
  const obszar = OBSZARY.find((o) => o.id === k.area);
  const etykieta = [k.kind === 'image' ? `Zdjęcie: ${k.title ?? 'bez podpisu'}` : k.kind === 'quote' ? `Cytat: ${k.body ?? ''}` : `Słowo: ${k.title ?? ''}`, cel ? `cel: ${cel.title}` : ''].filter(Boolean).join(', ');
  const przechyl = `wizja--p${(hashuj(k.id) % 5) + 1}`;
  const stopka = (cel || obszar) ? h('span', { class: 'wizja__znacznik', text: cel ? `🎯 ${cel.title}` : obszar?.nazwa }) : null;
  if (k.kind === 'image') {
    return h('button', { type: 'button', class: `wizja wizja--zdjecie ${przechyl}`, 'aria-label': etykieta, on: { click: () => podglad(k) } },
      k.storage_path ? zdjecie(k.storage_path, '') : null,
      k.title ? h('span', { class: 'wizja__podpis', text: k.title }) : null, stopka);
  }
  const el = h('button', { type: 'button', class: `wizja wizja--${k.kind === 'quote' ? 'cytat' : 'slowo'} ${przechyl}`, 'aria-label': etykieta, on: { click: () => podglad(k) } },
    k.kind === 'quote'
      ? [h('span', { class: 'wizja__cytat', text: `„${k.body ?? ''}”` }), k.author ? h('span', { class: 'wizja__autor', text: `— ${k.author}` }) : null]
      : h('span', { class: 'wizja__slowo', text: k.title ?? '' }),
    stopka);
  tlo(el, k);
  return el;
}

/** Ustawia kolory tła kafelka przez CSSOM. @param {HTMLElement} el @param {any} k */
function tlo(el, k) {
  const [a, b, t] = /** @type {any} */ (TLA)[k.color] ?? TLA.zmierzch;
  el.style.setProperty('--t1', a);
  el.style.setProperty('--t2', b);
  el.style.setProperty('--tt', t);
}

/** @param {string} s */
const hashuj = (s) => { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };

/** Podgląd kafelka: duże zdjęcie albo cytat, powiązany cel z postępem, edycja. @param {any} k */
async function podglad(k) {
  const d = await db.wczytajPostepy();
  const cel = d.cele.find((c) => c.id === k.goal_id);
  const postep = cel ? postepCelu(cel, d.kamienie, d.nawyki, d.logi, ymd(), { wpisy: d.wpisy, epizody: d.epizody, ksiazki: d.ksiazki }) : null;
  const tresc = k.kind === 'image'
    ? h('figure', { class: 'wizja-podglad' }, k.storage_path ? zdjecie(k.storage_path, k.title ?? 'Zdjęcie z tablicy marzeń', 'wizja-podglad__zdjecie') : null, k.title ? h('figcaption', { text: k.title }) : null)
    : (() => {
      const el = h('div', { class: `wizja-podglad wizja-podglad--${k.kind === 'quote' ? 'cytat' : 'slowo'}` },
        k.kind === 'quote' ? [h('p', { class: 'wizja__cytat', text: `„${k.body ?? ''}”` }), k.author ? h('p', { class: 'wizja__autor', text: `— ${k.author}` }) : null]
          : h('p', { class: 'wizja__slowo', text: k.title ?? '' }));
      tlo(el, k);
      return el;
    })();
  const edytuj = h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Edytuj', on: { click: () => otworzKafelek(k, k.kind) } });
  okno(k.kind === 'image' ? (k.title || 'Zdjęcie') : k.kind === 'quote' ? 'Cytat' : 'Słowo na ten rok', [
    tresc,
    cel ? h('div', { class: 'wizja-cel' },
      h('p', {}, '🎯 ', h('strong', { text: cel.title }), postep != null ? ` · ${Math.round(postep * 100)}%` : ''),
      h('a', { class: 'btn btn-drugorzedny btn-maly', href: '#rok', 'data-zamknij': '', text: 'Przejdź do celów' })) : null,
  ], null, { usun: edytuj, klasa: 'dialog--szeroki' });
}

/** Dodawanie i edycja kafelka. @param {any|null} k @param {'image'|'quote'|'word'} rodzaj */
export async function otworzKafelek(k, rodzaj) {
  const rok = Number(ymd().slice(0, 4));
  const cele = (await db.wszystkie('goals')).filter((c) => c.status !== 'dropped' && c.year >= rok - 1);
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  /** @type {Blob|null} */ let nowe = null;
  const podgladZdj = h('div', { class: 'wizja-wybor__podglad' }, k?.storage_path ? zdjecie(k.storage_path, 'Obecne zdjęcie') : h('span', { class: 'drobny', text: 'Nie wybrano zdjęcia' }));
  const plik = /** @type {HTMLInputElement} */ (h('input', { id: 'tab-plik', type: 'file', accept: 'image/*', class: 'sr-only' }));
  plik.addEventListener('change', async () => {
    const f = plik.files?.[0];
    if (!f) return;
    blad.hidden = true;
    try {
      nowe = await przygotujZdjecie(f);
      const u = URL.createObjectURL(nowe);
      const img = h('img', { class: 'wizja__zdjecie', alt: 'Wybrane zdjęcie', src: u });
      podgladZdj.replaceChildren(img);
    } catch (e) { pokazBlad(blad, /** @type {Error} */ (e).message); }
  });
  const tytulP = /** @type {HTMLInputElement} */ (h('input', { id: 'tab-tytul', type: 'text', maxlength: rodzaj === 'word' ? 40 : 120, value: k?.title ?? '',
    placeholder: rodzaj === 'word' ? 'np. Spokój, Odwaga, Lekkość' : 'np. Lizbona we wrześniu' }));
  const trescP = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'tab-tresc', rows: 3, maxlength: 400 }));
  trescP.value = k?.body ?? '';
  const autorP = /** @type {HTMLInputElement} */ (h('input', { id: 'tab-autor', type: 'text', maxlength: 120, value: k?.author ?? '' }));
  const obszar = /** @type {HTMLSelectElement} */ (h('select', { id: 'tab-obszar' }, h('option', { value: '', text: '— bez obszaru —' }), OBSZARY.map((o) => h('option', { value: o.id, text: o.nazwa, selected: k?.area === o.id }))));
  const cel = /** @type {HTMLSelectElement} */ (h('select', { id: 'tab-cel' }, h('option', { value: '', text: '— bez celu —' }), cele.map((c) => h('option', { value: c.id, text: `${c.title} (${c.year})`, selected: k?.goal_id === c.id }))));
  cel.addEventListener('change', () => { const c = cele.find((x) => x.id === cel.value); if (c && !obszar.value) obszar.value = c.area; });
  const nazwaTla = 'tab-tlo';
  const tla = h('fieldset', { class: 'kolory' }, h('legend', { text: 'Tło' }), ...Object.entries(TLA).map(([v, [a, b]]) => {
    const kropka = h('span', { class: 'kolory__kropka' });
    kropka.style.background = `linear-gradient(135deg, ${a}, ${b})`;
    return h('label', { class: 'kolory__opcja' }, h('input', { type: 'radio', name: nazwaTla, value: v, checked: (k?.color ?? 'zmierzch') === v }), kropka, h('span', { class: 'sr-only', text: /** @type {any} */ (NAZWY_TLA)[v] }));
  }));
  const usun = k ? /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly', text: 'Usuń' })) : null;
  if (k && usun) dwaDotkniecia(usun, async () => {
    const przywroc = await db.usunZCofnieciem([['vision_items', k.id]]);
    zamknijOkno();
    // Zdjęcie w chmurze i w pamięci urządzenia znika dopiero, gdy minie czas na „Cofnij”.
    toastCofnij('Usunięto z tablicy', przywroc, { poCzasie: async () => {
      if (!k.storage_path) return;
      if (zalogowany()) await klient.storage.from(BUCKET).remove([k.storage_path]).catch(() => {});
      await db.usunObraz(k.storage_path);
    } });
  });
  const tytuly = { image: k ? 'Zdjęcie' : 'Nowe zdjęcie', quote: k ? 'Cytat' : 'Nowy cytat', word: k ? 'Słowo' : 'Słowo na ten rok' };
  okno(tytuly[rodzaj], [
    rodzaj === 'image' ? h('div', { class: 'pole wizja-wybor' }, podgladZdj, plik,
      h('label', { for: 'tab-plik', class: 'btn btn-drugorzedny', text: k ? 'Zmień zdjęcie' : 'Wybierz zdjęcie' }),
      h('p', { class: 'drobny', text: 'Zdjęcie zostanie zmniejszone, a dane o miejscu i aparacie usunięte. Trafia do prywatnego miejsca na Twoim koncie.' })) : null,
    rodzaj === 'quote' ? pole('tab-tresc', 'Cytat', trescP) : null,
    rodzaj === 'quote' ? pole('tab-autor', 'Autor (opcjonalnie)', autorP) : null,
    rodzaj !== 'quote' ? pole('tab-tytul', rodzaj === 'word' ? 'Słowo albo krótka fraza' : 'Podpis (opcjonalnie)', tytulP) : null,
    h('div', { class: 'pola-2' }, pole('tab-obszar', 'Obszar', obszar), pole('tab-cel', 'Cel', cel)),
    rodzaj !== 'image' ? tla : null,
    blad,
  ], async () => {
    if (rodzaj === 'quote' && !trescP.value.trim()) { pokazBlad(blad, 'Wpisz cytat.'); trescP.focus(); return; }
    if (rodzaj === 'word' && !tytulP.value.trim()) { pokazBlad(blad, 'Wpisz słowo.'); tytulP.focus(); return; }
    if (rodzaj === 'image' && !nowe && !k?.storage_path) { pokazBlad(blad, 'Wybierz zdjęcie.'); return; }
    let sciezka = k?.storage_path ?? null;
    if (nowe) {
      const u = biezacyUzytkownik();
      if (!zalogowany() || !u || !navigator.onLine) { pokazBlad(blad, 'Do dodania zdjęcia potrzebne jest połączenie z internetem i zalogowanie.'); return; }
      const nowaSciezka = `${u.id}/${uuid()}.jpg`;
      const { error } = await klient.storage.from(BUCKET).upload(nowaSciezka, nowe, { contentType: 'image/jpeg', upsert: false });
      if (error) {
        pokazBlad(blad, /bucket|not found/i.test(error.message) ? 'Brak miejsca na zdjęcia w bazie. Administrator musi uruchomić migrację 0014_storage_tablica.sql.' : `Nie udało się wysłać zdjęcia: ${error.message}`);
        return;
      }
      await db.zapiszObraz(nowaSciezka, nowe);
      if (sciezka) { await klient.storage.from(BUCKET).remove([sciezka]).catch(() => {}); await db.usunObraz(sciezka); adresy.delete(sciezka); }
      sciezka = nowaSciezka;
    }
    const max = Math.max(0, ...(await db.wszystkie('vision_items')).map((x) => x.sort ?? 0));
    await db.zapisz('vision_items', {
      ...(k ?? { sort: max + 1 }), kind: rodzaj, storage_path: sciezka,
      title: rodzaj === 'quote' ? null : tytulP.value.trim() || null,
      body: rodzaj === 'quote' ? trescP.value.trim() : null,
      author: rodzaj === 'quote' ? autorP.value.trim() || null : null,
      area: obszar.value || null, goal_id: cel.value || null,
      color: rodzaj === 'image' ? null : /** @type {HTMLInputElement|null} */ (document.querySelector(`input[name="${nazwaTla}"]:checked`))?.value ?? 'zmierzch',
    });
    zamknijOkno();
    if (location.hash.split('?')[0] !== '#tablica') location.hash = '#tablica';
  }, { usun });
}

/** Pokaz slajdów na pełnym ekranie (strzałki, Esc, dotknięcie = dalej). @param {any[]} kafelki */
function pokaz(kafelki) {
  if (!kafelki.length) return;
  let i = 0;
  /** @type {number|undefined} */ let zegar;
  const scena = h('div', { class: 'pokaz__scena' });
  const licznik = h('p', { class: 'pokaz__licznik', 'aria-live': 'polite' });
  const zamknij = () => { clearInterval(zegar); document.removeEventListener('keydown', klawisze); nakladka.remove(); powrot?.focus(); };
  const pokazSlajd = (/** @type {number} */ n) => {
    i = (n + kafelki.length) % kafelki.length;
    const k = kafelki[i];
    const slajd = h('div', { class: `pokaz__slajd${bezRuchu() ? '' : ' pokaz__slajd--ruch'}` });
    if (k.kind === 'image') slajd.append(k.storage_path ? zdjecie(k.storage_path, k.title ?? 'Zdjęcie', 'pokaz__zdjecie') : '', k.title ? h('p', { class: 'pokaz__podpis', text: k.title }) : '');
    else {
      slajd.classList.add('pokaz__slajd--tekst');
      slajd.append(...(k.kind === 'quote' ? [h('p', { class: 'wizja__cytat', text: `„${k.body ?? ''}”` }), k.author ? h('p', { class: 'wizja__autor', text: `— ${k.author}` }) : ''] : [h('p', { class: 'wizja__slowo', text: k.title ?? '' })]));
      tlo(slajd, k);
    }
    const stary = scena.firstElementChild;
    scena.append(slajd);
    if (stary) { stary.classList.add('pokaz__slajd--znika'); setTimeout(() => stary.remove(), 900); }
    licznik.textContent = `${i + 1} z ${kafelki.length}`;
  };
  const restart = () => { clearInterval(zegar); zegar = window.setInterval(() => pokazSlajd(i + 1), 6000); };
  const klawisze = (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Escape') zamknij();
    else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); pokazSlajd(i + 1); restart(); }
    else if (e.key === 'ArrowLeft') { pokazSlajd(i - 1); restart(); }
  };
  const powrot = /** @type {HTMLElement|null} */ (document.activeElement);
  const zamknijBtn = h('button', { type: 'button', class: 'pokaz__zamknij', 'aria-label': 'Zamknij pokaz', text: '✕', on: { click: zamknij } });
  const nakladka = h('div', { class: 'pokaz', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pokaz tablicy marzeń' },
    scena, licznik,
    h('button', { type: 'button', class: 'pokaz__strzalka pokaz__strzalka--lewo', 'aria-label': 'Poprzedni', text: '‹', on: { click: () => { pokazSlajd(i - 1); restart(); } } }),
    h('button', { type: 'button', class: 'pokaz__strzalka pokaz__strzalka--prawo', 'aria-label': 'Następny', text: '›', on: { click: () => { pokazSlajd(i + 1); restart(); } } }),
    zamknijBtn);
  scena.addEventListener('click', () => { pokazSlajd(i + 1); restart(); });
  document.addEventListener('keydown', klawisze);
  document.body.append(nakladka);
  pokazSlajd(0);
  restart();
  zamknijBtn.focus();
}

/**
 * Inspiracja dnia na ekranie Dziś: jeden kafelek wybrany według daty.
 * @param {HTMLElement} kontener @param {string} data
 */
export async function renderInspiracja(kontener, data) {
  const kafelki = await posortowane();
  const sekcja = /** @type {HTMLElement} */ (kontener.closest('section'));
  if (!kafelki.length) { sekcja.hidden = true; return; }
  sekcja.hidden = false;
  const k = kafelki[hashuj(data) % kafelki.length];
  const el = h('a', { href: '#tablica', class: `inspiracja inspiracja--${k.kind}`, 'aria-label': 'Inspiracja dnia z tablicy marzeń. Otwórz tablicę.' },
    k.kind === 'image' && k.storage_path ? zdjecie(k.storage_path, '', 'inspiracja__zdjecie') : null,
    h('span', { class: 'inspiracja__tekst', text: k.kind === 'quote' ? `„${k.body ?? ''}”${k.author ? ` — ${k.author}` : ''}` : (k.title ?? '') }));
  if (k.kind !== 'image') tlo(el, k);
  kontener.replaceChildren(el);
}

