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
    ['woda', /💧|🥤|🚰|wod|pić/], ['czytanie', /📖|📚|czyt|książ|ksiaz|stron/],
    ['wstawanie', /⏰|🌅|wstaw|pobudk|budzik|wczesne wsta/], ['sen', /😴|🌙|🛏|\bsen\b|spać|spac\b|spanie|zasyp/],
    ['kontakt', /📞|☎|💌|zadzwo|bliski|rodzin|\bmam[aęieyą]\b|\btat[aęyą]\b|babci|dziad|przyjaci|kontakt|telefon do|napisz do/],
    ['telefon', /📵|📱|telefon|ekran|social|scroll|instagram|tiktok/], ['medytacja', /medyt|oddech|uważn|mindful/], ['joga', /🧘|joga|yoga|rozciąg|stretch/],
    ['rower', /🚲|🚴|rower/], ['plywanie', /🏊|pływ|plyw|basen/], ['taniec', /💃|🕺|tańc|tanc|taniec|zumba|balet/],
    ['pies', /🐕|🐶|🦮|\bpies\b|psem|\bpsa\b|piesk/], ['bieganie', /🏃|bieg|jogging/],
    ['powietrze', /🌳|🌤|☀|powietrz|na dwor|na zewn|słońc|slonc/], ['kroki', /👟|🚶|spacer|krok|chodz/],
    ['trening', /🏋|💪|trening|siłown|ćwicz|cwicz|fitness|pompk|przysiad/],
    ['witaminy', /💊|witamin|suplement|tablet|magnez|omega/],
    ['slodycze', /🍬|🍭|🍫|🍩|🍰|słodycz|slodycz|cukier|cukru|słodk|slodk/], ['alkohol', /🍷|🍺|🍸|🥂|alkohol|piwa|piwo|\bwin[ao]?\b|trzeźw|trzezw|drink/],
    ['papierosy', /🚭|🚬|papieros|palen|nikotyn|vape|e-pap/],
    ['warzywa', /🥗|🥦|🍎|🥕|warzyw|owoc|sałat|salat|zdrow.*jedz/],
    ['krem', /🧴|💆|pielęgn|pielegn|krem|skór|skor[ay]|demakij|serum/], ['zeby', /🦷|zęb|zeby|zebow|nitk|szczotk/],
    ['dziennik', /📓|✍|📝|dziennik|pisa|journal|notat/], ['planowanie', /📋|🗓|📅|planow|plan dnia|lista zada|to-?do|organiz/],
    ['nauka', /🎓|💡|🧠|nauk|język|jezyk|angiel|kurs|uczę|ucze|duolingo/],
    ['sprzatanie', /🧹|🧺|sprząt|sprzat|porząd|porzad|pranie|zmyw/], ['oszczedzanie', /🐷|💰|💸|🪙|oszczęd|oszczed|odkład|odklad|budżet|budzet|wydatk|pieniąd|pieniad|skarbonk/],
    ['podcast', /🎧|podcast|audiobook|słuch|sluch/], ['robotki', /🧶|🧵|🪡|włóczk|wloczk|drut|szydeł|szydel|haft|robótk|robotk|szyci|szyć/],
    ['tworzenie', /🎨|🎸|🎹|✏|rysow|maluj|gita|pian|muzyk|tworz|szkic/],
    ['roslina', /🪴|🌱|kwiat|podlew|roślin|roslin/],
  ]);
  return reguly.find(([, r]) => r.test(t))?.[0] ?? 'inne';
}

