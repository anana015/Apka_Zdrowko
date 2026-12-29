// @ts-check
/** Wspólne okno dialogowe z formularzem (Półka, Koło życia). */
import { h, bezPowtorzen, otworzDialog } from './utils.js';

/** @type {HTMLDialogElement|null} */
let biezace = null;

/**
 * Otwiera okno z formularzem. Zwraca element dialogu.
 * @param {string} tytul @param {(HTMLElement|string|null)[]} tresc @param {(() => Promise<void>)|null} zapisz
 * @param {{ usun?: HTMLElement|null, klasa?: string, przycisk?: string, anuluj?: string }} [o]
 */
export function okno(tytul, tresc, zapisz, { usun = null, klasa = '', przycisk = 'Zapisz', anuluj = 'Anuluj' } = {}) {
  biezace?.close();
  biezace?.remove();
  const z = zapisz ? bezPowtorzen(zapisz) : null;
  const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: `dialog ${klasa}`.trim(), 'aria-labelledby': 'okno-tytul' },
    h('form', { class: 'dialog__tresc', novalidate: true, on: { submit: (/** @type {Event} */ e) => { e.preventDefault(); z?.(); } } },
      h('div', { class: 'dialog__naglowek' }, h('h2', { id: 'okno-tytul', text: tytul }),
        h('button', { type: 'button', class: 'przycisk-ikona', 'data-zamknij': '', 'aria-label': 'Zamknij', text: '✕' })),
      ...tresc.filter((x) => x != null),
      h('div', { class: 'dialog__stopka' }, usun,
        h('button', { type: 'button', class: 'btn btn-drugorzedny', 'data-zamknij': '', text: z ? anuluj : 'Zamknij' }),
        z ? h('button', { type: 'submit', class: 'btn btn-glowny', text: przycisk }) : null))));
  d.addEventListener('close', () => { d.remove(); if (biezace === d) biezace = null; });
  document.body.append(d);
  biezace = d;
  otworzDialog(d);
  return d;
}

/** Zamyka bieżące okno. */
export const zamknijOkno = () => biezace?.close();

/** Pole formularza z etykietą. @param {string} id @param {string} etykieta @param {HTMLElement} we */
export const pole = (id, etykieta, we) => h('div', { class: 'pole' }, h('label', { for: id, text: etykieta }), we);
