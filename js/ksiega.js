// @ts-check
/**
 * Otwarta książka (0.18.0): grzbiet wysuwa się z półki, książka obraca się okładką do Ciebie, leci na środek
 * i otwiera jak prawdziwa. Rozkładówka: po lewej okładka, postęp i „Co zostało w Tobie?”, po prawej strony z suwakiem,
 * +5/+10/+25 (z kartkowaniem), tempo i „Skończona”. Zamknięcie odwraca animację i odstawia książkę na miejsce.
 * Wszystko respektuje „ogranicz ruch” (wtedy od razu stan końcowy).
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { zmienStan, zdarzenia } from './czytanie.js';
import { sekcjaCytatow, usunKsiazke } from './cytaty.js';
import { h, toast, bezPowtorzen, dwaDotkniecia } from './utils.js';
import { wartosciNawyku } from './postepy.js';
import { ustawWartosc } from './nawyki.js';
import { bezRuchu } from './animacje.js';
import { adresZdjecia } from './tablica.js';
import { uzupelnijZLinku, linkLubimy, usunOkladke } from './lubimyczytac.js';

/** Kolory okładek: [główny, ciemniejszy, akcent]. */
export const OKLADKI = Object.freeze({
  sliwka: ['#6B4F9E', '#4E3878', '#E8C77A'], lawenda: ['#9C8CE0', '#7563C4', '#FFF4D6'], roz: ['#D97EA4', '#B55A82', '#FFF0D0'],
  brzoskwinia: ['#E9976B', '#C4704A', '#3A2240'], miod: ['#D8A93F', '#A97F22', '#3A2240'], mieta: ['#5FB48C', '#3D8C68', '#FFF6DA'],
  morze: ['#4E8FBF', '#2F6D9A', '#F7E7B5'], grafit: ['#4A4E63', '#2E3142', '#E8C77A'], wino: ['#8E3B4F', '#6A2637', '#F3D48A'], las: ['#2F6B4F', '#1F4D38', '#EAD08A'],
});
export const NAZWY_KOLOROW = { sliwka: 'Śliwka', lawenda: 'Lawenda', roz: 'Róż', brzoskwinia: 'Brzoskwinia', miod: 'Miód', mieta: 'Mięta', morze: 'Morze', grafit: 'Grafit', wino: 'Wino', las: 'Las' };

/** @param {string} s */
export const hashuj = (s) => { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };

