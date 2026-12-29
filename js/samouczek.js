// @ts-check
/**
 * Samouczek (0.21.0): dymki nad przyciskami. Podświetla kolejne miejsca, sam przechodzi między ekranami
 * i pokazuje tylko części włączone w „Co śledzę”. Pełny przy pierwszym uruchomieniu (i z Ustawień),
 * rozdział bieżącego ekranu pod przyciskiem „?” u góry.
 */
import { $, h } from './utils.js';
import { wlaczony, elementZdrowia, bezPlanu, zapiszTryb } from './tryb.js';
import { bezRuchu } from './animacje.js';

export const WERSJA_SAMOUCZKA = '0.21';

/**
 * @typedef {{ ekran: string, sel: string, tytul: string, tekst: string, warunek?: () => boolean }} Krok
 */
const dz = (/** @type {string} */ id) => () => wlaczony(id);
const el = (/** @type {string} */ id) => () => elementZdrowia(id);

/** Rozdziały: klucz = ekran, na którym działa „?”. @type {Record<string, Krok[]>} */
const ROZDZIALY = {
  ogolne: [
    { ekran: 'dzis', sel: '.nawigacja', tytul: 'Menu na dole', tekst: 'Tu przełączasz się między częściami aplikacji. Widzisz tylko te, które są włączone w „Co śledzę”.' },
    { ekran: 'dzis', sel: '#pomoc', tytul: 'Pomoc na każdym ekranie', tekst: 'Nie wiesz, co gdzie jest? Dotknij „?”, a pokażę, jak działa ekran, na którym jesteś.' },
    { ekran: 'dzis', sel: '#szukaj', tytul: 'Wyszukiwarka', tekst: 'Lupa szuka we wszystkim naraz: książkach, cytatach, Dzienniku wdzięczności, notatkach, nawykach, celach i zadaniach.' },
    { ekran: 'dzis', sel: '#status-sync', tytul: 'Zapis i synchronizacja', tekst: 'Wszystko zapisuje się od razu na telefonie, a potem na Twoim koncie. Kropka pokazuje, czy dane są już zsynchronizowane.' },
    { ekran: 'dzis', sel: '#link-ustawienia', tytul: 'Ustawienia', tekst: 'Tu zmienisz, co śledzisz, motyw, kopie zapasowe i dane konta. Tu też uruchomisz ten samouczek jeszcze raz.' },
  ],
  dzis: [
    { ekran: 'dzis', sel: '#ekran-dzis .naglowek-dnia', tytul: 'Twój dzień', tekst: 'Ekran Dziś zbiera wszystko na dziś. Strzałkami cofniesz się do wczoraj, jeśli chcesz coś uzupełnić.' },
    { ekran: 'dzis', sel: '#dzis-poziom', tytul: 'Poziom i roślinka', tekst: 'Za nawyki, zadania, książki i cele dostajesz punkty XP. Dotknij poziomu, żeby zobaczyć swoją roślinkę i jak będzie rosła.', warunek: () => !bezPlanu() },
    { ekran: 'dzis', sel: '#dzis-twoj-rok .twoj-rok-wejscie', tytul: 'Twój rok', tekst: 'W grudniu tu czeka podsumowanie roku w kartach. Każdą kartę możesz zapisać jako obrazek.' },
    { ekran: 'dzis', sel: '#dzis-twoj-tydzien .twoj-rok-wejscie', tytul: 'Twój tydzień', tekst: 'W niedzielę i poniedziałek tu czeka krótkie podsumowanie tygodnia. W Tygodniu otworzysz je dla każdego tygodnia.' },
    { ekran: 'dzis', sel: '.sekcja--nawyki-dnia', tytul: 'Nawyki na dziś', tekst: 'Dotknij nawyku, żeby go odhaczyć. Nawyki z liczbą (np. strony, szklanki wody) mają przyciski + i −. Raz w tygodniu możesz „Odpuść dziś” bez utraty serii.', warunek: dz('nawyki') },
    { ekran: 'dzis', sel: '.sekcja--kolo-karta', tytul: 'Nowy kwartał', tekst: 'Na początku kwartału przypomnę o kole życia. „Później” chowa kartę do następnego kwartału.', warunek: dz('kolo') },
    { ekran: 'dzis', sel: '.sekcja--cytat', tytul: 'Cytat dnia', tekst: 'Codziennie jeden z cytatów zapisanych w Twoich książkach.', warunek: dz('ksiazki') },
    { ekran: 'dzis', sel: '#dzis-seria', tytul: 'Seria w aplikacji', tekst: 'Dni z rzędu z jakąkolwiek aktywnością: nawyk, wpis, zadanie albo wdzięczność. Za długie serie są odznaki.' },
    { ekran: 'dzis', sel: '.sekcja--wdziecznosc', tytul: 'Dziennik wdzięczności', tekst: 'Codziennie do 3 rzeczy, za które czujesz wdzięczność. Gdy brak weny, pomoże pytanie (↻ losuje inne). Zapisuje się samo.', warunek: dz('wdziecznosc') },
    { ekran: 'dzis', sel: '.sekcja--zadania-dnia', tytul: 'Zadania na dziś', tekst: 'Zadania z planu tygodnia. Zrobione odhaczasz tutaj, a nowe dodajesz w Tygodniu.', warunek: dz('tydzien') },
    { ekran: 'dzis', sel: '.sekcja--leki-dnia', tytul: 'Leki i suplementy', tekst: 'Plan dawek na dziś. Odhaczasz przyjęte, a lek doraźny dodajesz przyciskiem obok. Później zapytam, czy pomógł.', warunek: el('leki') },
    { ekran: 'dzis', sel: '#form-wpis [data-el="sen"]', tytul: 'Sen', tekst: 'Godzina zaśnięcia i pobudki albo sama liczba godzin. Do tego jakość snu i wybudzenia.', warunek: el('sen') },
    { ekran: 'dzis', sel: '#form-wpis [data-el="samopoczucie"]', tytul: 'Samopoczucie', tekst: 'Nastrój, energia i stres w skali 1–5. Wystarczy jedno dotknięcie w każdym wierszu.', warunek: el('samopoczucie') },
    { ekran: 'dzis', sel: '#form-wpis fieldset[data-el="znaczniki"]', tytul: 'Znaczniki dnia', tekst: 'Zaznacz, co się działo: kawa, trening, okres, dużo pracy. Z nich powstają zależności w Wykresach.', warunek: el('znaczniki') },
    { ekran: 'dzis', sel: '#ekran-dzis section[data-el="dolegliwosci"]', tytul: 'Dolegliwości', tekst: 'Ból głowy, infekcja albo inny objaw? Dodaj go tutaj: zapiszesz, kiedy się zaczął, jak był silny i co pomogło.', warunek: el('dolegliwosci') },
  ],
  nawyki: [
    { ekran: 'nawyki', sel: '#nawyki-dodaj', tytul: 'Nowy nawyk', tekst: 'Dodaj nawyk: codziennie, kilka razy w tygodniu albo w wybrane dni. Może mieć liczbę, np. 8 szklanek wody.' },
    { ekran: 'nawyki', sel: '#nawyki-gotowe', tytul: 'Gotowe nawyki z animacją', tekst: 'Ponad 30 gotowych nawyków, każdy z własną animacją na ekranie Dziś. Dotknij, a formularz wypełni się sam.' },
    { ekran: 'nawyki', sel: '#nawyki-ogrod', tytul: 'Twój ogród', tekst: 'Każdy nawyk to roślina. Rośnie, gdy go wykonujesz. Ogród zmienia się z porą dnia, pogodą i porą roku.' },
    { ekran: 'nawyki', sel: '#nawyki-lista', tytul: 'Lista nawyków', tekst: 'Seria, skuteczność z 30 dni i kalendarz. Dotknij nawyku, żeby go zmienić albo zarchiwizować.' },
  ],
  tydzien: [
    { ekran: 'tydzien', sel: '#tydz-szybki', tytul: 'Szybki wpis', tekst: 'Napisz po prostu „dentysta wt 16:00”, a zadanie samo trafi na wtorek o 16:00.' },
    { ekran: 'tydzien', sel: '#tydz-dni', tytul: 'Siedem dni', tekst: 'Zadania na każdy dzień tygodnia. Strzałki u góry przełączają tygodnie.' },
    { ekran: 'tydzien', sel: '#tydz-podsumowanie', tytul: 'Podsumowanie tygodnia', tekst: 'Na koniec tygodnia trzy krótkie pytania: co się udało, co było trudne i co dalej.' },
  ],
  rok: [
    { ekran: 'rok', sel: '#ekran-rok .podnawigacja', tytul: 'Zakładki Roku', tekst: 'Rok ma kilka zakładek: Cele, Tablica marzeń, Półka z książkami i Koło życia. Widzisz te, które są włączone.' },
    { ekran: 'rok', sel: '#rok-podsumowanie .twoj-rok-wejscie', tytul: 'Twój rok', tekst: 'Podsumowanie roku w kartach. Za poprzednie lata dostępne zawsze: przełącz rok strzałkami u góry.' },
    { ekran: 'rok', sel: '#rok-dodaj-cel', tytul: 'Cele na rok', tekst: 'Wybierz 3 najważniejsze cele. Postęp liczy się sam: z kamieni milowych, nawyków, książek albo danych o zdrowiu.' },
    { ekran: 'rok', sel: '#rok-os', tytul: 'Oś czasu', tekst: 'Projekty i kamienie milowe na tle roku. Osiągnięty kamień zatyka flagę.' },
    { ekran: 'rok', sel: '#rok-piksele', tytul: 'Rok w pikselach', tekst: 'Każdy dzień roku jako kratka w kolorze nastroju, energii, snu albo nawyków. Dotknij kratki, żeby zobaczyć ten dzień.' },
    { ekran: 'rok', sel: '#rok-kwartaly', tytul: 'Przeglądy kwartalne', tekst: 'Raz na kwartał krótkie podsumowanie: co działa i co zmienić.' },
  ],
  tablica: [
    { ekran: 'tablica', sel: '#ekran-tablica .przyciski', tytul: 'Tablica marzeń', tekst: 'Dodaj zdjęcie, cytat albo słowo na rok. Karteczki możesz przeciągać jak na tablicy korkowej.' },
    { ekran: 'tablica', sel: '#tab-pokaz', tytul: 'Pokaz', tekst: 'Pokaz slajdów z całej tablicy. Jedna inspiracja codziennie pojawia się też na ekranie Dziś.' },
  ],
  ksiazki: [
    { ekran: 'ksiazki', sel: '#ks-dodaj', tytul: 'Dodaj książkę', tekst: 'Wklej link z Lubimyczytać, a tytuł, autor, opis i okładka uzupełnią się same. Możesz też dodać zdjęcie okładki.' },
    { ekran: 'ksiazki', sel: '#ks-teraz', tytul: 'Czytam teraz', tekst: 'Dopisuj przeczytane strony przyciskiem +10 albo otwórz książkę i przesuń suwak. Strony liczą się też do nawyku czytania.' },
    { ekran: 'ksiazki', sel: '#ks-polka', tytul: 'Półka', tekst: 'Przeczytane w danym roku. Dotknij grzbietu, a książka wysunie się i otworzy. W środku są notatki, cytaty (także ze zdjęcia strony), opis i przycisk „Odłóż”.' },
    { ekran: 'ksiazki', sel: '#ks-regal', tytul: 'Regał wszystkich lat', tekst: 'Wszystkie przeczytane książki naraz, półka na każdy rok.' },
    { ekran: 'ksiazki', sel: '#ks-staty', tytul: 'Statystyki czytania', tekst: 'Strony i książki w miesiącach, ulubiony autor i gatunek, najdłuższa i najszybciej przeczytana, Twoje tempo.' },
    { ekran: 'ksiazki', sel: '#ks-chce', tytul: 'Chcę przeczytać i odłożone', tekst: '„Zaczynam” przenosi książkę do czytanych. Niżej jest zwinięta lista odłożonych z przyciskiem „Wznów czytanie”.' },
  ],
  kolo: [
    { ekran: 'kolo', sel: '.kolo-przyciski', tytul: 'Koło życia', tekst: 'Quiz (ok. 6 minut) albo szybka ocena suwakami. Na końcu możesz poprawić wynik i zapisać przemyślenia.' },
    { ekran: 'kolo', sel: '#kolo-porownaj', tytul: 'Porównanie', tekst: 'Wybierz, z którym wcześniejszym kołem porównać. Przerywana linia i strzałki pokazują zmianę.' },
    { ekran: 'kolo', sel: '#kolo-wynik', tytul: 'Na czym się skupić', tekst: 'Pod kołem znajdziesz 3 obszary do pracy i małe kroki, które jednym dotknięciem staną się nawykiem, zadaniem albo celem.' },
  ],
  historia: [
    { ekran: 'historia', sel: '#ekran-historia h1', tytul: 'Historia', tekst: 'Wszystkie wpisy dzień po dniu. Dotknij dnia, żeby go poprawić.' },
    { ekran: 'wykresy', sel: '#ekran-wykresy h1', tytul: 'Wykresy i zależności', tekst: 'Sen, nastrój i objawy w czasie oraz zależności, np. czy po gorszym śnie częściej boli głowa. Stąd wydrukujesz raport dla lekarza.' },
    { ekran: 'leki', sel: '#ekran-leki h1', tytul: 'Leki', tekst: 'Lista leków i suplementów z planem dawek.', warunek: el('leki') },
    { ekran: 'badania', sel: '#ekran-badania h1', tytul: 'Badania', tekst: 'Wyniki badań. Zdjęcie albo PDF z laboratorium odczytasz na telefonie, bez wysyłania pliku nikomu.', warunek: el('badania') },
  ],
};
ROZDZIALY.wykresy = ROZDZIALY.historia;
ROZDZIALY.leki = ROZDZIALY.historia;
ROZDZIALY.badania = ROZDZIALY.historia;

