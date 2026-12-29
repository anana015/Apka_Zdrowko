import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rozdzielZnak, pozaZakresemWyniku, miesiacPoMiesiacu, czestyLekDorazny, podsumowanieOkresu, skutecznoscLekow } from '../js/obliczenia.js';

test('wynik ze znakiem progu', () => {
  assert.deepEqual(rozdzielZnak('<0,1'), { znak: '<', wartosc: 0.1 });
  assert.deepEqual(rozdzielZnak('>= 200'), { znak: '≥', wartosc: 200 });
  assert.deepEqual(rozdzielZnak('5,2'), { znak: null, wartosc: 5.2 });
  assert.equal(pozaZakresemWyniku({ value: 0.1, comparator: '<', ref_low: 0, ref_high: 5 }), 'w_zakresie');
  assert.equal(pozaZakresemWyniku({ value: 3, comparator: '<', ref_low: 3, ref_high: 5 }), 'ponizej');
});

test('dni z lekiem doraźnym zamiast dawek i zestawienie miesięczne', () => {
  const leki = [{ id: 'L', name: 'Ibuprofen', schedule: { type: 'as_needed' } }];
  const przyjecia = [];
  // 12 dni w każdym z 3 miesięcy, po 2 dawki dziennie
  for (const m of ['09', '10', '11']) for (let d = 1; d <= 12; d++) for (const h of ['08', '18']) przyjecia.push({ id: `${m}${d}${h}`, medication_id: 'L', taken_at: `2026-${m}-${String(d).padStart(2, '0')}T${h}:00:00`, helped: d % 2 ? 'yes' : 'no' });
  const p = podsumowanieOkresu({ wpisy: [], epizody: [], przyjecia, leki, od: '2026-09-01', do_: '2026-09-30' });
  assert.equal(p.lekiDorazne, 24);
  assert.equal(p.dniZLekiemDoraznym, 12);
  const m = miesiacPoMiesiacu({ wpisy: [], epizody: [], przyjecia, leki, od: '2026-09-01', do_: '2026-12-15' });
  assert.deepEqual(m.map((x) => [x.miesiac, x.dniZLekiemDoraznym, x.czesciowy]), [[9, 12, false], [10, 12, false], [11, 12, false], [12, 0, true]]);
  assert.equal(czestyLekDorazny(m), true);
  assert.equal(czestyLekDorazny(m, 15), false);
  const s = skutecznoscLekow(leki, przyjecia);
  assert.equal(s[0].ocen, 72);
  assert.equal(s[0].tak + s[0].nie, 72);
});
