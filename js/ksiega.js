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
import { sekcjaCytatow, usunCytatyKsiazki } from './cytaty.js';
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
      await usunOkladke(k.cover_path);
      await usunCytatyKsiazki(k.id);
      await db.usun('books', k.id);
      toast(`Usunięto: ${k.title}`);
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
  scena.classList.toggle('ksiega-scena--waska', waski);
  document.body.append(scena);
  document.body.classList.add('bez-przewijania');
  const powrot = /** @type {HTMLElement|null} */ (document.activeElement);

  // 1. Grzbiet wysuwa się z półki.
  if (zrodlo && ruch) { zrodlo.classList.add('grzbiet--wysuniety'); await czekaj(220); }
  // 2. Książka leci z miejsca na półce na środek, obracając się okładką (FLIP), 3. okładka się otwiera.
  const cel = ksiega.getBoundingClientRect();
  if (zrodlo && ruch) {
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

