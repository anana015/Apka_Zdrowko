// @ts-check
/**
 * Dziennik wdzięczności (0.25.0): codziennie do 3 rzeczy. Gdy brak weny — pytanie pomocnicze (inne każdego dnia,
 * można losować dalej). Zapis sam, po chwili od wpisania. Wcześniejsze dni w rozwijanej liście.
 */
import * as db from './db.js';
import { h } from './utils.js';
import { idWpisu } from './postepy.js';
import { wg } from './plec.js';

export const PYTANIA = Object.freeze([
  'Kto dziś wywołał Twój uśmiech, choć na chwilę?', 'Jaka mała rzecz poszła dziś lepiej niż zwykle?', 'Co smacznego było dziś na talerzu?',
  'Za jaką część swojego ciała czujesz dziś wdzięczność?', 'Jaki dźwięk, zapach albo widok dziś Cię ucieszył?', 'Komu warto dziś podziękować i za co?',
  'Co w Twoim domu sprawia, że czujesz się dobrze?', 'Czego nowego dowiadujesz się w tym tygodniu?', 'Jaka rozmowa była dziś miła?',
  'Co udało Ci się dziś zrobić, choćby drobnego?', 'Co z ostatnich dni napawa Cię dumą?', 'Jaka rzecz, którą masz, ułatwia Ci życie?',
  'Kto w Twoim życiu zawsze może na Ciebie liczyć, a Ty na niego?', 'Jaki moment dnia był najspokojniejszy?', 'Co Cię dziś rozśmieszyło?',
  'Jaka książka, film albo piosenka ostatnio Ci pomogła?', 'Za jaką pogodę albo porę roku czujesz wdzięczność?', 'Jakie wspomnienie dziś wróciło i było miłe?',
  'Jaką trudność już masz za sobą?', 'Co w Twojej pracy albo nauce dziś się udało?', 'Kto ostatnio Ci pomógł?',
  'Co miłego możesz dziś zrobić dla siebie?', 'Czego dziś nie trzeba było się obawiać?', 'Za jakie miejsce w okolicy czujesz wdzięczność?',
  // 0.26.0: pytania bez formy żeńskiej i męskiej, żeby pasowały do każdej osoby.
  'Kto dziś okazał Ci życzliwość, nawet drobną?',
  'Za którą osobę z rodziny czujesz dziś wdzięczność?',
  'Kto z przyjaciół przychodzi Ci dziś na myśl i dlaczego?',
  'Kto nauczył Cię czegoś ważnego?',
  'Kto sprawia, że czujesz się przy nim sobą?',
  'Za jaką osobę z dzieciństwa czujesz wdzięczność?',
  'Kto Cię ostatnio wysłuchał?',
  'Jaki nieznajomy zrobił dziś coś miłego?',
  'Kto dziś rozjaśnił Ci dzień?',
  'Z kim chcesz spędzić więcej czasu, bo dobrze Ci z tą osobą?',
  'Komu możesz dziś napisać miłą wiadomość?',
  'Za jakiego nauczyciela albo mentora czujesz wdzięczność?',
  'Kto wierzy w Ciebie, nawet gdy Ty masz wątpliwości?',
  'Jaki gest bliskiej osoby szczególnie doceniasz?',
  'Co Twoje ciało dziś dla Ciebie zrobiło?',
  'Za jaki zmysł czujesz dziś wdzięczność?',
  'Jaki ruch albo spacer sprawił dziś przyjemność?',
  'Co pomogło Ci dziś odpocząć?',
  'Jaka noc snu była ostatnio dobra i co ją ułatwiło?',
  'Co dziś dodało Ci energii?',
  'Za jakie zdrowie — swoje albo bliskich — czujesz wdzięczność?',
  'Jaki oddech świeżego powietrza był dziś najprzyjemniejszy?',
  'Co dobrego możesz dziś zrobić dla swojego ciała?',
  'Która część dnia dała Ci najwięcej spokoju?',
  'Jaki kąt w domu lubisz najbardziej?',
  'Jaka rzecz codziennego użytku sprawia Ci radość?',
  'Za jaki sprzęt w domu czujesz dziś wdzięczność?',
  'Co w Twojej szafie lubisz nosić najbardziej?',
  'Jaki zapach w domu poprawia Ci nastrój?',
  'Za jaki kubek, koc albo poduszkę czujesz wdzięczność?',
  'Co ostatnio udało się naprawić albo uporządkować?',
  'Jaka roślina albo zwierzę w domu Cię cieszy?',
  'Za jaką wygodę, o której zwykle się nie myśli, czujesz dziś wdzięczność — ciepłą wodę, światło, internet?',
  'Który przedmiot ma dla Ciebie wartość sentymentalną?',
  'Jaki kolor nieba dziś zwrócił Twoją uwagę?',
  'Jakie drzewo, kwiat albo roślina dziś Cię ucieszyły?',
  'Za jaki widok z okna czujesz wdzięczność?',
  'Jaki dźwięk natury lubisz najbardziej?',
  'Jakie zwierzę Cię ostatnio rozczuliło?',
  'Jakie miejsce na świeżym powietrzu najbardziej lubisz?',
  'Za jaki dzisiejszy promień słońca albo deszcz czujesz wdzięczność?',
  'Co ładnego było dziś po drodze?',
  'Za jaki park, las albo wodę w okolicy czujesz wdzięczność?',
  'Jak zmienia się teraz przyroda i co Ci się w tym podoba?',
  'Jakie zadanie dziś poszło gładko?',
  'Kto w pracy albo szkole dziś pomógł?',
  'Co nowego udało się dziś zrozumieć?',
  'Jaki błąd czegoś Cię nauczył?',
  'Za jaką szansę albo możliwość czujesz wdzięczność?',
  'Jaki postęp widać u Ciebie w porównaniu z zeszłym rokiem?',
  'Jaka decyzja z przeszłości okazała się dobra?',
  'Co w Twojej codzienności działa dziś lepiej niż kiedyś?',
  'Za jaki talent albo mocną stronę czujesz wdzięczność?',
  'Jaki projekt albo plan Cię teraz cieszy?',
  'Co ułatwiło Ci dziś pracę?',
  'Jakie narzędzie albo aplikacja ułatwia Ci życie?',
  'Jaki był najsmaczniejszy kęs dzisiejszego dnia?',
  'Jaki napój dziś szczególnie smakował?',
  'Jaka piosenka dziś poprawiła nastrój?',
  'Co dziś przyniosło chwilę ciszy?',
  'Jaki drobiazg sprawił dziś przyjemność?',
  'Za jaki dzisiejszy żart albo śmieszną sytuację czujesz wdzięczność?',
  'Jaka chwila dnia nadawałaby się na zdjęcie?',
  'Co dziś było przytulne?',
  'Jaka przyjemność czeka na Ciebie jutro?',
  'Jaki serial, podcast albo książka umila Ci teraz czas?',
  'Jaki zapach dziś przywołał dobre skojarzenie?',
  'Za jaką chwilę bez pośpiechu czujesz wdzięczność?',
  'Co dziś smakowało jak dzieciństwo?',
  'Jaki mały luksus był dziś dla Ciebie?',
  'Jakie wspomnienie z wakacji wraca z uśmiechem?',
  'Za jaki dzień z ostatniego miesiąca czujesz wdzięczność?',
  'Jakie miejsce z przeszłości wspominasz ciepło?',
  'Jaka tradycja rodzinna jest dla Ciebie ważna?',
  'Jakie zdjęcie w telefonie przywołuje dobre chwile?',
  'Jaka trudna sytuacja skończyła się lepiej, niż się wydawało?',
  'Za jaką lekcję z dzieciństwa czujesz wdzięczność?',
  'Jaki prezent pamiętasz do dziś?',
  'Jaka przygoda albo podróż była dla Ciebie ważna?',
  'Jaki rok w Twoim życiu był szczególnie dobry i dlaczego?',
  'Co dziś pomogło Ci przetrwać gorszy moment?',
  'Za jaką swoją cechę charakteru czujesz dziś wdzięczność?',
  'Jaka myśl dodała Ci dziś otuchy?',
  'Czego dziś nie trzeba było robić?',
  'Jaki problem okazał się mniejszy, niż się wydawał?',
  'Za jaką granicę, którą udało się postawić, czujesz wdzięczność?',
  'Jaki moment dziś był po prostu „wystarczająco dobry”?',
  'Co pomaga Ci wracać do równowagi?',
  'Za jaką odrobinę cierpliwości wobec siebie czujesz dziś wdzięczność?',
  'Jakiej obawy dziś było mniej niż wczoraj?',
  'Co sprawia, że czujesz się bezpiecznie?',
  'Jaki „mały sukces” zwykle umyka, a dziś warto go zauważyć?',
  'Za jaki wolny czas w tym tygodniu czujesz wdzięczność?',
  'Jaka swoboda, którą masz, jest dla Ciebie cenna?',
  'Co w miejscu, w którym mieszkasz, doceniasz?',
  'Za jaką usługę albo pracę innych ludzi czujesz dziś wdzięczność — lekarzy, kierowców, sprzedawców?',
  'Jaka wiadomość dziś ucieszyła?',
  'Za jaki dostęp do wiedzy, książek albo kultury czujesz wdzięczność?',
  'Co dobrego dzieje się teraz na świecie albo w okolicy?',
  'Jaki dzień tygodnia lubisz najbardziej i dlaczego?',
  'Za jaką ciszę albo spokój wokół siebie czujesz wdzięczność?',
  'Jakie święto, okazja albo plan cieszy Cię w najbliższym czasie?',
  'Co lubisz w sobie dzisiaj?',
  'Komu dziś możesz zrobić coś dobrego?',
  'Za jaką swoją dzisiejszą decyzję czujesz wdzięczność?',
  'Co dziś było nowe albo inne niż zwykle?',
  'Jaka rutyna dobrze Ci służy?',
  'Jaki nawyk z ostatnich miesięcy zmienił coś na lepsze?',
  'Za jaki moment odwagi czujesz wdzięczność?',
  'Co dziś przypomniało, dlaczego robisz to, co robisz?',
  'Jaki cel jest dziś trochę bliżej?',
  'Za jaki odpoczynek bez wyrzutów sumienia czujesz wdzięczność?',
  'Za jaką ciekawość świata czujesz wdzięczność?',
  'Jakie miłe słowa ktoś dziś do Ciebie powiedział?',
  'Z jakiej swojej umiejętności się cieszysz?',
  'Jakie wyzwanie czegoś Cię nauczyło?',
  'Co dziś warto powiedzieć sobie sprzed roku?',
]);

