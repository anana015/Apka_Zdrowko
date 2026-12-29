// @ts-check
/**
 * „Co nowego” (0.27.0): po aktualizacji okienko z nowościami od wersji, której używano ostatnio na tym urządzeniu.
 * Przy pierwszej instalacji nic się nie pokazuje (zapamiętujemy tylko wersję). Pełną listę otworzysz w Ustawieniach → Pomoc.
 */
import * as db from './db.js';
import { h } from './utils.js';
import { WERSJA_APLIKACJI } from './teksty.js';

/** Nowości po wersjach, od najnowszej. Krótko, językiem korzyści. */
export const NOWOSCI = Object.freeze([
  { wersja: '0.27.0', tytul: 'Aplikacja dopasowana do Ciebie', punkty: [
    'O Tobie: płeć, rok urodzenia, wzrost, waga i cele (wszystko można pominąć).',
    'Zalecenia snu dla Twojego wieku i picia dla płci, ze źródłami.',
    'Masa ciała: szybki wpis i wykres zmian w Wykresach; BMI w Ustawieniach, bez ocen.',
    'Podpowiedzi nawyków do Twoich celów.',
    'Teksty w formie, która do Ciebie pasuje, i bez rzeczy, które Cię nie dotyczą.',
    'Uporządkowane Ustawienia z kategoriami, jak w telefonie.',
    'To okienko „Co nowego” po każdej aktualizacji.',
  ] },
  { wersja: '0.26.0', tytul: 'Cofnij, Rok w pikselach i gotowe nawyki', punkty: [
    '„Cofnij” po usunięciu czegokolwiek.',
    'Rok w pikselach: każdy dzień w kolorze nastroju, snu albo nawyków.',
    'Twój tydzień: podsumowanie w kartach w niedzielę.',
    'Wygląd pory roku — teraz zimowy śnieg.',
    '32 gotowe nawyki z animacjami w zakładce Nawyki.',
    'Kartki w książce także na komputerze; 141 pytań w dzienniku wdzięczności.',
  ] },
  { wersja: '0.25.0', tytul: 'Wdzięczność, wyszukiwarka i roślinka', punkty: [
    'Dziennik wdzięczności z pytaniami pomocniczymi.',
    'Wyszukiwarka po całej aplikacji (lupa u góry).',
    'Seria dni z rzędu w aplikacji; roślinka poziomu rosnąca co poziom.',
    'Animowane sceny nawyków i kartki książki na telefonie.',
  ] },
  { wersja: '0.24.0', tytul: 'Porządki i czytelność', punkty: ['Lepszy kontrast i drobne poprawki.', '„Ile dziś?” z wyborem książki przy czytaniu.', 'Rośliny w ogrodzie można dotknąć.'] },
  { wersja: '0.23.0', tytul: 'Osiągnięcia', punkty: ['Odznaki za serie, książki, cele i więcej.', 'Woda jako nawyk ze stawem w ogrodzie.', 'Szersza półka na komputerze.'] },
]);

/** Porównanie wersji „a.b.c”. @param {string} a @param {string} b */
export function porownaj(a, b) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** Nowości nowsze niż `od` (do bieżącej włącznie). @param {string|null} od @param {string} [teraz] */
export const nowosciOd = (od, teraz = WERSJA_APLIKACJI) => NOWOSCI.filter((n) => (!od || porownaj(n.wersja, od) > 0) && porownaj(n.wersja, teraz) <= 0);

/** Okienko z listą nowości. @param {typeof NOWOSCI[number][]} lista */
export function pokazCoNowego(lista = [...NOWOSCI]) {
  return new Promise((rozwiaz) => {
    const ok = h('button', { type: 'button', class: 'btn btn-glowny', text: 'Super!' });
    const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog dialog--co-nowego', 'aria-labelledby': 'cn-tytul' },
      h('div', { class: 'dialog__tresc' },
        h('div', { class: 'co-nowego__gora', 'aria-hidden': 'true', text: '🎁' }),
        h('h2', { id: 'cn-tytul', text: 'Co nowego' }),
        ...lista.map((n, i) => h('section', { class: 'co-nowego__wersja' },
          h('h3', {}, h('span', { text: n.tytul }), h('span', { class: 'co-nowego__nr', text: ` ${n.wersja}` })),
          i < 3 ? h('ul', {}, ...n.punkty.map((p) => h('li', { text: p })))
            : h('details', {}, h('summary', { text: 'Pokaż' }), h('ul', {}, ...n.punkty.map((p) => h('li', { text: p })))))),
        h('div', { class: 'dialog__stopka' }, ok))));
    const koniec = () => { d.close(); d.remove(); rozwiaz(undefined); };
    ok.addEventListener('click', koniec);
    d.addEventListener('cancel', koniec);
    document.body.append(d);
    d.showModal();
    ok.focus();
  });
}

/** Po starcie: pokaż nowości, jeśli od ostatniego użycia przybyła wersja. @param {{ nowyUzytkownik?: boolean }} [o] */
export async function coNowegoPoAktualizacji({ nowyUzytkownik = false } = {}) {
  const widziana = await db.meta('wersjaWidziana', null);
  await db.ustawMetaCicho('wersjaWidziana', WERSJA_APLIKACJI);
  // Przed 0.27 wersja nie była zapamiętywana — dla kogoś, kto już używał aplikacji, zaczynamy od 0.26.
  const od = widziana ?? (nowyUzytkownik ? null : '0.26.0');
  if (nowyUzytkownik || !od || porownaj(WERSJA_APLIKACJI, od) <= 0) return false;
  const lista = nowosciOd(od);
  if (!lista.length) return false;
  await pokazCoNowego(lista);
  return true;
}
