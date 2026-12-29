// @ts-check
/**
 * Koło życia: 8 obszarów ocenianych w skali 1–10. Wynik z quizu (4 stwierdzenia na obszar, w tym jedno odwrócone,
 * plus pytanie o ważność) albo z szybkiej oceny suwakami. Zapis jako przegląd rodzaju 'wheel' (tabela reviews).
 * To narzędzie do refleksji, nie zwalidowany test psychologiczny.
 */
import * as db from './db.js';
import { ymd } from './obliczenia.js';
import { $, h, s, toast } from './utils.js';
import { XP } from './postepy.js';
import { konfetti, dymekXP, bezRuchu } from './animacje.js';
import { okno, zamknijOkno } from './okno.js';
import { otworzCel } from './rok.js';
import { otworzEdycje } from './nawyki.js';

/** Nazwy nawyków i zadań, które już są (krok „Dodano ✓”). */
let juzSa = new Set();
/** Koło, z którym porównujemy (id; '' = bez porównania; null = poprzednie). */
/** @type {string|null} */ let porownanie = null;

export const tytul = 'Koło życia';

/** Obszary koła: id, nazwa krótka, pełna, kolor, obszar celu rocznego. */
export const OBSZARY_KOLA = Object.freeze([
  { id: 'zdrowie', krotko: 'Zdrowie', nazwa: 'Zdrowie i energia', kolor: '#5FB48C', cel: 'zdrowie' },
  { id: 'praca', krotko: 'Praca', nazwa: 'Praca i kariera', kolor: '#4E8FBF', cel: 'praca' },
  { id: 'finanse', krotko: 'Finanse', nazwa: 'Finanse', kolor: '#D8A93F', cel: 'finanse' },
  { id: 'bliscy', krotko: 'Bliscy', nazwa: 'Rodzina i partner', kolor: '#D97EA4', cel: 'relacje' },
  { id: 'ludzie', krotko: 'Przyjaciele', nazwa: 'Przyjaciele i ludzie', kolor: '#E9976B', cel: 'relacje' },
  { id: 'rozwoj', krotko: 'Rozwój', nazwa: 'Rozwój i nauka', kolor: '#7C6BC4', cel: 'rozwoj' },
  { id: 'odpoczynek', krotko: 'Odpoczynek', nazwa: 'Odpoczynek i pasje', kolor: '#4FB3B8', cel: 'inne' },
  { id: 'dom', krotko: 'Dom', nazwa: 'Dom i otoczenie', kolor: '#B4825A', cel: 'dom' },
]);

/** Stwierdzenia quizu: [tekst, odwrócone?]. */
export const PYTANIA = Object.freeze({
  zdrowie: [['Zwykle się wysypiam.', false], ['Mam energię na to, co chcę robić w ciągu dnia.', false], ['Ruszam się tyle, ile potrzebuje moje ciało.', false], ['Dolegliwości często przeszkadzają mi w codziennym życiu.', true], ['Jem w sposób, który mi służy.', false]],
  praca: [['Moja praca (albo nauka) daje mi poczucie sensu.', false], ['Wiem, w jakim kierunku chcę się rozwijać zawodowo.', false], ['Mam wpływ na to, jak wygląda mój dzień pracy.', false], ['Praca często odbiera mi siły na resztę życia.', true], ['Czuję, że to, co robię, jest doceniane.', false]],
  finanse: [['Moje dochody pokrywają bieżące potrzeby.', false], ['Mam odłożone pieniądze na nieprzewidziane wydatki.', false], ['Wiem, na co wydaję pieniądze.', false], ['Myśli o pieniądzach często mnie niepokoją.', true], ['Mam plan na swoje pieniądze na najbliższy rok.', false]],
  bliscy: [['Czuję bliskość z rodziną lub partnerem.', false], ['Mogę liczyć na wsparcie bliskich.', false], ['Spędzamy razem czas, który ma dla mnie wartość.', false], ['W relacjach z bliskimi jest więcej napięcia niż spokoju.', true], ['Potrafię rozmawiać z bliskimi o trudnych sprawach.', false]],
  ludzie: [['Mam osoby, do których mogę zadzwonić z problemem.', false], ['Spotykam się z ludźmi tak często, jak chcę.', false], ['Czuję, że należę do jakiejś grupy lub społeczności.', false], ['Często czuję się samotnie.', true], ['Mam z kim dzielić radości i sukcesy.', false]],
  rozwoj: [['Regularnie uczę się czegoś nowego.', false], ['Mam cele, które mnie motywują.', false], ['Czuję, że rozwijam się w porównaniu z zeszłym rokiem.', false], ['Ciągle odkładam to, czego naprawdę chcę się nauczyć.', true], ['Podejmuję wyzwania, które mnie rozwijają, nawet gdy są trudne.', false]],
  odpoczynek: [['Mam czas tylko dla siebie.', false], ['Regularnie robię coś wyłącznie dla przyjemności.', false], ['Potrafię odpocząć bez poczucia winy.', false], ['Moje dni są tak wypełnione, że brakuje w nich miejsca na radość.', true], ['Odpoczynek naprawdę mnie regeneruje.', false]],
  dom: [['Dobrze się czuję w miejscu, w którym mieszkam.', false], ['Mój dom pomaga mi odpocząć.', false], ['Moja okolica i otoczenie mi sprzyjają.', false], ['Sprawy do załatwienia w domu ciągle mnie przytłaczają.', true], ['Mam w domu miejsce, które jest tylko moje.', false]],
});
const SKALA = ['Zdecydowanie nie', 'Raczej nie', 'Trudno powiedzieć', 'Raczej tak', 'Zdecydowanie tak'];
const WAZNOSC = ['Mało ważny', 'Średnio', 'Ważny', 'Bardzo ważny', 'Najważniejszy'];