/** Kolor książki (z zapisu albo stały z id). @param {any} k @returns {keyof typeof OKLADKI} */
export function kolor(k) {
  if (k.color && k.color in OKLADKI) return k.color;
  if (/^#[0-9a-f]{6}$/i.test(k.color ?? '')) return /** @type {any} */ (k.color);
  const klucze = /** @type {(keyof typeof OKLADKI)[]} */ (Object.keys(OKLADKI));
  return klucze[hashuj(k.id ?? k.title) % klucze.length];
}

/** Ustawia zmienne kolorów książki. @param {HTMLElement} el @param {any} k */
export function barwy(el, k) {
  const [a, b, c] = /^#[0-9a-f]{6}$/i.test(k.color ?? '') ? barwyZHex(k.color) : OKLADKI[kolor(k)];
  el.style.setProperty('--k1', a); el.style.setProperty('--k2', b); el.style.setProperty('--k3', c);
}

/**
 * Trzy odcienie z koloru odczytanego z okładki: główny, ciemniejszy (cień grzbietu) i jasny albo ciemny tekst.
 * @param {string} hex
 */
export function barwyZHex(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const ciemniej = `#${[r, g, b].map((x) => Math.round(x * 0.72).toString(16).padStart(2, '0')).join('')}`;
  const jasnosc = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return [hex, ciemniej, jasnosc > 0.6 ? '#2B2340' : '#FFF4D6'];
}

/** Wzór okładki (0–3) z id: pasy, ramka, koło, fala. @param {any} k */
const wzor = (k) => hashuj(`${k.id}w`) % 4;

/** Okładka (front). @param {any} k @param {string} [klasa] */
export function okladka(k, klasa = 'okladka') {
  const el = h('div', { class: `${klasa} okladka--w${wzor(k)}`, 'aria-hidden': 'true' },
    h('span', { class: 'okladka__ozdoba' }),
    h('span', { class: 'okladka__tytul', text: k.title }),
    k.author ? h('span', { class: 'okladka__autor', text: k.author }) : null);
  barwy(el, k);
  // Zdjęcie okładki (0.19.0) przykrywa rysowaną okładkę, gdy się wczyta; bez internetu zostaje rysowana.
  if (k.cover_path) {
    adresZdjecia(k.cover_path).then((u) => {
      if (!u) return;
      const img = /** @type {HTMLImageElement} */ (h('img', { class: 'okladka__zdjecie', alt: '', src: u, decoding: 'async' }));
      img.addEventListener('load', () => el.classList.add('okladka--ze-zdjeciem'), { once: true });
      el.append(img);
    });
  }
  return el;
}

/** Nawyk czytania (jednostka „stron”, „str.”). @param {any[]} nawyki */
export const nawykCzytania = (nawyki) => nawyki.find((n) => n.active !== false && !n.special && /^str/i.test(n.unit ?? ''));

/**
 * Dodaje przeczytane strony: zapis w książce i w nawyku czytania (dziś). Zwraca nową stronę.
 * @param {any} k @param {number} nowa
 */
export async function ustawStrone(k, nowa) {
  const razem = Number(k.pages_total) || 9999;
  nowa = Math.max(0, Math.min(razem, Math.round(nowa)));
  const roznica = nowa - (Number(k.pages_read) || 0);
  if (!roznica) return { nowa, roznica: 0, nawyk: null };
  // Strony dopisane do książki z „Chcę przeczytać” albo odłożonej = czytanie (wznowione) od dziś.
  const stan = roznica > 0 && (k.status === 'want' || k.status === 'dropped') ? zmienStan(k, 'reading') : {};
  const zapisana = await db.zapisz('books', { ...k, pages_read: nowa, started_on: k.started_on ?? ymd(), ...stan });
  Object.assign(k, zapisana);
  let nawyk = null;
  if (roznica > 0) {
    const [nawyki, logi] = await Promise.all([db.wszystkie('habits'), db.wszystkie('habit_logs')]);
    nawyk = nawykCzytania(nawyki);
    if (nawyk) await ustawWartosc(nawyk, ymd(), (wartosciNawyku(logi, nawyk.id).get(ymd()) ?? 0) + roznica);
  }
  return { nowa, roznica, nawyk };
}

/** Tempo: ile stron dziennie (cel nawyku czytania albo 20) i kiedy koniec. @param {any} k @param {any} nawyk */
function tempo(k, nawyk) {
  const zostalo = Math.max(0, (Number(k.pages_total) || 0) - (Number(k.pages_read) || 0));
  if (!k.pages_total) return 'Dodaj liczbę stron, a policzę, kiedy skończysz.';
  if (!zostalo) return 'Ostatnia strona za Tobą!';
  const dziennie = Number(nawyk?.target) || 20;
  const dni = Math.ceil(zostalo / dziennie);
  const koniec = new Date(); koniec.setDate(koniec.getDate() + dni);
  return `Zostało ${zostalo} ${zostalo === 1 ? 'strona' : 'stron'}. Przy ${dziennie} dziennie skończysz ${koniec.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })}.`;
}

/** @type {HTMLElement|null} */ let otwarta = null;

/**
 * Otwiera książkę z animacją. `zrodlo` to element na półce (grzbiet albo okładka), z którego książka „wychodzi”.
 * @param {any} k @param {HTMLElement|null} zrodlo
 * @param {{ onEdytuj: (k: any) => void, onSkonczona: (k: any, miejsce: DOMRect) => Promise<void> }} akcje
 */
export async function otworzKsiege(k, zrodlo, akcje) {
  if (otwarta) return;
  if (k.status === 'done' && k.pages_total && k.pages_read == null) k = { ...k, pages_read: k.pages_total }; // tylko do wyświetlenia
  const ruch = !bezRuchu();
  const nawyk = nawykCzytania(await db.wszystkie('habits'));
  const razem = Number(k.pages_total) || 0;
  const procent = () => (razem ? Math.round(((Number(k.pages_read) || 0) / razem) * 100) : 0);

  // --- Lewa strona (odwrót okładki): miniatura, postęp, notatka.
  const notatka = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'ksiega-notatka', rows: 6, maxlength: 2000, placeholder: 'Zdanie, myśl, osoba, której ją polecisz…' }));
  notatka.value = k.note ?? '';
  notatka.addEventListener('change', async () => { Object.assign(k, await db.zapisz('books', { ...k, note: notatka.value.trim() || null })); });
  const procentEl = h('span', { class: 'ksiega__procent', text: `${procent()}% przeczytane` });
  const lewa = h('div', { class: 'ksiega__strona ksiega__strona--lewa' },
    h('div', { class: 'ksiega__miniatura' }, okladka(k, 'okladka okladka--mini'), h('span', { class: 'drobny', text: 'Z Twojej półki' }), procentEl),
    h('label', { for: 'ksiega-notatka', class: 'ksiega__pytanie', text: 'Co zostało w Tobie?' }), notatka);

  // --- Prawa strona: tytuł, suwak stron, przyciski, tempo.
  const liczbaStron = h('span', { class: 'ksiega__strony-liczba' });
  const suwak = /** @type {HTMLInputElement} */ (h('input', { type: 'range', min: 0, max: razem || 1, step: 1, value: String(Number(k.pages_read) || 0), class: 'ksiega__suwak', 'aria-label': 'Na której jesteś stronie', disabled: !razem }));
  const tempoEl = h('p', { class: 'ksiega__tempo', 'aria-live': 'polite' });
  const kartki = h('div', { class: 'ksiega__kartki', 'aria-hidden': 'true' });
  const odswiez = () => {
    liczbaStron.textContent = razem ? `${Number(k.pages_read) || 0} / ${razem} stron` : `strona ${Number(k.pages_read) || 0}`;
    suwak.value = String(Number(k.pages_read) || 0);
    suwak.style.setProperty('--p', `${procent()}%`);
    procentEl.textContent = `${procent()}% przeczytane`;
    tempoEl.textContent = tempo(k, nawyk);
  };
  /** Kartkowanie: kilka kartek przewraca się od prawej do lewej. @param {number} ile */
  const kartkuj = (ile) => {
    if (!ruch) return;
    for (let i = 0; i < Math.min(6, Math.max(1, ile)); i++) {
      const kartka = h('span', { class: 'kartka' });
      kartka.style.animationDelay = `${i * 110}ms`;
      kartki.append(kartka);
      setTimeout(() => kartka.remove(), 900 + i * 110);
    }
  };
  const dodaj = bezPowtorzen(async (/** @type {number} */ n, /** @type {DOMRect} */ miejsce) => {
    const poprzednia = Number(k.pages_read) || 0;
    const { nowa, roznica, nawyk: n2 } = await ustawStrone(k, poprzednia + n);
    if (!roznica) return;
    kartkuj(Math.ceil(Math.abs(roznica) / 5));
    odswiez();
    toast(`${roznica > 0 ? '+' : ''}${roznica} str.${n2 ? ` · dopisane do nawyku „${n2.name}”` : ''}`);
    if (razem && nowa >= razem && poprzednia < razem) await zakoncz(miejsce);
  }, 250);
  suwak.addEventListener('input', () => { liczbaStron.textContent = `${suwak.value} / ${razem} stron`; suwak.style.setProperty('--p', `${(Number(suwak.value) / (razem || 1)) * 100}%`); });
  suwak.addEventListener('change', () => dodaj(Number(suwak.value) - (Number(k.pages_read) || 0), suwak.getBoundingClientRect()));
  const plus = (/** @type {number} */ n) => h('button', { type: 'button', class: 'ksiega__plus', text: `+${n}`, 'aria-label': `Dodaj ${n} stron`,
    on: { click: (/** @type {Event} */ e) => dodaj(n, /** @type {HTMLElement} */ (e.currentTarget).getBoundingClientRect()) } });
  const skonczBtn = h('button', { type: 'button', class: 'btn btn-glowny btn-maly', text: k.status === 'done' ? 'Przeczytana ✓' : 'Skończona!', disabled: k.status === 'done',
    on: { click: (/** @type {Event} */ e) => zakoncz(/** @type {HTMLElement} */ (e.currentTarget).getBoundingClientRect()) } });
  // Cytaty (0.22.0): wczytywane osobno, odświeżane po dodaniu albo zmianie.
  const cytatyEl = h('div', { class: 'ksiega__cytaty-miejsce' });
  const odswiezCytaty = () => { sekcjaCytatow(k, odswiezCytaty).then((el) => cytatyEl.replaceChildren(el)).catch(() => {}); };
  odswiezCytaty();
  const prawa = h('div', { class: 'ksiega__strona ksiega__strona--prawa' },
    kartki,
    h('h2', { class: 'ksiega__tytul', id: 'ksiega-tytul', text: k.title }),
    k.author ? h('p', { class: 'ksiega__autor', text: k.author }) : null,
    k.series || k.genre ? h('p', { class: 'ksiega__seria' },
      k.series ? h('span', { text: `${k.series}${k.series_no ? `, tom ${String(k.series_no).replace('.', ',')}` : ''}` }) : null,
      k.genre ? h('span', { class: 'ksiega__gatunek', text: k.genre }) : null) : null,
    k.status === 'done' ? h('p', { class: 'ksiega__przeczytana', text: `Przeczytana${k.finished_on ? ` ${new Date(`${k.finished_on}T12:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}${k.rating ? ` · ${'★'.repeat(k.rating)}${'☆'.repeat(5 - k.rating)}` : ''}` }) : null,
    h('div', { class: 'ksiega__postep' }, liczbaStron, suwak),
    razem && k.status !== 'done' ? h('div', { class: 'ksiega__plusy' }, plus(5), plus(10), plus(25)) : null,
    tempoEl,
    k.description ? h('details', { class: 'ksiega__opis rozwin' }, h('summary', { text: 'Opis książki' }), h('p', { text: k.description })) : null,
    historiaCzytania(),
    cytatyEl,
    k.url ? h('a', { class: 'ksiega__link', href: k.url, target: '_blank', rel: 'noopener noreferrer', text: 'Lubimyczytać ↗' }) : formularzLinku(),
    h('div', { class: 'ksiega__akcje' }, k.status === 'done' ? null : skonczBtn, przyciskStanu(),
      h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Edytuj', on: { click: () => { zamknij(); akcje.onEdytuj(k); } } }),
      przyciskUsun()),
    // Na wąskim ekranie lewa strona (notatka) pokazuje się tu, pod spodem.
    h('div', { class: 'ksiega__dol-mobilny' }));

  /** Historia czytania (0.20.0): gdy książka była przerywana albo jest odłożona. */
  function historiaCzytania() {
    const z = zdarzenia(k);
    if (z.length < 2 || (z.length === 2 && z[1].rodzaj === 'koniec')) return null;
    return h('details', { class: 'ksiega__historia rozwin', open: k.status === 'dropped' }, h('summary', { text: 'Historia czytania' }),
      h('ol', { class: 'historia-czytania' }, ...z.map((x) => h('li', { class: `historia-czytania__${x.rodzaj}` }, h('strong', { text: x.co }), ` ${x.kiedy}`))));
  }

  /** „⏸ Odłóż” przy czytanej książce, „▶ Wznów czytanie” przy odłożonej (0.20.0). */
  function przyciskStanu() {
    if (k.status !== 'reading' && k.status !== 'dropped') return null;
    const wznow = k.status === 'dropped';
    return h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: wznow ? '▶ Wznów czytanie' : '⏸ Odłóż',
      on: { click: async () => {
        await zamknij(false);
        await db.zapisz('books', { ...k, ...zmienStan(k, wznow ? 'reading' : 'dropped') });
        toast(wznow ? `Wracasz do „${k.title}”. Miłego czytania!` : `Odłożona: „${k.title}”. Wznowisz ją z listy „Odłożone”.`);
      } } });
  }

  /** Usunięcie książki z otwartej książki (0.19.2): dwa dotknięcia, potem książka znika z półki. */
  function przyciskUsun() {
    const b = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-niebezpieczny btn-maly ksiega__usun', 'aria-label': `Usuń książkę: ${k.title}`, text: '🗑 Usuń' }));
    dwaDotkniecia(b, async () => {
      await zamknij(false);
      await usunKsiazke(k, usunOkladke);
    }, 'Na pewno usunąć?');
    return b;
  }

  /** Dla książek bez linku: wklej link do Lubimyczytać i pobierz opis, okładkę i liczbę stron (0.19.1). */
  function formularzLinku() {
    const pole = /** @type {HTMLInputElement} */ (h('input', { type: 'url', inputmode: 'url', id: 'ksiega-link', placeholder: 'https://lubimyczytac.pl/ksiazka/…', autocomplete: 'off' }));
    const stan = h('p', { class: 'drobny', role: 'status' });
    const przycisk = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Pobierz' }));
    przycisk.addEventListener('click', async () => {
      if (!linkLubimy(pole.value)) { stan.textContent = 'Wklej link do strony książki z lubimyczytac.pl.'; stan.className = 'blad'; pole.focus(); return; }
      przycisk.disabled = true; stan.className = 'drobny'; stan.textContent = 'Pobieram dane z Lubimyczytać…';
      try {
        const { ksiazka, co, uwaga } = await uzupelnijZLinku(k, pole.value.trim());
        toast(co.length ? `Dodano: ${co.join(', ')}` : 'Zapisano link');
        if (uwaga) toast(uwaga);
        await zamknij(false);
        otworzKsiege(ksiazka, null, akcje);
      } catch (e) {
        stan.className = 'blad'; stan.textContent = /** @type {Error} */ (e).message; przycisk.disabled = false;
        console.warn('Lubimyczytać:', e);
      }
    });
    return h('details', { class: 'ksiega__lubimy' }, h('summary', { text: '+ Link do Lubimyczytać (opis i okładka)' }),
      h('label', { for: 'ksiega-link', class: 'sr-only', text: 'Link do książki w Lubimyczytać' }),
      h('div', { class: 'szybki__wiersz' }, pole, przycisk), stan);
  }

  // --- Okładka (front + odwrót = lewa strona) i rozkładówka.
  const front = okladka(k, 'okladka ksiega__front');
  const okladkaEl = h('div', { class: 'ksiega__okladka' }, front, h('div', { class: 'ksiega__odwrot' }, lewa));
  const ksiega = h('div', { class: 'ksiega', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ksiega-tytul' }, prawa, okladkaEl);
  barwy(ksiega, k);
  const zamknijBtn = h('button', { type: 'button', class: 'ksiega__zamknij', 'aria-label': 'Zamknij książkę', text: '✕' });
  const tlo = h('div', { class: 'ksiega-tlo' });
  const scena = h('div', { class: 'ksiega-scena' }, tlo, h('div', { class: 'ksiega-uchwyt' }, ksiega), zamknijBtn);
  otwarta = scena;
  odswiez();

  // Na telefonie lewa strona trafia pod prawą (rozkładówka byłaby za ciasna).
  const waski = window.matchMedia('(max-width: 640px)').matches;
  if (waski) /** @type {HTMLElement} */ (prawa.querySelector('.ksiega__dol-mobilny')).append(lewa);
  // Telefon (0.25.0): zamiast przewijania w dół — kartki do przewracania (dotknięcie brzegu, przesunięcie palcem, strzałki).
  if (waski) stronicuj(prawa, lewa);
  scena.classList.toggle('ksiega-scena--waska', waski);
  // Do startu lotu książka jest niewidoczna — inaczej na chwilę mignęłaby w pełnym rozmiarze na środku.
  const lot = Boolean(zrodlo && ruch);
  if (lot) { ksiega.style.opacity = '0'; tlo.style.opacity = '0'; }
  document.body.append(scena);
  document.body.classList.add('bez-przewijania');
  // Komputer (0.26.0): prawa strona zamiast przewijania dostaje kartki, jeśli jej treść się nie mieści.
  // Sprawdzamy przy otwarciu, po doczytaniu cytatów i po rozwinięciu opisu albo cytatów — wtedy książka od razu
  // przewraca się na kartkę z rozwiniętą treścią.
  const kartkujGdyTrzeba = (/** @type {Element|null} */ rozwiniety = null) => {
    if (waski || prawa.classList.contains('ksiega__strona--kartki') || prawa.scrollHeight <= prawa.clientHeight + 8) return;
    const idzDo = stronicuj(prawa, null);
    if (rozwiniety) requestAnimationFrame(() => idzDo(rozwiniety));
  };
  kartkujGdyTrzeba();
  setTimeout(() => kartkujGdyTrzeba(), 700); // cytaty doczytują się chwilę później
  if (!waski) prawa.addEventListener('toggle', (e) => { if (/** @type {HTMLDetailsElement} */ (e.target).open) kartkujGdyTrzeba(/** @type {Element} */ (e.target)); }, true);
  const powrot = /** @type {HTMLElement|null} */ (document.activeElement);

  // 1. Grzbiet wysuwa się z półki.
  if (zrodlo && ruch) { zrodlo.classList.add('grzbiet--wysuniety'); await czekaj(220); }
  // 2. Książka leci z miejsca na półce na środek, obracając się okładką (FLIP), 3. okładka się otwiera.
  const cel = ksiega.getBoundingClientRect();
  if (zrodlo && lot) {
    const r = zrodlo.getBoundingClientRect();
    const szerZamknietej = cel.width / (waski ? 1 : 2);
    const srodekX = waski ? cel.left + cel.width / 2 : cel.left + cel.width * 0.75;
    const dx = r.left + r.width / 2 - srodekX, dy = r.top + r.height / 2 - (cel.top + cel.height / 2);
    const skala = Math.max(0.12, r.height / cel.height);
    ksiega.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${skala}) rotateY(78deg)`, opacity: 0.6 },
      { transform: `translate(${waski ? 0 : -szerZamknietej / 2}px, 0) scale(1) rotateY(0deg)`, opacity: 1 },
    ], { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.25, 1)', fill: 'forwards' });
    tlo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' });
    ksiega.style.opacity = ''; tlo.style.opacity = '';
    await czekaj(540);
    ksiega.getAnimations().forEach((a) => a.cancel());
  }
  scena.classList.add('ksiega-scena--otwarta');
  if (ruch) {
    okladkaEl.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], { duration: 750, easing: 'cubic-bezier(0.45, 0.05, 0.2, 1)' });
    if (!waski) ksiega.animate([{ transform: `translateX(${-cel.width / 4}px)` }, { transform: 'translateX(0)' }], { duration: 750, easing: 'cubic-bezier(0.45, 0.05, 0.2, 1)' });
  }
  zamknijBtn.focus();

  const klawisz = (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Escape') zamknij(); };
  document.addEventListener('keydown', klawisz);
  zamknijBtn.addEventListener('click', () => zamknij());
  tlo.addEventListener('click', () => zamknij());

  /** Zamknięcie: okładka się zamyka, książka wraca na półkę. */
  async function zamknij(naPolke = true) {
    if (!otwarta) return;
    otwarta = null;
    document.removeEventListener('keydown', klawisz);
    if (document.activeElement === notatka) notatka.dispatchEvent(new Event('change'));
    if (ruch) {
      scena.classList.remove('ksiega-scena--otwarta');
      const zamykanie = okladkaEl.animate([{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], { duration: 520, easing: 'cubic-bezier(0.45, 0.05, 0.2, 1)', fill: 'forwards' });
      if (!waski) ksiega.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-cel.width / 4}px)` }], { duration: 520, fill: 'forwards' });
      await zamykanie.finished.catch(() => {});
      const r = naPolke && zrodlo?.isConnected ? zrodlo.getBoundingClientRect() : null;
      const teraz = ksiega.getBoundingClientRect();
      const anim = r
        ? ksiega.animate([{ transform: `translateX(${waski ? 0 : -cel.width / 4}px)`, opacity: 1 },
          { transform: `translate(${r.left + r.width / 2 - (teraz.left + teraz.width * (waski ? 0.5 : 0.75))}px, ${r.top + r.height / 2 - (teraz.top + teraz.height / 2)}px) scale(${Math.max(0.12, r.height / teraz.height)}) rotateY(80deg)`, opacity: 0.4 }],
        { duration: 420, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' })
        : ksiega.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.9)' }], { duration: 250, fill: 'forwards' });
      tlo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
      await anim.finished.catch(() => {});
      zrodlo?.classList.remove('grzbiet--wysuniety');
    }
    scena.remove();
    document.body.classList.remove('bez-przewijania');
    powrot?.focus?.();
  }

  /** @param {DOMRect} miejsce */
  async function zakoncz(miejsce) {
    await zamknij(false);
    await akcje.onSkonczona(k, miejsce);
  }
}

