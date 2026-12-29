// @ts-check
/**
 * Cytaty z książek (0.22.0): tekst, strona i komentarz. Tekst można odczytać ze zdjęcia strony
 * (rozpoznawanie na telefonie, jak przy wynikach badań; zdjęcie nigdzie nie trafia). Cytaty widać
 * w otwartej książce, a jeden „cytat dnia” na ekranie Dziś.
 */
import * as db from './db.js';
import { h, toast, toastCofnij, dwaDotkniecia } from './utils.js';
import { okno, zamknijOkno } from './okno.js';
import { hashuj } from './ksiega.js';

/**
 * Usunięcie książki z cytatami i „Cofnij” (0.26.0). Okładka w chmurze znika dopiero, gdy minie czas na cofnięcie.
 * @param {Record<string, any>} k @param {(sciezka: string|null|undefined) => any} usunOkladke
 */
export async function usunKsiazke(k, usunOkladke) {
  const cytaty = await cytatyKsiazki(k.id);
  const przywroc = await db.usunZCofnieciem([...cytaty.map((c) => /** @type {[any, string]} */ (['book_quotes', c.id])), ['books', k.id]]);
  toastCofnij(`Usunięto: ${k.title}`, przywroc, { poCzasie: () => usunOkladke(k.cover_path) });
}

/** Cytaty książki, od najnowszego. @param {string} bookId */
export async function cytatyKsiazki(bookId) {
  return (await db.wszystkie('book_quotes')).filter((c) => c.book_id === bookId)
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
}

/**
 * Okno cytatu: nowy albo edycja.
 * @param {any} ksiazka @param {any} [c] @param {() => void} [poZapisie]
 */
export function otworzCytat(ksiazka, c = null, poZapisie) {
  const tekst = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'cyt-tekst', rows: 5, maxlength: 3000, required: true, placeholder: 'Przepisz fragment albo odczytaj go ze zdjęcia strony' }));
  tekst.value = c?.body ?? '';
  const strona = /** @type {HTMLInputElement} */ (h('input', { id: 'cyt-strona', type: 'number', min: 1, max: 9999, inputmode: 'numeric', placeholder: '–' }));
  strona.value = c?.page ? String(c.page) : (ksiazka.pages_read ? String(ksiazka.pages_read) : '');
  const komentarz = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'cyt-komentarz', rows: 2, maxlength: 1000, placeholder: 'Dlaczego ten fragment? (opcjonalnie)' }));
  komentarz.value = c?.comment ?? '';
  const stan = h('p', { class: 'drobny', role: 'status' });
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const plik = /** @type {HTMLInputElement} */ (h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'sr-only', id: 'cyt-zdjecie' }));
  plik.addEventListener('change', async () => {
    const f = plik.files?.[0];
    plik.value = '';
    if (!f) return;
    blad.hidden = true;
    try {
      const { odczytajTekst } = await import('./odczyt.js');
      const { tekst: odczytany } = await odczytajTekst(f, (opis, p) => { stan.textContent = p == null ? opis : `${opis} ${Math.round(p * 100)}%`; });
      const czysty = odczytany.replace(/-\n(?=\p{Ll})/gu, '').replace(/[ \t]*\n[ \t]*/g, ' ').replace(/\s{2,}/g, ' ').trim();
      if (!czysty) throw new Error('Nie udało się rozpoznać tekstu. Spróbuj zrobić zdjęcie z bliska, przy dobrym świetle.');
      tekst.value = tekst.value ? `${tekst.value} ${czysty}` : czysty;
      stan.textContent = 'Odczytano tekst. Usuń to, czego nie chcesz zachować, i popraw literówki.';
      tekst.focus();
    } catch (e) {
      stan.textContent = '';
      blad.textContent = /** @type {Error} */ (e).message;
      blad.hidden = false;
    }
  });
  const usun = c ? /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny btn-niebezpieczny', text: 'Usuń' })) : null;
  if (c && usun) dwaDotkniecia(usun, async () => { const przywroc = await db.usunZCofnieciem([['book_quotes', c.id]]); zamknijOkno(); poZapisie?.(); toastCofnij('Usunięto cytat.', przywroc, { poCofnieciu: poZapisie }); }, 'Na pewno usunąć?');
  okno(c ? 'Cytat' : `Cytat z „${ksiazka.title}”`, [
    blad,
    h('div', { class: 'pole' }, h('label', { for: 'cyt-tekst', text: 'Cytat' }), tekst),
    h('div', { class: 'przyciski' }, h('label', { for: 'cyt-zdjecie', class: 'btn btn-drugorzedny btn-maly', text: '📷 Odczytaj ze zdjęcia strony' }), plik),
    stan,
    h('div', { class: 'pole pole--krotkie' }, h('label', { for: 'cyt-strona', text: 'Strona' }), strona),
    h('div', { class: 'pole' }, h('label', { for: 'cyt-komentarz', text: 'Mój komentarz' }), komentarz),
  ], async () => {
    const body = tekst.value.trim();
    if (!body) { blad.textContent = 'Wpisz cytat.'; blad.hidden = false; tekst.focus(); return; }
    const nr = Number(strona.value);
    await db.zapisz('book_quotes', { ...(c ?? {}), book_id: ksiazka.id, body: body.slice(0, 3000), page: nr >= 1 && nr <= 9999 ? Math.round(nr) : null, comment: komentarz.value.trim() || null });
    zamknijOkno();
    toast(c ? 'Zapisano cytat.' : 'Dodano cytat. Może pojawić się jako cytat dnia na ekranie Dziś.');
    poZapisie?.();
  }, { usun, klasa: 'dialog--cytat' });
}