/**
 * Wynik obszaru 1–10 z odpowiedzi 1–5 (odwrócone liczone jako 6 − x). Null, gdy brak odpowiedzi.
 * @param {(number|null|undefined)[]} odp @param {boolean[]} odwrocone
 */
export function wynikObszaru(odp, odwrocone) {
  const w = odp.map((x, i) => (x == null ? null : odwrocone[i] ? 6 - x : x)).filter((x) => x != null);
  if (!w.length) return null;
  const srednia = /** @type {number[]} */ (w).reduce((a, b) => a + b, 0) / w.length;
  return Math.round((1 + ((srednia - 1) / 4) * 9) * 10) / 10;
}

/**
 * Obszary, którym warto się przyjrzeć: największa różnica między ważnością (1–5 → 2–10) a wynikiem.
 * @param {Record<string, number>} wyniki @param {Record<string, number>} [waznosc]
 */
export function priorytety(wyniki, waznosc = {}) {
  return OBSZARY_KOLA.filter((o) => wyniki[o.id] != null)
    .map((o) => ({ ...o, wynik: wyniki[o.id], luka: (waznosc[o.id] ? waznosc[o.id] * 2 : 8) - wyniki[o.id] }))
    .sort((a, b) => b.luka - a.luka || a.wynik - b.wynik);
}

/** Wybrane koło do pokazania (id) i do porównania. */
let pokazane = '';
/** Koło już narysowane z animacją (bez powtórki przy każdej synchronizacji). */
let animowane = '';

export function init() {
  $('#kolo-quiz').addEventListener('click', () => quiz());
  $('#kolo-szybko').addEventListener('click', () => szybkaOcena());
}

export async function render() {
  const [nawyki, zadania] = await Promise.all([db.wszystkie('habits'), db.wszystkie('tasks')]);
  juzSa = new Set([...nawyki.map((n) => n.name), ...zadania.map((z) => z.title)]);
  const kola = (await db.wszystkie('reviews')).filter((r) => r.kind === 'wheel' && r.answers?.wyniki)
    .sort((a, b) => String(b.period_start).localeCompare(String(a.period_start)) || String(b.updated_at).localeCompare(String(a.updated_at)));
  const biezace = kola.find((k) => k.id === pokazane) ?? kola[0];
  const starsze = biezace ? kola.slice(kola.indexOf(biezace) + 1) : [];
  // Porównanie (0.22.0): domyślnie z poprzednim kołem, można wybrać dowolne starsze albo wyłączyć.
  const poprzednie = porownanie === '' ? undefined : (starsze.find((k) => k.id === porownanie) ?? starsze[0]);
  if (!biezace) {
    $('#kolo-wynik').replaceChildren(h('div', { class: 'kolo-start' },
      rysujKolo(Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, 0])), null, { pusty: true }),
      h('p', { text: 'Koło życia pokazuje, jak oceniasz 8 obszarów swojego życia w skali 1–10. Odpowiedz na 48 krótkich pytań (ok. 6 minut), na końcu możesz poprawić wynik każdego obszaru i dopisać swoje przemyślenia. Możesz też ocenić obszary od razu suwakami.' })));
    $('#kolo-historia').replaceChildren();
    return;
  }
  const { wyniki, waznosc = {} } = biezace.answers;
  const lista = priorytety(wyniki, waznosc);
  const srednia = Object.values(wyniki).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0) / Object.values(wyniki).length;
  const roznica = (/** @type {string} */ id) => (poprzednie?.answers?.wyniki?.[id] == null ? null : Math.round((wyniki[id] - poprzednie.answers.wyniki[id]) * 10) / 10);
  const fmt = (/** @type {number} */ x) => x.toFixed(1).replace('.', ',');
  const kluczAnimacji = `${biezace.id}|${biezace.updated_at}`;
  $('#kolo-wynik').replaceChildren(...[
    h('p', { class: 'kolo-data', text: `${dataPl(biezace.period_start)} · ${biezace.answers.tryb === 'quiz' ? 'quiz' : 'szybka ocena'} · średnio ${fmt(srednia)} / 10` }),
    rysujKolo(wyniki, poprzednie?.answers?.wyniki ?? null, { animuj: animowane !== kluczAnimacji }),
    starsze.length ? wyborPorownania(starsze, poprzednie) : null,
    poprzednie ? h('p', { class: 'drobny kolo-legenda' }, h('span', { class: 'kolo-legenda__linia', 'aria-hidden': 'true' }), ` Przerywana linia: ${dataPl(poprzednie.period_start)}. Strzałki pokazują zmianę.`) : null,
    h('ul', { class: 'kolo-lista' }, OBSZARY_KOLA.map((o) => {
      const r = roznica(o.id);
      const kropka = h('span', { class: 'kolo-lista__kropka', 'aria-hidden': 'true' });
      kropka.style.background = o.kolor;
      const test = biezace.answers.wynikiTestu?.[o.id];
      return h('li', {}, kropka, h('span', { class: 'kolo-lista__nazwa' }, o.nazwa,
        test != null && Math.abs(test - wyniki[o.id]) >= 0.25 ? h('span', { class: 'kolo-lista__test', text: ` (test: ${fmt(test)})` }) : ''),
        h('strong', { text: fmt(wyniki[o.id]) }),
        r ? h('span', { class: `kolo-lista__zmiana ${r > 0 ? 'w-gore' : 'w-dol'}`, text: `${r > 0 ? '▲' : '▼'} ${fmt(Math.abs(r))}` }) : h('span'));
    })),
    h('div', { class: 'przyciski' }, h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Popraw oceny i przemyślenia', on: { click: () => edytujKolo(biezace) } })),
    Object.keys(biezace.answers.notatki ?? {}).length ? h('details', { class: 'rozwijane kolo-notatki' }, h('summary', { text: 'Twoje przemyślenia' }),
      h('dl', {}, ...OBSZARY_KOLA.filter((o) => biezace.answers.notatki[o.id]).flatMap((o) => [h('dt', { text: o.nazwa }), h('dd', { text: biezace.answers.notatki[o.id] })]))) : null,
    h('section', { class: 'kolo-fokus' },
      h('h2', { text: 'Na czym się skupić' }),
      h('p', { class: 'drobny', text: biezace.answers.waznosc ? 'Trzy obszary z największą różnicą między tym, jak są dla Ciebie ważne, a tym, jak je oceniasz. Wybierz jeden mały krok: zamień go w nawyk, zadanie na ten tydzień albo cel.' : 'Trzy najniżej ocenione obszary. Wybierz jeden mały krok: zamień go w nawyk, zadanie na ten tydzień albo cel.' }),
      ...lista.slice(0, 3).map((o, i) => kartaFokusu(o, i, biezace.answers))),
    null,
    h('p', { class: 'drobny kolo-uwaga', text: 'To narzędzie do refleksji, nie test psychologiczny. Wynik pokazuje Twoją ocenę w tej chwili. Warto wracać co kwartał i porównywać.' }),
  ].filter((x) => x != null));

  animowane = kluczAnimacji;
  $('#kolo-historia').replaceChildren(...(kola.length > 1 ? [h('h2', { text: 'Poprzednie koła' }), h('ul', { class: 'kolo-historia' }, kola.map((k) => h('li', {},
    h('button', { type: 'button', class: `link${k === biezace ? ' kolo-historia--wybrane' : ''}`, 'aria-current': k === biezace ? 'true' : null,
      text: `${dataPl(k.period_start)} · średnio ${fmt(Object.values(/** @type {Record<string, number>} */ (k.answers.wyniki)).reduce((a, b) => a + b, 0) / OBSZARY_KOLA.length)}`,
      on: { click: () => { pokazane = k.id; porownanie = null; render(); } } }))))] : []));
}