/** Id wpisu dnia: to samo na każdym urządzeniu (jeden wpis na dzień). @param {string} data */
export const idWdziecznosci = (data) => idWpisu('a7a7170de000000000000000', data);

/** Pytanie dnia (to samo przez cały dzień, „↻” losuje kolejne). @param {string} data @param {number} [przesuniecie] */
export const pytanieDnia = (data, przesuniecie = 0) => {
  // Kolejne dni przechodzą przez wszystkie pytania (krok względnie pierwszy z ich liczbą), zanim któreś się powtórzy.
  const [r, m, d] = data.split('-').map(Number);
  const dzien = Math.round(Date.UTC(r, m - 1, d) / 864e5);
  const n = PYTANIA.length;
  return PYTANIA[(((dzien * KROK + przesuniecie) % n) + n) % n];
};
const nwd = (/** @type {number} */ a, /** @type {number} */ b) => (b ? nwd(b, a % b) : a);
/** Krok przez listę pytań: względnie pierwszy z ich liczbą, żeby kolejne dni nie dawały sąsiednich pytań. */
const KROK = [37, 41, 43, 47, 53].find((k) => nwd(k, PYTANIA.length) === 1) ?? 1;

let zapisCzas = 0;

/**
 * Sekcja na ekranie Dziś.
 * @param {HTMLElement} kontener @param {string} data
 */