/**
 * Cytaty w otwartej książce: lista i „+ Cytat”.
 * @param {any} k @param {() => void} odswiez
 */
export async function sekcjaCytatow(k, odswiez) {
  const lista = await cytatyKsiazki(k.id);
  return h('details', { class: 'ksiega__cytaty rozwin', open: lista.length > 0 && lista.length <= 3 },
    h('summary', { text: `Cytaty${lista.length ? ` (${lista.length})` : ''}` }),
    lista.length ? h('ul', { class: 'cytaty' }, ...lista.map((c) => h('li', { class: 'cytat' },
      h('button', { type: 'button', class: 'cytat__przycisk', 'aria-label': `Edytuj cytat${c.page ? ` ze strony ${c.page}` : ''}`, on: { click: () => otworzCytat(k, c, odswiez) } },
        h('blockquote', { class: 'cytat__tekst', text: `„${c.body}”` }),
        h('span', { class: 'cytat__strona', text: c.page ? `s. ${c.page}` : '' }),
        c.comment ? h('span', { class: 'cytat__komentarz', text: c.comment }) : null)))) : h('p', { class: 'drobny', text: 'Zapisuj fragmenty, które chcesz zapamiętać.' }),
    h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: '+ Cytat', on: { click: () => otworzCytat(k, null, odswiez) } }));
}

/**
 * Cytat dnia na ekranie Dziś: ten sam przez cały dzień, z tytułem i autorem książki.
 * @param {HTMLElement} kontener @param {string} data
 */
export async function renderCytatDnia(kontener, data) {
  const sekcja = /** @type {HTMLElement} */ (kontener.closest('section'));
  const [cytaty, ksiazki] = await Promise.all([db.wszystkie('book_quotes'), db.wszystkie('books')]);
  const poId = new Map(ksiazki.map((k) => [k.id, k]));
  const lista = cytaty.filter((c) => poId.has(c.book_id)).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  if (!lista.length) { sekcja.hidden = true; return; }
  sekcja.hidden = false;
  const c = lista[hashuj(`cytat:${data}`) % lista.length];
  const k = poId.get(c.book_id);
  kontener.replaceChildren(h('a', { href: '#ksiazki', class: 'cytat-dnia', 'aria-label': `Cytat dnia z książki ${k.title}. Otwórz półkę.` },
    h('span', { class: 'cytat-dnia__nad', text: 'Cytat dnia' }),
    h('blockquote', { class: 'cytat-dnia__tekst', text: `„${c.body.length > 420 ? `${c.body.slice(0, 400).trim()}…` : c.body}”` }),
    h('span', { class: 'cytat-dnia__zrodlo', text: `${k.title}${k.author ? `, ${k.author}` : ''}${c.page ? `, s. ${c.page}` : ''}` })));
}