/** Pierwszy dzień kwartału dla daty. @param {string} d */
const poczatekKwartalu = (d) => `${d.slice(0, 4)}-${String(Math.floor((Number(d.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;

/**
 * Karta na ekranie Dziś (0.22.0): w kwartale bez koła życia zachęta do nowego, z porównaniem z poprzednim.
 * „Później” chowa ją do następnego kwartału.
 * @param {HTMLElement} kontener @param {string} data
 */
export async function renderKartaKola(kontener, data) {
  const sekcja = /** @type {HTMLElement} */ (kontener.closest('section'));
  const kwartal = poczatekKwartalu(data);
  const kola = (await db.wszystkie('reviews')).filter((r) => r.kind === 'wheel' && r.answers?.wyniki).sort((a, b) => String(b.period_start).localeCompare(String(a.period_start)));
  const ukryte = await db.meta('koloPozniej', null);
  if (data !== ymd() || kola.some((k) => String(k.period_start) >= kwartal) || ukryte === kwartal) { sekcja.hidden = true; return; }
  sekcja.hidden = false;
  const q = Math.floor((Number(data.slice(5, 7)) - 1) / 3) + 1;
  const ostatnie = kola[0];
  kontener.replaceChildren(h('div', { class: 'karta-kola' },
    h('div', { class: 'karta-kola__kolo', 'aria-hidden': 'true' }, rysujKolo(ostatnie?.answers?.wyniki ?? Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, 5])), null, { animuj: false, pusty: !ostatnie })),
    h('div', { class: 'karta-kola__tresc' },
      h('p', { class: 'karta-kola__nad', text: `Nowy kwartał · Q${q} ${data.slice(0, 4)}` }),
      h('p', { class: 'karta-kola__tytul', text: ostatnie ? 'Czas na koło życia' : 'Zrób swoje pierwsze koło życia' }),
      h('p', { class: 'drobny', text: ostatnie ? `Ostatnie: ${dataPl(ostatnie.period_start)}. Zobacz, co się zmieniło od tamtej pory.` : '8 obszarów życia w skali 1–10. Wracaj co kwartał i porównuj.' }),
      h('div', { class: 'przyciski' },
        h('a', { class: 'btn btn-glowny btn-maly', href: '#kolo', text: 'Wypełnij' }),
        h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly', text: 'Później', on: { click: async () => { await db.ustawMeta('koloPozniej', kwartal); sekcja.hidden = true; } } })))));
}

/** Lista „Porównaj z:” (0.22.0). @param {any[]} starsze @param {any} wybrane */
function wyborPorownania(starsze, wybrane) {
  const sel = /** @type {HTMLSelectElement} */ (h('select', { id: 'kolo-porownaj' },
    h('option', { value: '', text: 'bez porównania' }),
    ...starsze.map((k) => h('option', { value: k.id, text: dataPl(k.period_start) }))));
  sel.value = wybrane?.id ?? '';
  sel.addEventListener('change', () => { porownanie = sel.value; render(); });
  return h('div', { class: 'pole pole--w-linii kolo-porownaj' }, h('label', { for: 'kolo-porownaj', text: 'Porównaj z:' }), sel);
}

/** @param {string} d */
const dataPl = (d) => new Date(`${d}T12:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

