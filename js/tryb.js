// @ts-check
/** Moduł celów i nawyków (Ustawienia, domyślnie włączony). Wyłączony: klasyczny dziennik zdrowia. */
export const bezPlanu = () => document.body.classList.contains('bez-planu');

/** @param {boolean} wlaczony */
export function ustawModulPlanu(wlaczony) {
  document.body.classList.toggle('bez-planu', !wlaczony);
  if (!wlaczony && ['#nawyki', '#tydzien', '#rok', '#ksiazki', '#kolo', '#tablica'].includes(location.hash.split('?')[0])) location.hash = '#dzis';
}