export async function renderWdziecznosc(kontener, data) {
  const wszystkie = (await db.wszystkie('gratitude_entries')).sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const wpis = wszystkie.find((w) => w.entry_date === data);
  let przes = 0;
  const pola = [0, 1, 2].map((i) => {
    const p = /** @type {HTMLInputElement} */ (h('input', { type: 'text', id: `wdz-${i}`, maxlength: 300, autocomplete: 'off', enterkeyhint: i < 2 ? 'next' : 'done', 'aria-label': `Wdzięczność ${i + 1}` }));
    p.value = wpis?.items?.[i] ?? '';
    p.placeholder = [wg('Jestem wdzięczna za…', 'Jestem wdzięczny za…', 'Czuję wdzięczność za…'), 'I jeszcze za…', 'I za…'][i];
    p.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); (i < 2 ? pola[i + 1] : p).focus(); if (i === 2) p.blur(); } });
    return p;
  });
  const stan = h('span', { class: 'wdz__stan drobny', role: 'status' });
  const pytanie = h('p', { class: 'wdz__pytanie' });
  const pokazPytanie = () => { pytanie.textContent = `💡 ${pytanieDnia(data, przes)}`; };
  const zapisz = async () => {
    const items = pola.map((p) => p.value.trim().slice(0, 300));
    const pelne = items.filter(Boolean);
    const stary = await db.pobierz('gratitude_entries', idWdziecznosci(data));
    if (!pelne.length && !stary) return;
    if (stary && JSON.stringify(stary.items ?? []) === JSON.stringify(pelne)) return;
    if (!pelne.length) { await db.usun('gratitude_entries', idWdziecznosci(data)); stan.textContent = 'Usunięto wpis.'; return; }
    await db.zapisz('gratitude_entries', { ...(stary ?? {}), id: idWdziecznosci(data), entry_date: data, items: pelne, prompt: przes || !stary ? pytanieDnia(data, przes) : stary.prompt ?? null });
    stan.textContent = 'Zapisano ✓';
  };
  for (const p of pola) {
    p.addEventListener('input', () => { stan.textContent = ''; clearTimeout(zapisCzas); zapisCzas = window.setTimeout(zapisz, 900); });
    p.addEventListener('blur', () => { clearTimeout(zapisCzas); zapisz(); });
  }
  pokazPytanie();
  const wczesniej = wszystkie.filter((w) => w.entry_date < data).slice(0, 30);
  const fmt = (/** @type {string} */ d) => new Date(`${d}T12:00`).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'long' });
  kontener.replaceChildren(
    pytanie,
    h('div', { class: 'wdz__pytanie-przyciski' }, h('button', { type: 'button', class: 'link', text: '↻ Inne pytanie', on: { click: () => { przes++; pokazPytanie(); } } })),
    h('ol', { class: 'wdz__lista' }, ...pola.map((p) => h('li', {}, p))),
    stan,
    wczesniej.length ? h('details', { class: 'rozwijane wdz__historia' }, h('summary', { text: `Wcześniejsze dni (${wczesniej.length})` }),
      h('ul', { class: 'wdz__dni' }, ...wczesniej.map((w) => h('li', {}, h('strong', { text: fmt(w.entry_date) }), h('ul', {}, ...(w.items ?? []).map((x) => h('li', { text: x }))))))) : null);
}
