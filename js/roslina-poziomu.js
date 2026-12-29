// @ts-check
/**
 * Roślinka poziomu (0.25.0): rośnie na KAŻDYM poziomie (wyższa łodyga, kolejny liść, pąk, kwiat albo owoc),
 * do pełnego rozkwitu na poziomie 30; dalej dochodzą już tylko drobne ozdoby. Gatunek wybierasz na starcie
 * (i zmieniasz w oknie poziomu); zapisuje się w „Co śledzę” na koncie.
 * Rysunek ma te same klasy co dawny (ziemia, łodyga, liść, kwiat, płatek, środek), więc działa w scenie awansu
 * (prefiks „awans” z animacją wzrostu) i w podglądzie (prefiks „rosl”).
 */
import { s } from './utils.js';
import { ustawienia } from './tryb.js';

export const GATUNKI = Object.freeze([
  { id: 'slonecznik', nazwa: 'Słonecznik', opis: 'Wysoki, z wielkim żółtym kwiatem' },
  { id: 'roza', nazwa: 'Róża', opis: 'Krzew z czerwonymi pąkami i kwiatami' },
  { id: 'jablon', nazwa: 'Jabłoń', opis: 'Drzewko: kwitnie, a potem rodzi jabłka' },
  { id: 'kaktus', nazwa: 'Kaktus', opis: 'Gruby, cierpliwy, z różowymi kwiatami' },
  { id: 'monstera', nazwa: 'Monstera', opis: 'Duże liście z dziurkami' },
  { id: 'lawenda', nazwa: 'Lawenda', opis: 'Kępa fioletowych kłosów' },
]);
export const PELNY_ROZKWIT = 30;

/** Wybrany gatunek (domyślnie słonecznik). */
export const gatunek = () => GATUNKI.find((g) => g.id === ustawienia().roslina)?.id ?? 'slonecznik';

/** Postęp wzrostu 0–1 dla poziomu. @param {number} L */
const wzrost = (L) => Math.min(1, Math.max(0, (L - 1) / (PELNY_ROZKWIT - 1)));

/**
 * @param {number} L poziom @param {'awans'|'rosl'} p prefiks klas @param {string} [dodatkowa] klasa rysunku
 * @param {string} [g] gatunek (domyślnie wybrany)
 */
