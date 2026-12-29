// @ts-check
/**
 * Pierwsze uruchomienie (0.21.0): krótkie pytania „Co chcesz śledzić?”, potem samouczek.
 * Ten sam formularz wyboru działa w Ustawieniach (sekcja „Co śledzę”).
 */
import { h, toast } from './utils.js';
import { DZIALY, ELEMENTY_ZDROWIA, ustawienia, zapiszTryb, bezPlanu } from './tryb.js';
import { wyborRosliny } from './poziom.js';
import { oknoOsoby } from './osoba.js';
import { coNowegoPoAktualizacji } from './co-nowego.js';
import { uruchomSamouczek, WERSJA_SAMOUCZKA } from './samouczek.js';

/**
 * Formularz wyboru działów i elementów zdrowia.
 * @param {{ dzialy: Record<string, boolean>, zdrowie: Record<string, boolean> }} stan
 * @param {(s: { dzialy: Record<string, boolean>, zdrowie: Record<string, boolean> }) => void} [poZmianie]
 */
export function formularzCoSledze(stan, poZmianie) {
  const dzialy = { ...stan.dzialy };
  const zdrowie = { ...stan.zdrowie };
  const elementy = h('div', { class: 'co-sledze__elementy', role: 'group', 'aria-label': 'Co w zdrowiu' },
    h('p', { class: 'drobny', text: 'W zdrowiu śledzę:' }),
    ...ELEMENTY_ZDROWIA.map((e) => {
      const pole = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox', id: `cs-el-${e.id}` }));
      pole.checked = zdrowie[e.id] !== false;
      pole.addEventListener('change', () => { zdrowie[e.id] = pole.checked; poZmianie?.({ dzialy, zdrowie }); });
      return h('label', { class: 'co-sledze__element', for: `cs-el-${e.id}` }, pole, h('span', {}, h('strong', { text: e.nazwa }), h('span', { class: 'drobny', text: e.opis })));
    }));
  const karty = DZIALY.map((d) => {
    const pole = /** @type {HTMLInputElement} */ (h('input', { type: 'checkbox', id: `cs-dz-${d.id}` }));
    pole.checked = dzialy[d.id] !== false;
    const karta = h('label', { class: 'co-sledze__karta', for: `cs-dz-${d.id}` }, pole,
      h('span', { class: 'co-sledze__ikona', 'aria-hidden': 'true', text: d.ikona }),
      h('span', { class: 'co-sledze__opis' }, h('strong', { text: d.nazwa }), h('span', { class: 'drobny', text: d.opis })));
    pole.addEventListener('change', () => {
      dzialy[d.id] = pole.checked;
      if (d.id === 'zdrowie') elementy.hidden = !pole.checked;
      poZmianie?.({ dzialy, zdrowie });
    });
    return d.id === 'zdrowie' ? h('div', { class: 'co-sledze__z-elementami' }, karta, elementy) : karta;
  });
  elementy.hidden = dzialy.zdrowie === false;
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const el = h('div', { class: 'co-sledze' }, ...karty, blad);
  /** Sprawdza wybór; zwraca komunikat błędu albo null. */
  const sprawdz = () => {
    const ok = DZIALY.some((d) => dzialy[d.id] !== false);
    const okZdrowie = dzialy.zdrowie === false || ELEMENTY_ZDROWIA.some((e) => zdrowie[e.id] !== false);
    const tresc = !ok ? 'Wybierz co najmniej jedną rzecz.' : !okZdrowie ? 'W zdrowiu zaznacz co najmniej jedną rzecz albo odznacz cały dział Zdrowie.' : null;
    blad.textContent = tresc ?? '';
    blad.hidden = !tresc;
    return tresc;
  };
  return { el, sprawdz, wartosc: () => ({ dzialy: { ...dzialy }, zdrowie: { ...zdrowie } }) };
}

/**
 * Pytania na start. Pokazywane raz na koncie (także po aktualizacji do 0.21, z zaznaczonym obecnym wyborem).
 * @param {{ wymus?: boolean }} [o]
 */