/** Małe kroki dla obszarów: [tekst, co z tego zrobić (nawyk / zadanie na ten tydzień / cel), ikona nawyku]. */
const KROKI = Object.freeze(/** @type {Record<string, [string, 'nawyk'|'zadanie'|'cel', string][]>} */ ({
  zdrowie: [['Kładź się spać o stałej porze, także w weekend', 'nawyk', '🌙'], ['20 minut spaceru dziennie', 'nawyk', '🚶'], ['Szklanka wody zaraz po przebudzeniu', 'nawyk', '💧'],
    ['Warzywa do jednego posiłku dziennie', 'nawyk', '🥗'], ['Bez ekranu 30 minut przed snem', 'nawyk', '📵'], ['5 minut rozciągania rano', 'nawyk', '🧘'],
    ['Umów zaległą wizytę kontrolną', 'zadanie', ''], ['Zaplanuj 2 treningi w tym tygodniu', 'zadanie', ''], ['Przebiec 5 km do końca kwartału', 'cel', '']],
  praca: [['Zapisz, co w pracy daje energię, a co ją zabiera', 'zadanie', ''], ['Pierwsza godzina pracy na najważniejsze zadanie', 'nawyk', '🎯'], ['Dwa bloki skupienia bez powiadomień', 'nawyk', '🔕'],
    ['Porozmawiaj z przełożoną albo przełożonym o rozwoju', 'zadanie', ''], ['Kończ pracę o stałej godzinie', 'nawyk', '⏰'], ['15 minut dziennie na jedną umiejętność zawodową', 'nawyk', '🛠'],
    ['Wypisz 3 sukcesy z ostatniego kwartału', 'zadanie', ''], ['Odmów jednej rzeczy, która nie jest Twoja', 'zadanie', ''], ['Nowa rola albo projekt, które Cię ciekawią', 'cel', '']],
  finanse: [['Zapisuj wydatki codziennie przez miesiąc', 'nawyk', '💰'], ['Ustaw stały przelew na oszczędności w dniu wypłaty', 'zadanie', ''], ['Przejrzyj subskrypcje i anuluj jedną', 'zadanie', ''],
    ['24 godziny namysłu przed zakupem powyżej 100 zł', 'nawyk', '🛒'], ['10 minut przeglądu finansów w niedzielę', 'nawyk', '📊'], ['Sprawdź oprocentowanie konta oszczędnościowego', 'zadanie', ''],
    ['Ustal miesięczny limit na jedzenie na mieście', 'zadanie', ''], ['Poduszka bezpieczeństwa: 3 miesiące wydatków', 'cel', ''], ['Spłacić najdroższy dług', 'cel', '']],
  bliscy: [['Wspólny wieczór bez telefonów', 'nawyk', '📵'], ['Codziennie jedno podziękowanie bliskim', 'nawyk', '💛'], ['10 minut rozmowy wieczorem o tym, jak minął dzień', 'nawyk', '🗨'],
    ['Wspólny posiłek przy stole', 'nawyk', '🍽'], ['Zapytaj bliską osobę, czego teraz potrzebuje', 'zadanie', ''], ['Zadzwoń do kogoś z rodziny bez okazji', 'zadanie', ''],
    ['Napisz kartkę albo list do bliskiej osoby', 'zadanie', ''], ['Zaplanuj wspólny dzień albo wyjazd', 'zadanie', ''], ['Wspólna tradycja raz w miesiącu', 'cel', '']],
  ludzie: [['Odezwij się do kogoś, z kim dawno się nie słyszeliście', 'zadanie', ''], ['Zaproś kogoś na kawę w tym tygodniu', 'zadanie', ''], ['Wyślij komuś wiadomość z miłym wspomnieniem', 'zadanie', ''],
    ['Odpowiedz na zaległe wiadomości', 'zadanie', ''], ['Wpisz urodziny przyjaciół do kalendarza', 'zadanie', ''], ['Jedna wiadomość dziennie do znajomej osoby', 'nawyk', '✉️'],
    ['Dołącz do grupy, klubu albo zajęć wokół pasji', 'cel', ''], ['Jedno wyjście towarzyskie w miesiącu', 'cel', ''], ['Wolontariat albo pomoc sąsiedzka', 'cel', '']],
  rozwoj: [['15 minut nauki dziennie', 'nawyk', '📚'], ['Wieczorem zapisz jedną nową rzecz z całego dnia', 'nawyk', '✍️'], ['Podcast albo wykład zamiast przewijania telefonu', 'nawyk', '🎧'],
    ['Czytanie 20 stron dziennie', 'nawyk', '📖'], ['Zapisz się na kurs, który odkładasz', 'zadanie', ''], ['Poproś kogoś o informację zwrotną', 'zadanie', ''],
    ['Zrób w tym tygodniu coś po raz pierwszy', 'zadanie', ''], ['Jedna książka miesięcznie', 'cel', ''], ['Nowa umiejętność do końca kwartału', 'cel', '']],
  odpoczynek: [['10 minut dziennie bez ekranu i bez zadań', 'nawyk', '🌿'], ['Spacer bez telefonu', 'nawyk', '🍃'], ['Wieczorny rytuał: kąpiel, muzyka, książka', 'nawyk', '🛁'],
    ['Godzina na dawną pasję', 'nawyk', '🎨'], ['Wpisz do Tygodnia blok czasu tylko dla siebie', 'zadanie', ''], ['Zrób listę 10 rzeczy, które sprawiają Ci radość', 'zadanie', ''],
    ['Jeden wieczór w tygodniu bez planów', 'zadanie', ''], ['Zaplanuj urlop', 'zadanie', ''], ['Weekend bez pracy raz w miesiącu', 'cel', '']],
  dom: [['10 minut porządków wieczorem', 'nawyk', '🧺'], ['Wietrzenie mieszkania rano', 'nawyk', '🪟'], ['Pościelone łóżko zaraz po wstaniu', 'nawyk', '🛏'],
    ['Załatw jedną rzecz w domu, która przeszkadza', 'zadanie', ''], ['Pozbądź się 10 niepotrzebnych rzeczy', 'zadanie', ''], ['Kup roślinę albo kwiaty do pokoju', 'zadanie', ''],
    ['Odkryj nowe miejsce w okolicy', 'zadanie', ''], ['Kącik w domu tylko dla siebie', 'cel', ''], ['Lista napraw: jedna w każdym miesiącu', 'cel', '']],
}));
/** Od którego kroku zaczynać listę w obszarze („Inne propozycje” przesuwa). */
const przesuniecie = /** @type {Record<string, number>} */ ({});