/** Rodzaje z własną sceną (woda ma dużą szklankę, „inne” — animowaną ikonę). */
export const SCENY = new Set(['czytanie', 'sen', 'telefon', 'medytacja', 'joga', 'rower', 'kroki', 'trening', 'witaminy', 'warzywa', 'dziennik', 'nauka', 'sprzatanie', 'tworzenie', 'roslina',
  // 0.26.0
  'bieganie', 'plywanie', 'taniec', 'pies', 'wstawanie', 'planowanie', 'slodycze', 'alkohol', 'papierosy', 'krem', 'zeby', 'kontakt', 'powietrze', 'oszczedzanie', 'podcast', 'robotki']);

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
    // ---- 0.26.0 ----
    case 'bieganie': return svg(
      s('path', { class: 'sc-bieznia', d: 'M2 42h44' }),
      s('path', { class: `sc-meta${gotowe ? ' sc-meta--zerwana' : ''}`, d: gotowe ? 'M40 30q-3 3-2 8M44 30q2 4 0 8' : 'M40 30h6' }), s('path', { class: 'sc-slupek', d: 'M40 26v16M46 26v16' }),
      s('g', { transform: `translate(${(Math.min(1, u) * 24).toFixed(1)} 0)` }, s('g', { class: 'sc-biegacz' },
        s('circle', { cx: 12, cy: 12, r: 3.4 }), s('path', { d: 'M12 16l-2 10M10 26l6 6-2 8M10 26l-6 4-2 8M11 18l7 3M11 18l-6 2' }))),
      gotowe ? s('path', { class: 'sc-iskry', d: 'M36 18l2 3M43 15v4M48 19l-2 3' }) : null);
    case 'plywanie': return svg(
      ...Array.from({ length: 5 }, (_, i) => s('circle', { class: `sc-boja${i < ile(5) ? ' sc-boja--jest' : ''}`, cx: 6 + i * 9, cy: 40, r: 2 })),
      s('circle', { class: 'sc-plywak', cx: 22, cy: 26, r: 4 }), s('path', { class: 'sc-ramie', d: 'M26 26q6-12 14-6' }),
      s('path', { class: 'sc-fala', d: 'M2 30q5-4 10 0t10 0 10 0 10 0 10 0' }), s('path', { class: 'sc-fala sc-fala--2', d: 'M2 35q5-3 10 0t10 0 10 0 10 0 10 0' }),
      gotowe ? s('g', { class: 'sc-krople' }, s('circle', { cx: 38, cy: 14, r: 1.5 }), s('circle', { cx: 42, cy: 18, r: 1.2 }), s('circle', { cx: 34, cy: 12, r: 1 })) : null);
    case 'taniec': return svg(
      s('g', { class: 'sc-tancerka' }, s('circle', { cx: 24, cy: 11, r: 3.6 }), s('path', { class: 'sc-sukienka', d: 'M24 16l-9 16h18z' }),
        s('path', { class: 'sc-konczyny', d: 'M24 18l-8-6M24 18l9-3M21 32l-3 10M27 32l4 9' })),
      ...Array.from({ length: ile(3) }, (_, i) => zmienna(s('text', { class: 'sc-nuta', x: [8, 38, 40][i], y: [16, 10, 30][i], text: i % 2 ? '♫' : '♪' }), '--i', String(i))));
    case 'pies': return svg(
      s('path', { class: 'sc-smycz', d: 'M44 6q-8 6-12 16' }),
      s('g', { class: 'sc-piesek' },
        s('ellipse', { class: 'sc-pies-cialo', cx: 20, cy: 30, rx: 11, ry: 6 }), s('circle', { class: 'sc-pies-cialo', cx: 32, cy: 23, r: 5.5 }),
        s('path', { class: 'sc-pies-ucho', d: 'M29 19l-2 7 4-2zM35 19l1 7-3-2z' }), s('circle', { class: 'sc-pies-nos', cx: 37, cy: 24, r: 1.2 }),
        s('path', { class: 'sc-pies-nogi', d: 'M13 34v8M18 35v7M24 35v7M28 34v8' }), s('path', { class: 'sc-pies-ogon', d: 'M9 28q-5-4-3-10' })),
      ...Array.from({ length: ile(3) }, (_, i) => s('g', { class: 'sc-lapka', transform: `translate(${5 + i * 8} ${46 - (i % 2) * 2.5}) scale(0.85)` },
        s('ellipse', { cx: 0, cy: 0, rx: 2.4, ry: 2 }), s('circle', { cx: -2.4, cy: -3, r: 1 }), s('circle', { cx: 0, cy: -3.8, r: 1 }), s('circle', { cx: 2.4, cy: -3, r: 1 }))));
    case 'wstawanie': return svg(
      zmienna(s('rect', { class: 'sc-okno-niebo', x: 18, y: 4, width: 26, height: 26, rx: 2 }), '--u', Math.min(1, u).toFixed(2)),
      zmienna(s('circle', { class: 'sc-slonce', cx: 31, cy: 18 + (1 - Math.min(1, u)) * 12, r: 5 }), '--u', Math.min(1, u).toFixed(2)),
      s('rect', { class: 'sc-parapet', x: 16, y: 26, width: 30, height: 5, rx: 1.5 }), s('path', { class: 'sc-szprosy', d: 'M31 4v22M18 15h26' }),
      s('g', { class: 'sc-budzik' }, s('circle', { cx: 11, cy: 36, r: 8 }), s('path', { class: 'sc-wskazowki', d: 'M11 31v5l3 2' }),
        s('circle', { class: 'sc-dzwonek', cx: 5, cy: 28.5, r: 2.6 }), s('circle', { class: 'sc-dzwonek', cx: 17, cy: 28.5, r: 2.6 })));
    case 'planowanie': return svg(
      s('rect', { class: 'sc-podkladka', x: 9, y: 6, width: 30, height: 38, rx: 3 }), s('rect', { class: 'sc-klips', x: 18, y: 3, width: 12, height: 6, rx: 2 }),
      ...Array.from({ length: 4 }, (_, i) => s('g', { class: `sc-punkt${i < ile(4) ? ' sc-punkt--zrobiony' : ''}`, transform: `translate(0 ${14 + i * 7})` },
        s('rect', { class: 'sc-pole', x: 13, y: -2.5, width: 5, height: 5, rx: 1 }), s('path', { class: 'sc-linia-planu', d: 'M21 0h13' }),
        i < ile(4) ? s('path', { class: 'sc-ptaszek', d: 'M13.5 0l2 2 3.5-4' }) : null)));
    case 'slodycze': return svg(
      s('g', { class: 'sc-cukierek', opacity: Math.max(0, 1 - u * 1.1).toFixed(2), transform: `translate(${14} ${24}) scale(${(1 - Math.min(1, u) * 0.6).toFixed(2)})` },
        s('path', { class: 'sc-papierek', d: 'M-14-6l6 6-6 6zM14-6l-6 6 6 6z' }), s('ellipse', { class: 'sc-cukierek-srodek', cx: 0, cy: 0, rx: 8, ry: 6 })),
      s('g', { transform: `translate(33 30) scale(${(0.3 + Math.min(1, u) * 0.7).toFixed(2)})` }, s('g', { class: 'sc-jablko' },
        s('path', { class: 'sc-jablko-owoc', d: 'M0-6c-4-3-11-1-11 6 0 6 5 12 8 12 1.5 0 2-1 3-1s1.5 1 3 1c3 0 8-6 8-12 0-7-7-9-11-6z' }),
        s('path', { class: 'sc-jablko-ogonek', d: 'M0-6q0-4 3-6' }), s('ellipse', { class: 'sc-listek', cx: 5, cy: -10, rx: 3.5, ry: 1.8, transform: 'rotate(-30 5 -10)' }))));
    case 'alkohol': return gotowe ? svg(
      s('path', { class: 'sc-szklanka', d: 'M13 10h22l-3 32H16z' }), s('path', { class: 'sc-woda-szklanka', d: 'M14.5 20h19l-2.2 21H16.7z' }),
      s('g', { class: 'sc-cytryna' }, s('circle', { cx: 30, cy: 12, r: 6 }), s('path', { d: 'M30 6v12M24 12h12M26 8l8 8M34 8l-8 8' })),
      s('circle', { class: 'sc-babelek', cx: 20, cy: 32, r: 1.2 }), s('circle', { class: 'sc-babelek', cx: 25, cy: 27, r: 1 })) : svg(
      s('path', { class: 'sc-kieliszek', d: 'M14 6h20c0 12-4 18-10 18S14 18 14 6zM24 24v14M17 42h14' }),
      s('path', { class: 'sc-wino', d: `M${15 + u * 3} ${8 + u * 10}h${18 - u * 6}c-1 ${6 - u * 4}-4 ${12 - u * 8}-${9 - u * 3} ${12 - u * 8}s-${8 - u * 3}-${6 - u * 4}-${9 - u * 3}-${12 - u * 8}z`, opacity: (1 - u * 0.8).toFixed(2) }));
    case 'papierosy': return svg(
      s('ellipse', { class: 'sc-popielniczka', cx: 24, cy: 38, rx: 16, ry: 5 }),
      gotowe ? s('g', { class: 'sc-kielek' }, s('path', { class: 'sc-lodyzka', d: 'M24 36V22' }),
        s('ellipse', { class: 'sc-listek', cx: 19, cy: 24, rx: 5, ry: 2.5, transform: 'rotate(25 19 24)' }), s('ellipse', { class: 'sc-listek', cx: 29, cy: 21, rx: 5, ry: 2.5, transform: 'rotate(-25 29 21)' }))
        : s('g', { opacity: (1 - u * 0.75).toFixed(2) }, s('rect', { class: 'sc-papieros', x: 10, y: 31, width: 22, height: 3.4, rx: 1 }), s('rect', { class: 'sc-zar', x: 32, y: 31, width: 3, height: 3.4, rx: 1 }),
          ...Array.from({ length: Math.max(0, 3 - ile(3)) }, (_, i) => s('path', { class: 'sc-dym', d: `M${34 + i * 3} 28q-3-5 0-9t0-9` }))));
    case 'krem': return svg(
      s('g', { class: 'sc-wieczko' }, s('rect', { x: 11, y: 14, width: 26, height: 7, rx: 3 })),
      s('rect', { class: 'sc-sloik', x: 12, y: 21, width: 24, height: 19, rx: 4 }), s('path', { class: 'sc-etykieta', d: 'M16 28h16v6H16z' }),
      ...Array.from({ length: ile(3) }, (_, i) => s('path', { class: 'sc-blysk', d: 'M0-4L1 -1 4 0 1 1 0 4-1 1-4 0-1-1z', transform: `translate(${[41, 7, 40][i]} ${[10, 12, 30][i]}) scale(${i === 1 ? 0.8 : 1})` })));
    case 'zeby': return svg(
      s('path', { class: 'sc-zab', d: 'M14 8c4-2 7 0 10 0s6-2 10 0c5 3 4 11 2 16-1 4-2 14-5 14-2 0-3-8-7-8s-5 8-7 8c-3 0-4-10-5-14-2-5-3-13 2-16z' }),
      ...Array.from({ length: ile(3) }, (_, i) => s('path', { class: 'sc-blysk sc-blysk--zab', d: 'M0-4L1 -1 4 0 1 1 0 4-1 1-4 0-1-1z', transform: `translate(${[19, 30, 41][i]} ${[14, 11, 6][i]}) scale(${i === 2 ? 1.1 : 0.8})` })),
      s('g', { class: 'sc-szczoteczka' }, s('rect', { class: 'sc-szczoteczka-raczka', x: 4, y: 42, width: 30, height: 3.4, rx: 1.7, transform: 'rotate(-12 19 43)' }),
        s('rect', { class: 'sc-szczoteczka-wlosie', x: 30, y: 35.5, width: 9, height: 4, rx: 1, transform: 'rotate(-12 34 37)' })));
    case 'kontakt': return svg(
      s('path', { class: 'sc-dymek', d: 'M4 8h22a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H12l-5 5v-5H4a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z' }),
      u >= 0.5 ? s('path', { class: 'sc-dymek sc-dymek--2', d: 'M22 22h22a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3v5l-5-5H22a3 3 0 0 1-3-3V25a3 3 0 0 1 3-3z' }) : null,
      s('path', { class: 'sc-kropki-dymka', d: 'M9 16h.1M15 16h.1M21 16h.1' }),
      gotowe ? s('path', { class: 'sc-serce', d: 'M33 36c-6-4-9-7-9-10a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 3-3 6-3 10z' }) : null);
    case 'powietrze': return svg(
      s('circle', { class: 'sc-slonce', cx: 32, cy: 14, r: 7 }),
      s('g', { class: 'sc-chmura', transform: `translate(${(Math.min(1, u) * 20).toFixed(1)} 0)` }, s('ellipse', { cx: 30, cy: 17, rx: 9, ry: 5 }), s('circle', { cx: 26, cy: 13, r: 5 }), s('circle', { cx: 33, cy: 12, r: 4 })),
      s('path', { class: 'sc-pien', d: 'M12 44V30' }), s('g', { class: 'sc-korona' }, s('circle', { cx: 12, cy: 26, r: 8 }), s('circle', { cx: 7, cy: 30, r: 5 }), s('circle', { cx: 17, cy: 30, r: 5 })),
      s('path', { class: 'sc-trawa', d: 'M2 44h44' }));
    case 'oszczedzanie': return svg(
      s('g', { class: 'sc-swinka' }, s('ellipse', { cx: 22, cy: 30, rx: 14, ry: 10 }), s('path', { d: 'M14 22l-2-6 6 3z' }), s('rect', { x: 33, y: 27, width: 6, height: 6, rx: 2.5, class: 'sc-ryjek' }),
        s('path', { d: 'M13 38v5M19 39v5M26 39v5M31 38v5' }), s('rect', { class: 'sc-szczelina', x: 18, y: 20.5, width: 8, height: 2, rx: 1 }), s('circle', { class: 'sc-oko', cx: 29, cy: 26, r: 1.2 })),
      ...Array.from({ length: ile(3) }, (_, i) => s('ellipse', { class: 'sc-moneta', cx: 42, cy: 43 - i * 3, rx: 4.5, ry: 1.8 })),
      s('g', { class: 'sc-moneta-spada' }, s('circle', { class: 'sc-moneta', cx: 22, cy: 6, r: 4 }), s('path', { class: 'sc-moneta-znak', d: 'M22 4v4' })));
    case 'podcast': return svg(
      s('path', { class: 'sc-palak', d: 'M10 28v-6a14 14 0 0 1 28 0v6' }),
      s('rect', { class: 'sc-nauszka', x: 6, y: 26, width: 8, height: 13, rx: 3.5 }), s('rect', { class: 'sc-nauszka', x: 34, y: 26, width: 8, height: 13, rx: 3.5 }),
      ...Array.from({ length: ile(3) }, (_, i) => zmienna(s('path', { class: 'sc-fala-dzwieku', d: `M${20 - i * 2} ${28 - i * 2}q4 5 0 10M${28 + i * 2} ${28 - i * 2}q-4 5 0 10` }), '--i', String(i))));
    case 'robotki': return svg(
      s('rect', { class: 'sc-szalik', x: 30, y: 4, width: 10, height: 6 + Math.min(1, u) * 32, rx: 2 }),
      ...Array.from({ length: Math.floor(Math.min(1, u) * 6) }, (_, i) => s('path', { class: 'sc-pasek-szalika', d: `M30 ${10 + i * 5.3}h10` })),
      s('g', { class: 'sc-klebek' }, s('circle', { cx: 14, cy: 33, r: 10 }), s('path', { d: 'M6 28q8 4 16-2M5 34q9 4 18-3M8 40q8 0 14-8' })),
      s('path', { class: 'sc-druty', d: 'M4 14l20 12M24 12L6 26' }));
    default: return svg();
  }
}
