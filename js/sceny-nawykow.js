// @ts-check
/**
 * Animowane sceny nawyków (0.25.0), jak szklanka przy wodzie: mały rysunek na kafelku pokazuje postęp dnia
 * i ożywa po odhaczeniu (klasa `nawyk--pop`). Bez ruchu, gdy system ma „ogranicz ruch”.
 */
import { s } from './utils.js';

/** Zmienna CSS przez CSSOM (atrybut style blokuje CSP). @param {Element} el @param {string} nazwa @param {string} wartosc */
const zmienna = (el, nazwa, wartosc) => { /** @type {SVGElement} */ (el).style.setProperty(nazwa, wartosc); return el; };

/** Rozpoznanie rodzaju z ikony, nazwy i jednostki nawyku. @param {{ icon?: string, name?: string, unit?: string }} n */
export function rodzajSceny(n) {
  const t = `${n.icon ?? ''} ${n.name ?? ''} ${n.unit ?? ''}`.toLowerCase();
  const reguly = /** @type {[string, RegExp][]} */ ([
    ['woda', /💧|🥤|🚰|wod|pić/], ['czytanie', /📖|📚|czyt|książ|ksiaz|stron/], ['sen', /😴|🌙|🛏|\bsen\b|spać|spac\b|spanie|zasyp/],
    ['telefon', /📵|📱|telefon|ekran|social|scroll|instagram|tiktok/], ['medytacja', /medyt|oddech|uważn|mindful/], ['joga', /🧘|joga|yoga|rozciąg|stretch/],
    ['rower', /🚲|🚴|rower/], ['kroki', /👟|🚶|🏃|spacer|krok|bieg|chodz/], ['trening', /🏋|💪|trening|siłown|ćwicz|cwicz|fitness|pompk|przysiad/],
    ['witaminy', /💊|witamin|suplement|tablet|magnez|omega/], ['warzywa', /🥗|🥦|🍎|🥕|warzyw|owoc|sałat|salat|zdrow.*jedz/],
    ['dziennik', /📓|✍|📝|dziennik|pisa|journal|notat/], ['nauka', /🎓|💡|🧠|nauk|język|jezyk|angiel|kurs|uczę|ucze|duolingo/],
    ['sprzatanie', /🧹|🧺|sprząt|sprzat|porząd|porzad|pranie|zmyw/], ['tworzenie', /🎨|🎸|🎹|✏|rysow|maluj|gita|pian|muzyk|tworz|szkic/],
    ['roslina', /🪴|🌱|kwiat|podlew|roślin|roslin/],
  ]);
  return reguly.find(([, r]) => r.test(t))?.[0] ?? 'inne';
}

/** Rodzaje z własną sceną (woda ma dużą szklankę, „inne” — animowaną ikonę). */
export const SCENY = new Set(['czytanie', 'sen', 'telefon', 'medytacja', 'joga', 'rower', 'kroki', 'trening', 'witaminy', 'warzywa', 'dziennik', 'nauka', 'sprzatanie', 'tworzenie', 'roslina']);

/**
 * Scena 48 × 48. `u` — postęp dnia 0–1 (1 = zrobione).
 * @param {string} rodzaj @param {number} u
 */