/** Kolejność pełnego samouczka. */
const PELNY = /** @type {[string, (() => boolean)?][]} */ ([['ogolne'], ['dzis'], ['nawyki', dz('nawyki')], ['tydzien', dz('tydzien')], ['rok', dz('cele')],
  ['tablica', dz('tablica')], ['ksiazki', dz('ksiazki')], ['kolo', dz('kolo')], ['historia', dz('zdrowie')]]);

const czekaj = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** Czeka, aż element pojawi się i będzie widoczny (ekran mógł się dopiero renderować). @param {string} sel */
async function znajdz(sel) {
  for (let i = 0; i < 40; i++) {
    const e = /** @type {HTMLElement|null} */ (document.querySelector(sel));
    if (e && e.getClientRects().length && e.offsetWidth + e.offsetHeight > 0 && getComputedStyle(e).visibility !== 'hidden') return e;
    await czekaj(60);
  }
  return null;
}

/** @type {(() => void)|null} */
let zakoncz = null;
export const trwa = () => !!zakoncz;

/**
 * Uruchamia samouczek. Bez argumentu: pełny; z nazwą ekranu: rozdział tego ekranu.
 * @param {string} [ekran] @returns {Promise<boolean>} true, gdy dotarto do końca
 */
export async function uruchomSamouczek(ekran) {
  zakoncz?.();
  const kroki = (ekran ? (ekran === 'dzis' ? [ROZDZIALY.ogolne, ROZDZIALY.dzis] : [ROZDZIALY[ekran] ?? []]) : PELNY.filter(([, w]) => !w || w()).map(([k]) => ROZDZIALY[k]))
    .flat().filter((k) => !k.warunek || k.warunek());
  if (!kroki.length) return false;
  const start = location.hash || '#dzis';
  const dziura = h('div', { class: 'samouczek__dziura', 'aria-hidden': 'true' });
  const tytul = h('h2', { id: 'samouczek-tytul', class: 'samouczek__tytul' });
  const tekst = h('p', { class: 'samouczek__tekst' });
  const licznik = h('span', { class: 'samouczek__licznik' });
  const wstecz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Wstecz' }));
  const dalej = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-glowny btn-maly', text: 'Dalej' }));
  const pomin = h('button', { type: 'button', class: 'link samouczek__pomin', text: 'Pomiń' });
  const dymek = h('div', { class: 'samouczek__dymek', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'samouczek-tytul', 'aria-live': 'polite' },
    h('div', { class: 'samouczek__gora' }, licznik, pomin), tytul, tekst, h('div', { class: 'samouczek__przyciski' }, wstecz, dalej));
  const warstwa = h('div', { class: 'samouczek' }, dziura, dymek);
  document.body.append(warstwa);
  document.body.classList.add('samouczek-trwa');

  let i = 0;
  let nr = 0; // chroni przed nałożeniem się kroków przy szybkim klikaniu
  /** @type {HTMLElement|null} */ let cel = null;
  /** @type {(v: boolean) => void} */ let rozwiaz = () => {};
  const wynik = new Promise((r) => { rozwiaz = r; });

  const ustaw = () => {
    if (!cel) return;
    const r = cel.getBoundingClientRect();
    const m = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = Math.max(4, r.top - m);
    const bottom = Math.min(vh - 4, r.bottom + m);
    Object.assign(dziura.style, { left: `${Math.max(4, r.left - m)}px`, top: `${top}px`, width: `${Math.min(vw - 8, r.width + 2 * m)}px`, height: `${Math.max(24, bottom - top)}px` });
    const dh = dymek.offsetHeight;
    const dw = Math.min(360, vw - 24);
    dymek.style.width = `${dw}px`;
    dymek.style.left = `${Math.min(vw - dw - 12, Math.max(12, r.left + r.width / 2 - dw / 2))}px`;
    if (vh - bottom >= dh + 20) dymek.style.top = `${bottom + 12}px`;
    else if (top >= dh + 20) dymek.style.top = `${top - dh - 12}px`;
    else dymek.style.top = `${Math.max(12, vh - dh - 90)}px`;
  };

  const koniec = (/** @type {boolean} */ doKonca) => {
    window.removeEventListener('resize', ustaw);
    window.removeEventListener('scroll', ustaw, true);
    document.removeEventListener('keydown', klawisze, true);
    warstwa.classList.add('samouczek--znika');
    document.body.classList.remove('samouczek-trwa');
    setTimeout(() => warstwa.remove(), bezRuchu() ? 0 : 250);
    zakoncz = null;
    if (!ekran && location.hash !== start) location.hash = start;
    if (!ekran) zapiszTryb({ samouczek: WERSJA_SAMOUCZKA }).catch(() => {});
    rozwiaz(doKonca);
  };
  zakoncz = () => koniec(false);

  const pokaz = async (/** @type {number} */ kierunek) => {
    const moj = ++nr;
    const k = kroki[i];
    if ((location.hash.slice(1).split('?')[0] || 'dzis') !== k.ekran) location.hash = `#${k.ekran}`;
    warstwa.classList.add('samouczek--szuka');
    const e = await znajdz(k.sel);
    if (moj !== nr || !zakoncz) return;
    if (!e) { // element niewidoczny (np. pusta sekcja): pomijamy krok
      i += kierunek;
      if (i < 0) i = 0;
      if (i >= kroki.length) { koniec(true); return; }
      await pokaz(kierunek || 1);
      return;
    }
    cel = e;
    const r = e.getBoundingClientRect();
    const fixed = getComputedStyle(e).position === 'fixed' || !!e.closest('.nawigacja, .gora');
    if (!fixed) e.scrollIntoView({ block: r.height > window.innerHeight * 0.6 ? 'start' : 'center', behavior: 'auto' });
    await czekaj(30);
    if (moj !== nr) return;
    tytul.textContent = k.tytul;
    tekst.textContent = k.tekst;
    licznik.textContent = `${i + 1} z ${kroki.length}`;
    wstecz.disabled = i === 0;
    dalej.textContent = i === kroki.length - 1 ? 'Gotowe' : 'Dalej';
    warstwa.classList.remove('samouczek--szuka');
    ustaw();
    requestAnimationFrame(ustaw);
    dalej.focus({ preventScroll: true });
  };

  /** @param {KeyboardEvent} e */
  function klawisze(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); koniec(false); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); dalej.click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (!wstecz.disabled) wstecz.click(); }
    else if (e.key === 'Tab') { // fokus zostaje w dymku
      const f = /** @type {HTMLElement[]} */ ([pomin, wstecz, dalej].filter((b) => !(/** @type {HTMLButtonElement} */ (b)).disabled));
      const idx = f.indexOf(/** @type {HTMLElement} */ (document.activeElement));
      e.preventDefault();
      f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  }
  dalej.addEventListener('click', () => { if (i >= kroki.length - 1) koniec(true); else { i++; pokaz(1); } });
  wstecz.addEventListener('click', () => { if (i > 0) { i--; pokaz(-1); } });
  pomin.addEventListener('click', () => koniec(false));
  window.addEventListener('resize', ustaw);
  window.addEventListener('scroll', ustaw, true);
  document.addEventListener('keydown', klawisze, true);
  await pokaz(1);
  return wynik;
}

/** Przycisk „?” u góry: rozdział ekranu, na którym jesteś. */
export function zainicjujPomoc() {
  $('#pomoc').addEventListener('click', () => {
    const ekran = location.hash.slice(1).split('?')[0] || 'dzis';
    uruchomSamouczek(ROZDZIALY[ekran] ? ekran : undefined);
  });
}
