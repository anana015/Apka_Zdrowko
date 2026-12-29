import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wartosci } from '../js/odznaki.js';
import { najdluzszaSeria } from '../js/postepy.js';

const n = { id: 'n1', name: 'Spacer', frequency: { type: 'daily' }, target: 1, start_date: '2026-01-01' };
const log = (d, extra = {}) => ({ id: `n1-${d}`, habit_id: 'n1', log_date: d, value: 1, ...extra });

test('najdłuższa seria: odpuszczony dzień nie przerywa, opuszczony przerywa', () => {
  const logi = [log('2026-01-01'), log('2026-01-02'), log('2026-01-03', { value: 0, skipped: true }), log('2026-01-04'), log('2026-01-06')];
  assert.equal(najdluzszaSeria(n, logi, '2000-01-01', '2026-12-31'), 3);
  assert.equal(najdluzszaSeria({ ...n, frequency: { type: 'weekly', times: 3 } }, logi, '2000-01-01', '2026-12-31'), 0);
});

test('wartości odznak z danych', () => {
  const p = {
    nawyki: [n], logi: [log('2026-01-01'), log('2026-01-02'), log('2026-01-03', { value: 0, skipped: true })],
    wpisy: [{ entry_date: '2026-01-01', mood: 4 }, { entry_date: '2026-01-02' }],
    cele: [{ id: 'c', year: 2026, progress_mode: 'books', metric_target: 2, status: 'active' }, { id: 'd', status: 'done', top: true }],
    kamienie: [{ done_at: '2026-02-01T10:00:00Z' }, {}], zadania: [{ done_at: '2026-02-01T10:00:00Z' }],
    ksiazki: [{ status: 'done', finished_on: '2026-03-01' }, { status: 'done', finished_on: '2026-04-01' }, { status: 'reading' }],
    przeglady: [{ kind: 'wheel', period_start: '2026-01-05' }, { kind: 'wheel', period_start: '2026-02-05' }, { kind: 'wheel', period_start: '2026-07-05' }],
    projekty: [], epizody: [], cytaty: [],
  };
  const w = wartosci(/** @type {any} */ (p), [{}, {}]);
  assert.equal(w.seria, 2);
  assert.equal(w.utrzymanie, 2);
  assert.equal(w.nawyki, 2);
  assert.equal(w.ksiazki, 2);
  assert.equal(w.cel_czytania, 1);
  assert.equal(w.wpisy, 1);
  assert.equal(w.kamienie, 1);
  assert.equal(w.cele, 1);
  assert.equal(w.zadania, 1);
  assert.equal(w.kolo, 2);
  assert.equal(w.tablica, 2);
  assert.ok(w.xp > 0);
});