export async function pytaniaNaStart({ wymus = false } = {}) {
  const u = ustawienia();
  if (u.ankieta && !wymus) return false;
  const nowa = !u.zmieniono && !u.ankieta;
  return new Promise((rozwiaz) => {
    const form = formularzCoSledze(u);
    const krok1 = h('div', { class: 'start__krok' },
      h('p', { class: 'start__nad', text: wymus ? 'Co śledzę' : 'Witaj w Mój rok' }),
      h('h2', { id: 'start-tytul', text: 'Co chcesz śledzić?' }),
      h('p', { class: 'drobny', text: wymus || !nowa
        ? 'Zaznaczone jest to, co masz teraz. Zmień, jeśli chcesz. Wyłączone części znikną z menu, ale dane zostaną.'
        : 'Zaznacz, czym chcesz się zajmować. Resztę ukryję, żeby aplikacja była prostsza. Zmienisz to w każdej chwili w Ustawieniach.' }),
      form.el);
    const krok2 = h('div', { class: 'start__krok', hidden: true },
      h('div', { class: 'start__roslinka', 'aria-hidden': 'true', text: '🌱' }),
      h('h2', { text: 'Gotowe!' }),
      h('p', { text: 'Pokazać Ci w 2 minuty, gdzie co jest i jak się poruszać po aplikacji?' }),
      h('p', { class: 'drobny', text: 'Samouczek uruchomisz też później: przyciskiem „?” u góry każdego ekranu albo w Ustawieniach.' }));
    const dalej = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-glowny', text: 'Dalej' }));
    const nieTeraz = h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Nie teraz', hidden: true });
    const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog dialog--start', 'aria-labelledby': 'start-tytul' },
      h('div', { class: 'dialog__tresc' }, krok1, krok2, h('div', { class: 'dialog__stopka' }, nieTeraz, dalej))));
    d.addEventListener('cancel', (e) => e.preventDefault()); // wybór jest potrzebny, Esc nie zamyka
    let etap = 1;
    const zamknij = async (/** @type {boolean} */ samouczek) => {
      d.close();
      d.remove();
      // „O Tobie” (0.27.0): płeć, wiek, wzrost, waga, cele — raz, można pominąć.
      if (!wymus && !ustawienia().osoba?.zapytano) await oknoOsoby({ pierwszyRaz: true });
      // Roślinka poziomu (0.25.0): wybór gatunku przed samouczkiem, jeśli są punkty XP (dział planu włączony).
      if (!wymus && !bezPlanu() && !ustawienia().roslina) await wyborRosliny({ pierwszyRaz: true });
      if (samouczek) await uruchomSamouczek();
      else await zapiszTryb({ samouczek: WERSJA_SAMOUCZKA });
      rozwiaz(true);
    };
    dalej.addEventListener('click', async () => {
      if (etap === 1) {
        if (form.sprawdz()) return;
        dalej.disabled = true;
        await zapiszTryb({ ...form.wartosc(), ankieta: new Date().toISOString() });
        dalej.disabled = false;
        if (wymus) { toast('Zapisano. Widok aplikacji jest już dopasowany.'); await zamknij(false); return; }
        etap = 2;
        krok1.hidden = true;
        krok2.hidden = false;
        nieTeraz.hidden = false;
        dalej.textContent = 'Pokaż mi';
        d.setAttribute('aria-labelledby', '');
        dalej.focus();
      } else await zamknij(true);
    });
    nieTeraz.addEventListener('click', () => zamknij(false));
    document.body.append(d);
    d.showModal();
  });
}

/** Po starcie aplikacji: pytania (raz), potem samouczek, jeśli jeszcze go nie było w tej wersji. */
export async function powitanie() {
  if (await pytaniaNaStart()) { await coNowegoPoAktualizacji({ nowyUzytkownik: true }); return; }
  await coNowegoPoAktualizacji();
  if (!ustawienia().osoba?.zapytano) await oknoOsoby({ pierwszyRaz: true });
  if (!bezPlanu() && !ustawienia().roslina) await wyborRosliny({ pierwszyRaz: true });
  if (ustawienia().samouczek !== WERSJA_SAMOUCZKA) {
    await zapiszTryb({ samouczek: WERSJA_SAMOUCZKA });
    await uruchomSamouczek();
  }
}