/**
 * Karta „Na czym się skupić”: wynik, ważność, Twoja notatka, 3 małe kroki z przyciskami (nawyk, zadanie na ten tydzień, cel)
 * i „Inne propozycje”.
 * @param {ReturnType<typeof priorytety>[number]} o @param {number} i @param {any} answers
 */
function kartaFokusu(o, i, answers) {
  const fmt = (/** @type {number} */ x) => x.toFixed(1).replace('.', ',');
  const kroki = KROKI[o.id] ?? [];
  const lista = h('ul', { class: 'kroki' });
  const rysujKroki = () => {
    const od = przesuniecie[o.id] ?? (i * 2) % kroki.length;
    const wybrane = [0, 1, 2].map((j) => kroki[(od + j) % kroki.length]);
    lista.replaceChildren(...wybrane.map(([tekst, typ, ikona]) => {
      const przycisk = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny btn-maly kroki__akcja',
        text: typ === 'nawyk' ? '+ Nawyk' : typ === 'zadanie' ? '+ Na ten tydzień' : '+ Cel', 'aria-label': `${typ === 'nawyk' ? 'Dodaj jako nawyk' : typ === 'zadanie' ? 'Dodaj jako zadanie na dziś' : 'Dodaj jako cel'}: ${tekst}` }));
      if (juzSa.has(tekst)) { przycisk.textContent = 'Dodano ✓'; przycisk.disabled = true; }
      przycisk.addEventListener('click', async () => {
        if (typ === 'cel') { otworzCel(null, { area: o.cel, year: Number(ymd().slice(0, 4)), title: tekst }); return; }
        if (typ === 'nawyk') {
          // Pełne okno nawyku (0.22.0): częstotliwość jak w zwykłym nawyku — codziennie, X razy w tygodniu albo wybrane dni.
          otworzEdycje(null, { name: tekst, icon: ikona || '✓', color: KOLOR_NAWYKU[o.id] ?? 'lawenda' });
          return;
        }
        przycisk.disabled = true;
        {
          await db.zapisz('tasks', { title: tekst, due_date: ymd() });
          toast(`Dodano do Tygodnia (na dziś): ${tekst}`);
        }
        przycisk.textContent = 'Dodano ✓';
      });
      return h('li', { class: 'kroki__krok' }, h('span', { class: 'kroki__ikona', 'aria-hidden': 'true', text: typ === 'nawyk' ? (ikona || '✓') : typ === 'zadanie' ? '☐' : '🎯' }), h('span', { class: 'kroki__tekst', text: tekst }), przycisk);
    }));
  };
  rysujKroki();
  const karta = h('div', { class: 'kolo-fokus__karta' },
    h('p', { class: 'kolo-fokus__naglowek' }, h('span', { class: 'kolo-fokus__nr', text: String(i + 1) }), h('strong', { text: o.nazwa }), ` · ${fmt(o.wynik)} / 10`,
      answers.waznosc?.[o.id] ? ` · ważność: ${WAZNOSC[answers.waznosc[o.id] - 1].toLowerCase()}` : ''),
    answers.notatki?.[o.id] ? h('p', { class: 'kolo-fokus__notatka', text: `„${answers.notatki[o.id]}”` }) : null,
    h('p', { class: 'drobny', text: 'Małe kroki:' }), lista,
    h('div', { class: 'przyciski' },
      h('button', { type: 'button', class: 'link', text: '↻ Inne propozycje', on: { click: () => { przesuniecie[o.id] = ((przesuniecie[o.id] ?? (i * 2) % kroki.length) + 3) % kroki.length; rysujKroki(); } } }),
      h('button', { type: 'button', class: 'link', text: '+ Własny cel w tym obszarze', on: { click: () => otworzCel(null, { area: o.cel, year: Number(ymd().slice(0, 4)) }) } })));
  karta.style.setProperty('--kolor', o.kolor);
  return karta;
}

/** Kolor nawyku dodanego z obszaru koła. */
const KOLOR_NAWYKU = /** @type {Record<string, string>} */ ({ zdrowie: 'mieta', praca: 'niebo', finanse: 'piasek', bliscy: 'roz', ludzie: 'brzoskwinia', rozwoj: 'lawenda', odpoczynek: 'mieta', dom: 'piasek' });

/**
 * Koło jako SVG: 8 klinów o promieniu zależnym od wyniku, siatka 2/4/6/8/10, poprzednie koło przerywaną linią.
 * @param {Record<string, number>} wyniki @param {Record<string, number>|null} poprzednie @param {{ pusty?: boolean, animuj?: boolean }} [o]
 */
