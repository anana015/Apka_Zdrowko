import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historia, zmienStan, zdarzenia } from '../js/czytanie.js';

test('historia: zaczęta, odłożona, wznowiona, skończona', () => {
  let k = { status: 'want', history: [] };
  k = { ...k, ...zmienStan(k, 'reading', '2026-01-02') };
  k = { ...k, ...zmienStan(k, 'dropped', '2026-02-01') };
  k = { ...k, ...zmienStan(k, 'reading', '2026-03-03') };
  k = { ...k, ...zmienStan(k, 'dropped', '2026-03-10') };
  k = { ...k, ...zmienStan(k, 'reading', '2026-04-01') };
  k = { ...k, ...zmienStan(k, 'done', '2026-04-20') };
  assert.deepEqual(k.history, [{ od: '2026-01-02', do: '2026-02-01' }, { od: '2026-03-03', do: '2026-03-10' }, { od: '2026-04-01', do: '2026-04-20' }]);
  assert.equal(k.started_on, '2026-01-02');
  assert.deepEqual(zdarzenia(k).map((z) => z.rodzaj), ['start', 'stop', 'wznow', 'stop', 'wznow', 'koniec']);
});

test('historia: ponowne „czytam” nie dubluje okresu; starsze książki odtwarzane z dat', () => {
  const k = { status: 'reading', history: [{ od: '2026-01-02' }] };
  assert.equal(zmienStan(k, 'reading', '2026-01-05').history.length, 1);
  assert.deepEqual(historia({ status: 'dropped', started_on: '2026-01-02', updated_at: '2026-02-03T10:00:00Z' }), [{ od: '2026-01-02', do: '2026-02-03' }]);
  assert.deepEqual(historia({ status: 'want' }), []);
  // Odłożenie książki bez historii i bez daty startu: jeden okres zamknięty dziś.
  assert.deepEqual(zmienStan({ status: 'want' }, 'dropped', '2026-05-01').history, [{ od: '2026-05-01', do: '2026-05-01' }]);
});
