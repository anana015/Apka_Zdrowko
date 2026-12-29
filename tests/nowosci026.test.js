import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poziomyDni, poziomSnu, poziomNawykow } from '../js/piksele.js';
import { kartyTygodniaZ, tydzienNaDzis, zakresTygodnia, poniedzialek } from '../js/twoj-tydzien.js';
import { PYTANIA, pytanieDnia } from '../js/wdziecznosc.js';
import { rodzajSceny, SCENY } from '../js/sceny-nawykow.js';
import { poraRoku } from '../js/pory-roku.js';

const nawyk = { id: 'n1', name: 'Spacer', frequency: { type: 'daily' }, target: 1, start_date: '2026-01-01' };
const log = (d, extra = {}) => ({ id: `n1-${d}`, habit_id: 'n1', log_date: d, value: 1, ...extra });

test('Rok w pikselach: poziomy nastroju, snu i nawyków', () => {
  const dane = {
    wpisy: [{ entry_date: '2026-03-01', mood: 4, energy: 2, sleep_hours: 7.5 }, { entry_date: '2026-03-02', mood: null, sleep_hours: 4 }, { entry_date: '2025-12-31', mood: 5 }],
    nawyki: [nawyk, { ...nawyk, id: 'n2', name: 'Czytanie' }],
    logi: [log('2026-03-01'), { ...log('2026-03-01'), id: 'x', habit_id: 'n2' }, log('2026-03-02'), log('2026-03-03', { value: 0, skipped: true })],
  };
  const n = poziomyDni(dane, 2026, 'nastroj', '2026-03-05');
  assert.deepEqual([...n.keys()], ['2026-03-01']);
  assert.equal(n.get('2026-03-01')?.poziom, 4);
  const s = poziomyDni(dane, 2026, 'sen', '2026-03-05');
  assert.equal(s.get('2026-03-01')?.poziom, 4);
  assert.equal(s.get('2026-03-02')?.poziom, 1);
  const h = poziomyDni(dane, 2026, 'nawyki', '2026-03-03');
  assert.equal(h.get('2026-03-01')?.poziom, 5); // 2 z 2
  assert.equal(h.get('2026-03-02')?.poziom, 3); // 1 z 2 = 50%
  assert.equal(h.get('2026-03-03')?.opis, 'nawyki 0 z 1'); // odpuszczony n1 nie liczy się
  assert.equal(h.has('2026-03-04'), false); // przyszłość
  assert.deepEqual([4.9, 5, 6.5, 7.9, 9].map(poziomSnu), [1, 2, 3, 4, 5]);
  assert.deepEqual([0, 0.2, 0.5, 0.9, 1].map(poziomNawykow), [1, 2, 3, 4, 5]);
});

test('Twój tydzień: tydzień na Dziś i karty', () => {
  assert.equal(tydzienNaDzis('2026-12-27'), '2026-12-21'); // niedziela
  assert.equal(tydzienNaDzis('2026-12-28'), '2026-12-21'); // poniedziałek — poprzedni tydzień
  assert.equal(tydzienNaDzis('2026-12-29'), null);
  assert.equal(poniedzialek('2027-01-03'), '2026-12-28');
  assert.equal(zakresTygodnia('2026-12-21'), '21–27 gru');
  assert.equal(zakresTygodnia('2026-12-28'), '28 gru – 3 sty');
  const p = {
    nawyki: [nawyk], logi: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-25'].map((d) => log(d)),
    wpisy: [{ entry_date: '2026-12-22', mood: 5, sleep_hours: 8 }], cele: [], kamienie: [], projekty: [],
    zadania: [{ id: 'z', title: 'Prezenty', done_at: '2026-12-23T10:00:00Z' }], przeglady: [], ksiazki: [], cytaty: [],
    wdziecznosc: [{ entry_date: '2026-12-24', items: ['Wigilia z rodziną'] }], epizody: [],
  };
  const karty = kartyTygodniaZ(p, '2026-12-21', { dzis: '2026-12-29' });
  const id = karty.map((k) => k.id);
  assert.equal(id[0], 'start');
  assert.equal(id.at(-1), 'koniec');
  const nawyki = karty.find((k) => k.id === 'nawyki');
  assert.equal(nawyki?.duza, '57%'); // 4 z 7
  assert.equal(karty.find((k) => k.id === 'zadania')?.duza, '1');
  assert.equal(karty.find((k) => k.id === 'wdziecznosc')?.tytul, 'Wigilia z rodziną');
  assert.equal(karty.find((k) => k.id === 'zdrowie')?.prywatna, true);
});

test('Wdzięczność: pytania przechodzą przez całą listę bez powtórzeń', () => {
  assert.ok(PYTANIA.length >= 140);
  const widziane = new Set();
  let d = new Date(Date.UTC(2026, 0, 1));
  for (let i = 0; i < PYTANIA.length; i++) {
    widziane.add(pytanieDnia(d.toISOString().slice(0, 10)));
    d = new Date(d.getTime() + 864e5);
  }
  assert.equal(widziane.size, PYTANIA.length);
});

test('Sceny nawyków: rozpoznawanie nowych rodzajów', () => {
  const r = (/** @type {string} */ name, icon = '') => rodzajSceny({ name, icon });
  assert.equal(r('Bieganie'), 'bieganie');
  assert.equal(r('Basen'), 'plywanie');
  assert.equal(r('Spacer z psem'), 'pies');
  assert.equal(r('Spacer'), 'kroki');
  assert.equal(r('Wczesne wstawanie'), 'wstawanie');
  assert.equal(r('Telefon do mamy'), 'kontakt');
  assert.equal(r('Bez telefonu po 21'), 'telefon');
  assert.equal(r('Bez słodyczy'), 'slodycze');
  assert.equal(r('Bez alkoholu'), 'alkohol');
  assert.equal(r('Nie palę', '🚭'), 'papierosy');
  assert.equal(r('Pielęgnacja twarzy'), 'krem');
  assert.equal(r('Nitkowanie zębów'), 'zeby');
  assert.equal(r('Świeże powietrze'), 'powietrze');
  assert.equal(r('Oszczędzanie'), 'oszczedzanie');
  assert.equal(r('Podcast'), 'podcast');
  assert.equal(r('Na drutach'), 'robotki');
  assert.equal(r('Taniec'), 'taniec');
  assert.equal(r('Planowanie dnia'), 'planowanie');
  assert.equal(r('Sen 8 godzin'), 'sen');
  assert.equal(SCENY.size, 31);
});

test('Pora roku (meteorologiczna)', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 11].map((m) => poraRoku(new Date(2026, m, 15))), ['zima', 'wiosna', 'wiosna', 'lato', 'lato', 'jesien', 'jesien', 'zima']);
});

test('Gotowe nawyki: każdy rozpoznaje swoją scenę, wszystkie sceny są w katalogu', async () => {
  const { WSZYSTKIE } = await import('../js/katalog-nawykow.js');
  const rodzaje = WSZYSTKIE.map((sz) => (sz.special === 'water' ? 'woda' : rodzajSceny(sz)));
  assert.ok(!rodzaje.includes('inne'), `bez sceny: ${WSZYSTKIE.filter((_, i) => rodzaje[i] === 'inne').map((s) => s.name)}`);
  assert.equal(new Set(rodzaje).size, WSZYSTKIE.length, 'każda scena raz');
  for (const r of SCENY) assert.ok(rodzaje.includes(r), `brak w katalogu: ${r}`);
  assert.equal(WSZYSTKIE.length, 32);
});