export function rysujRoslinePoziomu(L, p, dodatkowa = '', g = gatunek()) {
  const t = wzrost(L);
  const el = (/** @type {string} */ tag, /** @type {Record<string, any>} */ a, /** @type {number} */ opoznienie = -1, ...dzieci) => {
    const e = s(tag, a, ...dzieci);
    if (p === 'awans' && opoznienie >= 0) /** @type {SVGElement} */ (e).style.animationDelay = `${opoznienie}s`;
    return e;
  };
  const czesci = [];
  const lisc = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ kat, /** @type {number} */ r, /** @type {number} */ i) =>
    el('ellipse', { class: `${p}__lisc`, cx: x, cy: y, rx: r, ry: r * 0.45, transform: `rotate(${kat} ${x} ${y})` }, 1.1 + i * 0.08);
  const kwiat = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ i, ile = 5) =>
    el('g', { class: `${p}__kwiat`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, 1.8 + i * 0.15,
      ...Array.from({ length: ile }, (_, j) => s('ellipse', { class: `${p}__platek`, cx: (Math.cos((j / ile) * Math.PI * 2) * r * 0.9).toFixed(1), cy: (Math.sin((j / ile) * Math.PI * 2) * r * 0.9).toFixed(1), rx: r * 0.62, ry: r * 0.42, transform: `rotate(${(j / ile) * 360} ${(Math.cos((j / ile) * Math.PI * 2) * r * 0.9).toFixed(1)} ${(Math.sin((j / ile) * Math.PI * 2) * r * 0.9).toFixed(1)})` })),
      s('circle', { class: `${p}__srodek`, r: r * 0.55 }));
  const pak = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => el('ellipse', { class: `${p}__pak`, cx: x, cy: y, rx: r * 0.6, ry: r }, 1.6);

  if (g === 'kaktus') {
    const wys = 14 + t * 96, szer = 9 + t * 9;
    czesci.push(el('rect', { class: `${p}__lodyga ${p}__lodyga--kaktus`, x: -szer / 2, y: -wys, width: szer, height: wys, rx: szer / 2 }, 0.5));
    const ramiona = Math.min(4, Math.floor((L - 1) / 4));
    for (let i = 0; i < ramiona; i++) {
      const strona = i % 2 ? 1 : -1, y = -wys * (0.35 + i * 0.13), dl = 10 + t * 18;
      czesci.push(el('path', { class: `${p}__lodyga ${p}__lodyga--kaktus`, d: `M${strona * szer * 0.4} ${y} h${strona * 10} v${-dl}`, fill: 'none', 'stroke-linejoin': 'round' }, 1 + i * 0.1));
    }
    const kwiaty = Math.max(0, Math.min(6, L - 7));
    for (let i = 0; i < kwiaty; i++) czesci.push(kwiat(((i % 3) - 1) * szer * 0.45, -wys - 2 + (i > 2 ? 10 : 0), 5, i, 6));
    if (L >= 4 && !kwiaty) czesci.push(pak(0, -wys - 3, 3.5));
  } else if (g === 'jablon') {
    const wys = 16 + t * 70;
    czesci.push(el('path', { class: `${p}__lodyga ${p}__lodyga--pien`, d: `M0 0 C -3 ${-wys / 3} 3 ${(-2 * wys) / 3} 0 ${-wys}` }, 0.5));
    if (L >= 6) czesci.push(el('path', { class: `${p}__lodyga ${p}__lodyga--pien`, d: `M0 ${-wys * 0.6} q -14 -8 -22 -22 M0 ${-wys * 0.7} q 14 -8 22 -20` }, 0.9));
    const korona = Math.min(14, L);
    for (let i = 0; i < korona; i++) {
      const kat = (i / Math.max(korona, 1)) * Math.PI * 2, r = 6 + t * 24;
      czesci.push(el('circle', { class: `${p}__lisc ${p}__lisc--korona`, cx: (Math.cos(kat) * r * 0.8).toFixed(1), cy: (-wys - 4 + Math.sin(kat) * r * 0.6).toFixed(1), r: 6 + t * 10 }, 1.1 + i * 0.05));
    }
    const kwiaty = L >= 10 && L < 20 ? Math.min(8, L - 9) : 0;
    for (let i = 0; i < kwiaty; i++) czesci.push(kwiat(Math.cos(i * 2.4) * (12 + t * 14), -wys - 4 + Math.sin(i * 2.4) * (8 + t * 9), 3.2, i));
    const jablka = L >= 20 ? Math.min(12, L - 19) : 0;
    for (let i = 0; i < jablka; i++) czesci.push(el('circle', { class: `${p}__owoc`, cx: (Math.cos(i * 2.1) * (14 + t * 14)).toFixed(1), cy: (-wys + Math.sin(i * 2.1) * (10 + t * 9)).toFixed(1), r: 3.6 }, 1.9 + i * 0.1));
  } else if (g === 'monstera') {
    const ile = Math.min(9, 1 + Math.floor(L / 3));
    for (let i = 0; i < ile; i++) {
      const kat = -62 + (i / Math.max(1, ile - 1)) * 124, dl = 24 + t * 54 * (0.78 + (i % 3) * 0.1);
      const x = Math.sin((kat * Math.PI) / 180) * dl, y = -Math.cos((kat * Math.PI) / 180) * dl;
      czesci.push(el('path', { class: `${p}__lodyga`, d: `M0 0 Q ${x * 0.3} ${y * 0.6} ${x.toFixed(1)} ${y.toFixed(1)}` }, 0.5 + i * 0.05));
      const r = 8 + t * 9;
      czesci.push(el('g', { class: `${p}__lisc-grupa`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${kat})` }, 1.1 + i * 0.08,
        s('ellipse', { class: `${p}__lisc ${p}__lisc--monstera`, cx: 0, cy: -r * 0.5, rx: r, ry: r * 0.85 }),
        ...(L >= 8 ? [s('ellipse', { class: `${p}__dziurka`, cx: -r * 0.45, cy: -r * 0.45, rx: r * 0.18, ry: r * 0.09 }), s('ellipse', { class: `${p}__dziurka`, cx: r * 0.45, cy: -r * 0.6, rx: r * 0.18, ry: r * 0.09 })] : [])));
    }
  } else if (g === 'lawenda') {
    const ile = Math.min(11, 1 + Math.floor(L / 2.5));
    for (let i = 0; i < ile; i++) {
      const kat = -40 + (i / Math.max(1, ile - 1)) * 80, dl = 20 + t * 80 * (0.8 + (i % 3) * 0.1);
      const x = Math.sin((kat * Math.PI) / 180) * dl, y = -Math.cos((kat * Math.PI) / 180) * dl;
      czesci.push(el('path', { class: `${p}__lodyga ${p}__lodyga--cienka`, d: `M0 0 Q ${(x * 0.2).toFixed(1)} ${(y * 0.5).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}` }, 0.5 + i * 0.05));
      if (L >= 5) for (let k = 0; k < Math.min(6, 1 + Math.floor((L - 4) / 3)); k++) czesci.push(el('ellipse', { class: `${p}__platek ${p}__platek--klos`, cx: (x * (1 - k * 0.06)).toFixed(1), cy: (y * (1 - k * 0.06)).toFixed(1), rx: 2.4, ry: 3.4 }, 1.8 + i * 0.05));
    }
    for (let i = 0; i < Math.min(6, 2 + Math.floor(L / 4)); i++) czesci.push(lisc((i - 2.5) * 5, -4 - (i % 2) * 3, (i - 2.5) * 18, 7, i));
  } else {
    // Słonecznik i róża: łodyga rośnie z poziomem, liście co poziom, potem pąk i kwiaty.
    const roza = g === 'roza';
    const wys = 18 + t * 104;
    czesci.push(el('path', { class: `${p}__lodyga`, d: `M0 0 C -8 ${-wys / 3} 8 ${(-2 * wys) / 3} 0 ${-wys}` }, 0.5));
    const liscie = Math.min(roza ? 10 : 8, 1 + Math.floor(L * (roza ? 0.5 : 0.4)));
    for (let i = 0; i < liscie; i++) {
      const strona = i % 2 ? 1 : -1, y = -wys * (0.18 + (i / Math.max(liscie, 1)) * 0.7);
      czesci.push(lisc(strona * (roza ? 9 : 12), y, strona * -28, roza ? 8 + t * 3 : 10 + t * 6, i));
    }
    if (roza) {
      const kwiaty = Math.max(0, Math.min(7, Math.floor((L - 5) / 3)));
      if (L >= 4 && L < 8) czesci.push(pak(0, -wys - 4, 4.5));
      for (let i = 0; i < kwiaty; i++) {
        const x = i === 0 ? 0 : (i % 2 ? -1 : 1) * (10 + Math.floor((i + 1) / 2) * 8), y = i === 0 ? -wys - 4 : -wys + 14 + i * 7;
        if (i) czesci.push(el('path', { class: `${p}__lodyga ${p}__lodyga--cienka`, d: `M0 ${y + 16} Q ${x / 2} ${y + 8} ${x} ${y}` }, 1.5));
        czesci.push(kwiat(x, y, 5.5 + t * 2.5, i, 7));
      }
    } else {
      if (L >= 5 && L < 9) czesci.push(pak(0, -wys - 5, 5 + t * 3));
      if (L >= 9) czesci.push(kwiat(0, -wys - 4, 7 + t * 9, 0, 12 + Math.min(8, Math.floor((L - 9) / 2))));
      for (let i = 0; i < Math.min(2, Math.max(0, Math.floor((L - 18) / 6))); i++) czesci.push(kwiat((i ? 1 : -1) * 26, -wys * 0.62, 7, i + 1, 10));
    }
  }
  return s('svg', { class: `${p}__roslina ${p}--${g} ${dodatkowa}`.trim(), viewBox: '-80 -150 160 170', 'aria-hidden': 'true' },
    s('ellipse', { class: `${p}__ziemia`, cx: 0, cy: 8, rx: 60, ry: 10 }),
    s('ellipse', { class: `${p}__nasiono`, cx: 0, cy: 0, rx: 9, ry: 6 }), ...czesci);
}