export function rysujKolo(wyniki, poprzednie, { pusty = false, animuj = true } = {}) {
  const C = 180, R = 118, n = OBSZARY_KOLA.length, krok = (2 * Math.PI) / n;
  const pkt = (/** @type {number} */ r, /** @type {number} */ k) => [C + r * Math.sin(k), C - r * Math.cos(k)].map((x) => x.toFixed(1)).join(' ');
  const klin = (/** @type {number} */ r, /** @type {number} */ i) => `M${C} ${C} L${pkt(r, i * krok)} A${r} ${r} 0 0 1 ${pkt(r, (i + 1) * krok)} Z`;
  const ruch = animuj && !bezRuchu();
  const opis = OBSZARY_KOLA.map((o) => `${o.nazwa} ${wyniki[o.id] ?? '–'}`).join(', ');
  return s('svg', { class: `kolo${pusty ? ' kolo--puste' : ''}`, viewBox: '-46 0 452 360', role: 'img', 'aria-label': pusty ? 'Puste koło życia' : `Koło życia: ${opis}` },
    ...[2, 4, 6, 8, 10].map((x) => s('circle', { class: 'kolo__siatka', cx: C, cy: C, r: (R * x) / 10 })),
    ...OBSZARY_KOLA.map((_, i) => s('line', { class: 'kolo__szprycha', x1: C, y1: C, x2: pkt(R, i * krok).split(' ')[0], y2: pkt(R, i * krok).split(' ')[1] })),
    ...OBSZARY_KOLA.map((o, i) => {
      const w = Math.max(0, Math.min(10, wyniki[o.id] ?? 0));
      const el = s('path', { class: `kolo__klin${ruch ? ' kolo__klin--ruch' : ''}`, d: klin((R * w) / 10, i), fill: o.kolor });
      /** @type {SVGElement} */ (el).style.animationDelay = `${i * 70}ms`;
      return el;
    }),
    ...(poprzednie ? OBSZARY_KOLA.map((o, i) => (poprzednie[o.id] == null ? null : s('path', { class: 'kolo__poprzednie', d: klin((R * poprzednie[o.id]) / 10, i) }))).filter((x) => x != null) : []),
    ...OBSZARY_KOLA.map((o, i) => {
      const k = (i + 0.5) * krok;
      const x = C + (R + 22) * Math.sin(k), y = C - (R + 22) * Math.cos(k);
      const kotwica = Math.abs(Math.sin(k)) < 0.2 ? 'middle' : Math.sin(k) > 0 ? 'start' : 'end';
      return s('text', { class: 'kolo__etykieta', x: x.toFixed(1), y: (y + 4).toFixed(1), 'text-anchor': kotwica }, o.krotko,
        pusty ? null : s('tspan', { class: 'kolo__liczba', dx: 4, text: String(wyniki[o.id] ?? '–').replace('.', ',') }));
    }));
}

/** Zapis koła (jedno na dzień: dzisiejsze nadpisuje). @param {Record<string, any>} answers */
async function zapisz(answers) {
  const dzis = ymd();
  const istniejace = (await db.wszystkie('reviews')).find((r) => r.kind === 'wheel' && r.period_start === dzis);
  const miesiac = dzis.slice(0, 7);
  const pierwszeWMiesiacu = !(await db.wszystkie('reviews')).some((r) => r.kind === 'wheel' && String(r.period_start).startsWith(miesiac));
  const zapisane = await db.zapisz('reviews', { ...(istniejace ?? {}), kind: 'wheel', period_start: dzis, answers });
  pokazane = zapisane.id;
  zamknijOkno();
  if (!bezRuchu()) konfetti(30);
  if (pierwszeWMiesiacu) dymekXP(/** @type {DOMRect} */ ($('#kolo-wynik').getBoundingClientRect()), XP.kolo);
  toast(pierwszeWMiesiacu ? `Koło zapisane: +${XP.kolo} XP` : 'Koło zapisane');
  if (location.hash.split('?')[0] !== '#kolo') location.hash = '#kolo';
}

/**
 * Quiz krok po kroku: jeden obszar na ekran (5 stwierdzeń, ważność, własne przemyślenia), na końcu podsumowanie,
 * w którym można poprawić wynik każdego obszaru, jeśli wydaje się za wysoki albo za niski (0.19.2).
 */