export function scenaNawyku(rodzaj, u) {
  const gotowe = u >= 1;
  const ile = (/** @type {number} */ max) => (gotowe ? max : Math.floor(u * max));
  const svg = (/** @type {any[]} */ ...dz) => s('svg', { class: `scena scena--${rodzaj}${gotowe ? ' scena--gotowa' : ''}`, viewBox: '0 0 48 48', 'aria-hidden': 'true' }, ...dz);
  switch (rodzaj) {
    case 'czytanie': return svg(
      s('path', { class: 'sc-okladka', d: 'M4 13h40v26H4z' }),
      s('path', { class: 'sc-strona', d: 'M24 14c-5-3-12-3-18-1v24c6-2 13-2 18 1z' }), s('path', { class: 'sc-strona', d: 'M24 14c5-3 12-3 18-1v24c-6-2-13-2-18 1z' }),
      ...Array.from({ length: ile(5) }, (_, i) => s('path', { class: 'sc-linia', d: `M9 ${19 + i * 3.6}h11` })),
      s('path', { class: 'sc-kartka', d: 'M24 14c5-3 12-3 18-1v24c-6-2-13-2-18 1z' }));
    case 'sen': return svg(
      s('circle', { class: 'sc-niebo', cx: 24, cy: 24, r: 21 }),
      ...Array.from({ length: ile(5) }, (_, i) => s('circle', { class: 'sc-gwiazda', cx: [12, 34, 18, 38, 28][i], cy: [14, 12, 30, 28, 36][i], r: 1.3 })),
      s('g', { class: 'sc-ksiezyc', transform: `translate(0 ${(1 - Math.min(1, u)) * 14})` }, s('circle', { cx: 25, cy: 20, r: 8, class: 'sc-ksiezyc-tarcza' }), s('circle', { cx: 29, cy: 17, r: 7, class: 'sc-niebo' })),
      gotowe ? s('text', { class: 'sc-zzz', x: 33, y: 16, text: 'z' }) : null);
    case 'telefon': return svg(
      s('rect', { class: 'sc-telefon', x: 14, y: 5, width: 20, height: 38, rx: 4 }),
      s('rect', { class: 'sc-ekran', x: 16.5, y: 9, width: 15, height: 28, rx: 1.5, opacity: (1 - u * 0.85).toFixed(2) }),
      gotowe ? s('g', { class: 'sc-spi' }, s('path', { d: 'M27 17a5 5 0 1 1-5-6 4 4 0 0 0 5 6z', class: 'sc-ksiezyc-tarcza' }), s('text', { x: 26, y: 31, class: 'sc-zzz', text: 'z' })) : null);
    case 'medytacja': {
      const k = 0.35 + Math.min(1, u) * 0.65;
      return svg(s('circle', { class: 'sc-poswiata', cx: 24, cy: 26, r: 18 }),
        s('g', { class: 'sc-lotos', transform: `translate(24 34) scale(${k.toFixed(2)})` }, ...[-60, -30, 0, 30, 60].map((a) => s('ellipse', { class: 'sc-platek', cx: 0, cy: -11, rx: 5, ry: 11, transform: `rotate(${a})` }))),
        s('path', { class: 'sc-woda', d: 'M6 38q6-3 12 0t12 0 12 0' }));
    }
    case 'joga': return svg(
      s('circle', { class: 'sc-slonce', cx: 36, cy: 12, r: 5 }),
      s('rect', { class: 'sc-mata', x: 6, y: 34, width: 6 + Math.min(1, u) * 30, height: 6, rx: 3 }),
      s('g', { class: 'sc-postac' }, s('circle', { cx: 24, cy: 12, r: 3.4 }), s('path', { d: 'M24 16v10M24 18l-9-5M24 18l9-5M24 26l-7 8M24 26l7 8' })));
    case 'rower': return svg(
      ...[13, 35].map((x) => s('g', { class: 'sc-kolo', transform: `translate(${x} 32)` }, s('circle', { r: 8 }), s('path', { d: 'M-8 0h16M0-8v16M-5.6-5.6l11.2 11.2M-5.6 5.6l11.2-11.2' }))),
      s('path', { class: 'sc-rama', d: 'M13 32l8-12h11l3 12M21 20l3 12h11M30 15h5M21 20l-2-5h-3' }));
    case 'kroki': return svg(
      ...Array.from({ length: 4 }, (_, i) => s('g', { class: `sc-stopa${i < ile(4) ? ' sc-stopa--jest' : ''}${gotowe && i === 3 ? ' sc-stopa--ostatnia' : ''}`, transform: `translate(${8 + i * 9} ${36 - i * 8}) rotate(${i % 2 ? 20 : -10})` },
        s('ellipse', { cx: 0, cy: 0, rx: 3.2, ry: 5 }), s('circle', { cx: -2, cy: -6.5, r: 1.1 }), s('circle', { cx: 0.5, cy: -7, r: 1.1 }), s('circle', { cx: 2.6, cy: -6, r: 1 }))));
    case 'trening': return svg(
      s('g', { class: 'sc-hantla', transform: `translate(0 ${gotowe ? -8 : 0})` },
        s('rect', { x: 8, y: 22, width: 6, height: 14, rx: 2 }), s('rect', { x: 34, y: 22, width: 6, height: 14, rx: 2 }), s('rect', { x: 4, y: 25, width: 4, height: 8, rx: 1.5 }), s('rect', { x: 40, y: 25, width: 4, height: 8, rx: 1.5 }),
        s('rect', { class: 'sc-gryf', x: 14, y: 27.5, width: 20, height: 3, rx: 1.5 })),
      gotowe ? s('path', { class: 'sc-iskry', d: 'M24 6v4M14 9l2 3M34 9l-2 3' }) : null);
    case 'witaminy': return svg(
      s('path', { class: 'sc-kubek', d: 'M12 22h24l-3 20H15z' }),
      ...Array.from({ length: ile(3) }, (_, i) => s('rect', { class: `sc-tabletka sc-tabletka--${i}`, x: 15 + i * 6, y: 33 - (i % 2) * 3, width: 7, height: 4, rx: 2, transform: `rotate(${i * 25 - 15} ${18 + i * 6} 35)` })),
      s('rect', { class: 'sc-tabletka sc-tabletka--spada', x: 21, y: 4, width: 7, height: 4, rx: 2 }));
    case 'warzywa': return svg(
      s('path', { class: 'sc-miska', d: 'M5 26h38a19 14 0 0 1-38 0z' }),
      ...[['sc-pomidor', 15, 23, 5], ['sc-lisc-salaty', 24, 21, 6], ['sc-marchew', 32, 23, 4.5], ['sc-pomidor', 20, 18, 4], ['sc-lisc-salaty', 29, 17, 4.5]]
        .slice(0, ile(5)).map(([k, x, y, r], i) => zmienna(s('circle', { class: `${k} sc-warzywo`, cx: x, cy: y, r }), '--i', String(i))));
    case 'dziennik': return svg(
      s('rect', { class: 'sc-zeszyt', x: 8, y: 6, width: 28, height: 36, rx: 3 }), s('path', { class: 'sc-grzbiet', d: 'M12 6v36' }),
      ...Array.from({ length: 4 }, (_, i) => s('path', { class: `sc-linia${i < ile(4) ? ' sc-linia--napisana' : ''}`, d: `M16 ${15 + i * 6}h15` })),
      s('path', { class: 'sc-dlugopis', d: 'M30 40l10-14 3 2-10 14-4 1z' }));
    case 'nauka': return svg(
      gotowe ? s('path', { class: 'sc-promienie', d: 'M24 2v5M10 8l3 3M38 8l-3 3M5 21h5M38 21h5' }) : null,
      zmienna(s('path', { class: 'sc-zarowka', d: 'M24 9a12 12 0 0 1 7 21.5V34H17v-3.5A12 12 0 0 1 24 9z' }), '--u', Math.min(1, u).toFixed(2)),
      s('rect', { class: 'sc-trzonek', x: 18, y: 35, width: 12, height: 6, rx: 1.5 }));
    case 'sprzatanie': return svg(
      s('path', { class: 'sc-miotla-kij', d: 'M34 4L22 30' }), s('path', { class: 'sc-miotla', d: 'M16 28l10 4-4 12H10z' }),
      ...Array.from({ length: ile(4) }, (_, i) => s('path', { class: 'sc-blysk', d: 'M0-4L1 -1 4 0 1 1 0 4-1 1-4 0-1-1z', transform: `translate(${[38, 30, 42, 8][i]} ${[22, 36, 38, 14][i]}) scale(${i % 2 ? 0.8 : 1.1})` })));
    case 'tworzenie': return svg(
      s('path', { class: 'sc-paleta', d: 'M24 6C12 6 4 14 4 24s7 18 16 18c3 0 4-2 3-4s0-4 3-4h5c8 0 13-5 13-11C44 13 35 6 24 6z' }),
      ...[['#E5484D', 14, 18], ['#F7C948', 22, 13], ['#4F9A62', 31, 15], ['#4A90D9', 36, 23], ['#9C7AD9', 12, 28]].slice(0, ile(5)).map(([kol, x, y], i) => zmienna(s('circle', { class: 'sc-farba', cx: x, cy: y, r: 3.4, fill: kol }), '--i', String(i))));
    case 'roslina': return svg(
      s('path', { class: 'sc-donica', d: 'M14 32h20l-3 12H17z' }),
      s('path', { class: 'sc-lodyzka', d: `M24 32V${32 - 6 - Math.min(1, u) * 14}` }),
      ...Array.from({ length: ile(3) }, (_, i) => s('ellipse', { class: 'sc-listek', cx: i % 2 ? 29 : 19, cy: 28 - i * 5, rx: 5, ry: 2.5, transform: `rotate(${i % 2 ? -25 : 25} ${i % 2 ? 29 : 19} ${28 - i * 5})` })),
      gotowe ? s('circle', { class: 'sc-kwiatek', cx: 24, cy: 10, r: 4 }) : null);
    default: return svg();
  }
}