const czekaj = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** Mini-animacja kartkowania na kafelku nawyku czytania. @param {HTMLElement} kafelek */
export function kartkujKafelek(kafelek) {
  if (bezRuchu()) return;
  const r = kafelek.getBoundingClientRect();
  const el = h('div', { class: 'mini-ksiazka', 'aria-hidden': 'true' },
    h('span', { class: 'mini-ksiazka__lewa' }), h('span', { class: 'mini-ksiazka__prawa' }),
    ...[0, 1, 2, 3].map((i) => { const k = h('span', { class: 'mini-ksiazka__kartka' }); k.style.animationDelay = `${120 + i * 120}ms`; return k; }));
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top + r.height / 2}px`;
  document.body.append(el);
  setTimeout(() => el.remove(), 1400);
}


/**
 * Dzieli prawą stronę otwartej książki na kartki (telefon): 1. tytuł, postęp i przyciski; 2. „Co zostało w Tobie?”
 * i historia; 3. cytaty; 4. opis i link. Każda kartka mieści się na ekranie; kolejna to przewrócenie kartki.
 * @param {HTMLElement} prawa @param {HTMLElement|null} lewa null na komputerze (lewa strona zostaje obok)
 */
function stronicuj(prawa, lewa) {
  // Komputer (0.26.0): lewa strona zostaje na miejscu, kartkujemy tylko prawą — gdy jej treść się nie mieści.
  const wez = (/** @type {string} */ sel) => /** @type {HTMLElement[]} */ ([...prawa.querySelectorAll(`:scope > ${sel}`)]);
  const opis = wez('.ksiega__opis');
  opis.forEach((d) => d.setAttribute('open', ''));
  const tresci = [
    { nazwa: 'Książka', el: wez(`.ksiega__tytul, .ksiega__autor, .ksiega__seria, .ksiega__przeczytana, .ksiega__postep, .ksiega__plusy, .ksiega__tempo, .ksiega__akcje${lewa ? '' : ', .ksiega__historia'}`) },
    { nazwa: 'Co zostało w Tobie', el: lewa ? [lewa, ...wez('.ksiega__historia')] : [] },
    { nazwa: 'Cytaty', el: wez('.ksiega__cytaty-miejsce') },
    { nazwa: 'Opis', el: [...opis, ...wez('.ksiega__link, .ksiega__formularz-linku, form, .ksiega__dol-mobilny ~ *').filter((x) => !x.classList.contains('ksiega__dol-mobilny'))] },
  ].filter((x) => x.el.length);
  // Pozostałe elementy (np. formularz linku) dołączają do ostatniej kartki.
  const uzyte = new Set(tresci.flatMap((x) => x.el));
  for (const e of /** @type {HTMLElement[]} */ ([...prawa.children])) if (!uzyte.has(e) && !e.matches('.ksiega__kartki, .ksiega__dol-mobilny, h2')) tresci[tresci.length - 1].el.push(e);
  prawa.querySelector('.ksiega__dol-mobilny')?.remove();
  const kartki = tresci.map((x, i) => h('section', { class: 'kartka-mobilna', 'aria-label': `Strona ${i + 1} z ${tresci.length}: ${x.nazwa}`, hidden: i > 0 }, ...x.el));
  const licznik = h('span', { class: 'kartki-nav__licznik', 'aria-live': 'polite' });
  const wstecz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'kartki-nav__przycisk', 'aria-label': 'Poprzednia strona', text: '‹' }));
  const dalej = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'kartki-nav__przycisk', 'aria-label': 'Następna strona', text: '›' }));
  const brzegL = h('button', { type: 'button', class: 'kartki-brzeg kartki-brzeg--lewy', 'aria-hidden': 'true', tabindex: -1 });
  const brzegP = h('button', { type: 'button', class: 'kartki-brzeg kartki-brzeg--prawy', 'aria-hidden': 'true', tabindex: -1 });
  const stos = h('div', { class: 'kartki-stos' }, ...kartki, brzegL, brzegP);
  prawa.append(stos, h('nav', { class: 'kartki-nav', 'aria-label': 'Strony książki' }, wstecz, licznik, dalej));
  prawa.classList.add('ksiega__strona--kartki');
  let i = 0, trwa = false;
  const pokaz = () => {
    licznik.textContent = `${i + 1} / ${kartki.length} · ${tresci[i].nazwa}`;
    wstecz.disabled = i === 0; dalej.disabled = i === kartki.length - 1;
    brzegL.hidden = i === 0; brzegP.hidden = i === kartki.length - 1;
  };
  const idz = async (/** @type {number} */ kier, /** @type {number|null} */ cel = null) => {
    const nowa = cel ?? i + kier;
    if (cel != null) kier = Math.sign(cel - i) || 1;
    if (trwa || nowa === i || nowa < 0 || nowa >= kartki.length) return;
    trwa = true;
    const stara = kartki[i], nastepna = kartki[nowa];
    nastepna.hidden = false;
    if (!bezRuchu()) {
      // Dalej: obecna kartka obraca się w lewo jak strona; wstecz: poprzednia wraca na wierzch.
      const obracana = kier > 0 ? stara : nastepna;
      obracana.classList.add('kartka-mobilna--obraca');
      const klatki = [{ transform: 'perspective(1400px) rotateY(0deg)' }, { transform: 'perspective(1400px) rotateY(-100deg)', opacity: 0.4 }];
      await obracana.animate(kier > 0 ? klatki : [...klatki].reverse(), { duration: 480, easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)' }).finished.catch(() => {});
      obracana.classList.remove('kartka-mobilna--obraca');
    }
    stara.hidden = true;
    i = nowa; trwa = false;
    nastepna.scrollTop = 0;
    pokaz();
  };
  wstecz.addEventListener('click', () => idz(-1));
  dalej.addEventListener('click', () => idz(1));
  brzegL.addEventListener('click', () => idz(-1));
  brzegP.addEventListener('click', () => idz(1));
  let x0 = 0, y0 = 0, t0 = 0;
  stos.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
  stos.addEventListener('pointerup', (e) => {
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (Date.now() - t0 < 700 && Math.abs(dx) > 50 && Math.abs(dy) < Math.abs(dx) * 0.6 && !/** @type {HTMLElement} */ (e.target).closest('input, textarea, select')) idz(dx < 0 ? 1 : -1);
  });
  prawa.addEventListener('keydown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('input, textarea, select')) return; if (e.key === 'ArrowRight') idz(1); else if (e.key === 'ArrowLeft') idz(-1); });
  pokaz();
  requestAnimationFrame(rozbijDlugiOpis);

  /**
   * Długi opis nie przewija się w okienku, tylko przechodzi na kolejne kartki (0.26.0): akapity (a w razie potrzeby zdania)
   * trafiają na następną kartkę, gdy ta się zapełni. Link i formularz zostają na ostatniej kartce opisu.
   */
  function rozbijDlugiOpis() {
    const p = prawa.querySelector('.kartka-mobilna .ksiega__opis p');
    const kartka = /** @type {HTMLElement|null} */ (p?.closest('.kartka-mobilna'));
    if (!p || !kartka || !prawa.isConnected) return;
    const ukryta = kartka.hidden;
    kartka.hidden = false; kartka.style.visibility = ukryta ? 'hidden' : '';
    const przepelniona = () => kartka.scrollHeight > kartka.clientHeight + 4;
    if (!przepelniona()) { kartka.hidden = ukryta; kartka.style.visibility = ''; return; }
    // Bez „lookbehind” w wyrażeniu — starsze Safari go nie znają.
    const kawalki = ((p.textContent ?? '').match(/[\s\S]*?(?:\n\n|[.!?…]\s+|$)/g) ?? []).filter((x) => x.length);
    const reszta = [...kartka.children].filter((e) => !e.contains(p) && e.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_PRECEDING);
    reszta.forEach((e) => e.remove());
    /** @type {HTMLElement[]} */ const nowe = [];
    let biezaca = kartka, biezacyP = /** @type {HTMLElement} */ (p);
    biezacyP.textContent = '';
    for (const kawalek of kawalki) {
      const przed = biezacyP.textContent;
      biezacyP.textContent = przed + kawalek;
      if (biezaca.scrollHeight > biezaca.clientHeight + 4 && przed.trim()) {
        biezacyP.textContent = przed.trimEnd();
        biezacyP = h('p', { class: 'ksiega__opis-ciag', text: kawalek.trimStart() });
        biezaca = h('section', { class: 'kartka-mobilna' }, biezacyP);
        biezaca.style.visibility = 'hidden';
        stos.insertBefore(biezaca, brzegL);
        nowe.push(biezaca);
      }
    }
    biezaca.append(...reszta);
    kartka.hidden = ukryta; kartka.style.visibility = '';
    if (!nowe.length) return;
    const j = kartki.indexOf(kartka);
    nowe.forEach((k) => { k.hidden = true; k.style.visibility = ''; });
    kartki.splice(j + 1, 0, ...nowe);
    tresci.splice(j + 1, 0, ...nowe.map(() => ({ nazwa: `${tresci[j].nazwa} (ciąg dalszy)`, el: [] })));
    kartki.forEach((k, x) => k.setAttribute('aria-label', `Strona ${x + 1} z ${kartki.length}: ${tresci[x].nazwa}`));
    pokaz();
  }

  /** Przewraca na kartkę z danym elementem. @param {Element} el */
  return (el) => { const j = kartki.findIndex((k) => k.contains(el)); if (j >= 0) idz(0, j); };
}