function quiz() {
  /** @type {Record<string, (number|null)[]>} */ const odp = Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, PYTANIA[/** @type {keyof typeof PYTANIA} */ (o.id)].map(() => null)]));
  /** @type {Record<string, string>} */ const notatki = {};
  /** @type {Record<string, number>} */ let koncowe = {};
  /** @type {Record<string, number>} */ let zTestu = {};
  /** @type {Record<string, number|null>} */ const waz = Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, null]));
  let krok = 0;
  const tresc = h('div', { class: 'quiz' });
  const blad = h('p', { class: 'blad', role: 'alert', hidden: true });
  const wstecz = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-drugorzedny', text: 'Wstecz' }));
  const dalej = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'btn btn-glowny', text: 'Dalej' }));

  const skala = (/** @type {string} */ nazwa, /** @type {string[]} */ etykiety, /** @type {number|null} */ wartosc, /** @type {(v: number) => void} */ ustaw, /** @type {string} */ legenda) =>
    h('fieldset', { class: 'quiz__pytanie' }, h('legend', { text: legenda }),
      h('div', { class: 'quiz__skala' }, etykiety.map((e, i) => h('label', { class: 'quiz__opcja' },
        h('input', { type: 'radio', name: nazwa, value: String(i + 1), checked: wartosc === i + 1, on: { change: () => { ustaw(i + 1); blad.hidden = true; } } }),
        h('span', { class: 'quiz__kolko', 'aria-hidden': 'true', text: String(i + 1) }), h('span', { class: 'quiz__etykieta', text: e })))));

  const rysuj = (/** @type {number} */ kierunek = 1) => {
    const o = OBSZARY_KOLA[krok];
    const kropki = h('div', { class: 'quiz__postep', 'aria-hidden': 'true' }, OBSZARY_KOLA.map((x, i) => {
      const k = h('span', { class: `quiz__kropka${i < krok ? ' quiz__kropka--zrobiona' : i === krok ? ' quiz__kropka--teraz' : ''}` });
      if (i <= krok) k.style.background = x.kolor;
      return k;
    }));
    const klasaWejscia = `quiz__strona${bezRuchu() ? '' : kierunek > 0 ? ' quiz__strona--z-prawej' : ' quiz__strona--z-lewej'}`;
    if (krok === OBSZARY_KOLA.length) {
      tresc.replaceChildren(kropki, podsumowanie(klasaWejscia));
      wstecz.disabled = false;
      dalej.textContent = 'Zapisz moje koło';
      tresc.closest('dialog')?.scrollTo?.(0, 0);
      tresc.closest('.dialog__tresc')?.scrollIntoView?.({ block: 'start' });
      return;
    }
    const naglowek = h('div', { class: 'quiz__obszar' }, h('p', { class: 'drobny', text: `Obszar ${krok + 1} z ${OBSZARY_KOLA.length}` }), h('h3', { text: o.nazwa }));
    naglowek.style.setProperty('--kolor', o.kolor);
    const notatka = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: `q-notatka-${o.id}`, rows: 2, maxlength: 600, placeholder: 'Co tu działa, co uwiera, czego chcesz więcej? (opcjonalnie)' }));
    notatka.value = notatki[o.id] ?? '';
    notatka.addEventListener('input', () => { notatki[o.id] = notatka.value; });
    const strona = h('div', { class: klasaWejscia },
      naglowek,
      ...PYTANIA[/** @type {keyof typeof PYTANIA} */ (o.id)].map(([tekst], i) => skala(`q-${o.id}-${i}`, SKALA, odp[o.id][i], (v) => { odp[o.id][i] = v; }, /** @type {string} */ (tekst))),
      skala(`w-${o.id}`, WAZNOSC, waz[o.id], (v) => { waz[o.id] = v; }, 'Jak ważny jest dla Ciebie teraz ten obszar?'),
      h('div', { class: 'pole quiz__notatka' }, h('label', { for: `q-notatka-${o.id}`, text: 'Twoje przemyślenia o tym obszarze' }), notatka));
    tresc.replaceChildren(kropki, strona);
    wstecz.disabled = krok === 0;
    dalej.textContent = krok === OBSZARY_KOLA.length - 1 ? 'Podsumowanie' : 'Dalej';
    tresc.closest('dialog')?.scrollTo?.(0, 0);
    tresc.closest('.dialog__tresc')?.scrollIntoView?.({ block: 'start' });
  };

  /** Ekran podsumowania: koło na żywo i suwak przy każdym obszarze (wynik testu → Twoja ocena). @param {string} klasa */
  const podsumowanie = (klasa) => {
    const podglad = h('div', { class: 'kolo-podglad' });
    const odswiez = () => podglad.replaceChildren(rysujKolo(koncowe, null, { animuj: false }));
    const wiersze = OBSZARY_KOLA.map((o) => suwakKorekty(o, zTestu[o.id], koncowe[o.id], (v) => { koncowe[o.id] = v; odswiez(); }));
    odswiez();
    return h('div', { class: klasa },
      h('div', { class: 'quiz__obszar' }, h('p', { class: 'drobny', text: 'Ostatni krok' }), h('h3', { text: 'Twoje wyniki' })),
      h('p', { class: 'drobny', text: 'Tak wyszło z odpowiedzi. Jeśli któryś wynik wydaje Ci się za wysoki albo za niski, przesuń suwak: liczy się Twoje poczucie. Wynik testu też zostanie zapisany.' }),
      h('div', { class: 'kolo-szybko' }, podglad, h('div', {}, ...wiersze)));
  };

  wstecz.addEventListener('click', () => { if (krok > 0) { krok--; rysuj(-1); } });
  dalej.addEventListener('click', async () => {
    if (krok < OBSZARY_KOLA.length) {
      const o = OBSZARY_KOLA[krok];
      if (odp[o.id].some((x) => x == null)) { blad.textContent = 'Zaznacz odpowiedź przy każdym stwierdzeniu (ważność i przemyślenia są opcjonalne).'; blad.hidden = false; return; }
      krok++;
      if (krok === OBSZARY_KOLA.length) {
        const nowe = Object.fromEntries(OBSZARY_KOLA.map((x) => [x.id, /** @type {number} */ (wynikObszaru(odp[x.id], PYTANIA[/** @type {keyof typeof PYTANIA} */ (x.id)].map(([, r]) => /** @type {boolean} */ (r))))]));
        // Poprawki zostają, jeśli wynik testu się nie zmienił (powrót z podsumowania).
        koncowe = Object.fromEntries(OBSZARY_KOLA.map((x) => [x.id, zTestu[x.id] === nowe[x.id] && koncowe[x.id] != null ? koncowe[x.id] : nowe[x.id]]));
        zTestu = nowe;
      }
      rysuj(1);
      return;
    }
    dalej.disabled = true;
    const waznosc = Object.fromEntries(Object.entries(waz).filter(([, v]) => v != null));
    const notatkiPelne = Object.fromEntries(Object.entries(notatki).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    await zapisz({ tryb: 'quiz', wyniki: { ...koncowe }, wynikiTestu: zTestu, waznosc, odpowiedzi: odp, notatki: notatkiPelne });
  });

  okno('Koło życia: quiz', [
    h('p', { class: 'drobny', text: 'Odpowiadaj o tym, jak jest teraz (ostatnie tygodnie), nie jak powinno być. Nie ma dobrych ani złych odpowiedzi.' }),
    tresc, blad, h('div', { class: 'quiz__nawigacja' }, wstecz, dalej),
  ], null, { klasa: 'dialog--szeroki dialog--quiz' });
  rysuj(1);
}

/**
 * Wiersz z suwakiem 1–10 (co 0,5) do poprawienia wyniku obszaru; pokazuje wynik testu, jeśli jest.
 * @param {typeof OBSZARY_KOLA[number]} o @param {number|undefined} zTestu @param {number} wartosc @param {(v: number) => void} ustaw
 */
function suwakKorekty(o, zTestu, wartosc, ustaw) {
  const fmt = (/** @type {number} */ x) => x.toFixed(1).replace('.', ',');
  const wyj = h('output', { text: fmt(wartosc) });
  const znak = h('span', { class: 'kolo-korekta__znak' });
  const suwak = /** @type {HTMLInputElement} */ (h('input', { id: `kolo-k-${o.id}`, type: 'range', min: 1, max: 10, step: 0.5, value: String(wartosc) }));
  suwak.style.accentColor = o.kolor;
  const pokaz = () => {
    const v = Number(suwak.value);
    wyj.textContent = fmt(v);
    znak.textContent = zTestu != null && Math.abs(v - zTestu) >= 0.25 ? `test: ${fmt(zTestu)}` : '';
  };
  suwak.addEventListener('input', () => { ustaw(Number(suwak.value)); pokaz(); });
  pokaz();
  return h('div', { class: 'pole kolo-suwak' }, h('label', { for: `kolo-k-${o.id}` }, o.nazwa, ' ', znak, ' ', wyj), suwak);
}

/** Poprawa ocen i przemyśleń zapisanego koła (wynik testu zostaje bez zmian). @param {any} kolo */
function edytujKolo(kolo) {
  const a = kolo.answers;
  /** @type {Record<string, number>} */ const wyniki = { ...a.wyniki };
  /** @type {Record<string, string>} */ const notatki = { ...(a.notatki ?? {}) };
  const podglad = h('div', { class: 'kolo-podglad' });
  const odswiez = () => podglad.replaceChildren(rysujKolo(wyniki, null, { animuj: false }));
  const wiersze = OBSZARY_KOLA.map((o) => {
    const notatka = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: `kolo-n-${o.id}`, rows: 2, maxlength: 600, placeholder: 'Twoje przemyślenia (opcjonalnie)', 'aria-label': `Przemyślenia: ${o.nazwa}` }));
    notatka.value = notatki[o.id] ?? '';
    notatka.addEventListener('input', () => { notatki[o.id] = notatka.value; });
    return h('div', { class: 'kolo-edycja__obszar' }, suwakKorekty(o, a.wynikiTestu?.[o.id], wyniki[o.id], (v) => { wyniki[o.id] = v; odswiez(); }), notatka);
  });
  okno(`Koło z ${dataPl(kolo.period_start)}`, [
    h('div', { class: 'kolo-szybko' }, podglad, h('div', {}, ...wiersze)),
  ], async () => {
    const czyste = Object.fromEntries(Object.entries(notatki).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    await db.zapisz('reviews', { ...kolo, answers: { ...a, wyniki, notatki: czyste } });
    zamknijOkno();
    toast('Koło zaktualizowane');
  }, { klasa: 'dialog--szeroki', przycisk: 'Zapisz zmiany' });
  odswiez();
}

/** Szybka ocena: 8 suwaków 1–10. */
async function szybkaOcena() {
  const kola = (await db.wszystkie('reviews')).filter((r) => r.kind === 'wheel' && r.answers?.wyniki).sort((a, b) => String(b.period_start).localeCompare(String(a.period_start)));
  const ostatnie = kola[0]?.answers?.wyniki ?? {};
  /** @type {Record<string, number>} */ const wyniki = Object.fromEntries(OBSZARY_KOLA.map((o) => [o.id, Math.round(ostatnie[o.id] ?? 5)]));
  const podglad = h('div', { class: 'kolo-podglad' });
  const odswiez = () => podglad.replaceChildren(rysujKolo(wyniki, null, { animuj: false }));
  const suwaki = OBSZARY_KOLA.map((o) => {
    const wyj = h('output', { text: String(wyniki[o.id]) });
    const suwak = /** @type {HTMLInputElement} */ (h('input', { id: `kolo-s-${o.id}`, type: 'range', min: 1, max: 10, step: 1, value: String(wyniki[o.id]) }));
    suwak.style.accentColor = o.kolor;
    suwak.addEventListener('input', () => { wyniki[o.id] = Number(suwak.value); wyj.textContent = suwak.value; odswiez(); });
    return h('div', { class: 'pole kolo-suwak' }, h('label', { for: `kolo-s-${o.id}` }, o.nazwa, ' ', wyj), suwak);
  });
  okno('Koło życia: szybka ocena', [
    h('p', { class: 'drobny', text: '1 = bardzo źle, 10 = nie mogłoby być lepiej. Quiz daje dokładniejszy wynik.' }),
    h('div', { class: 'kolo-szybko' }, podglad, h('div', {}, ...suwaki)),
  ], async () => { await zapisz({ tryb: 'szybko', wyniki: { ...wyniki } }); }, { klasa: 'dialog--szeroki', przycisk: 'Zapisz koło' });
  odswiez();
}
