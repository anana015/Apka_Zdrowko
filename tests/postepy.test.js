import './setup-tz.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { idWpisu, seria, wartosciNawyku, poziom, progPoziomu, obliczXP, postepCelu, zaplanowany } from '../js/postepy.js';

const n = { id: '11111111-2222-4333-8444-555555555555', name: 'X', frequency: { type: 'daily' }, target: 1, start_date: '2026-12-01' };
const logi = (/** @type {string[]} */ daty, v = 1) => daty.map((d) => ({ id: idWpisu(n.id, d), habit_id: n.id, log_date: d, value: v }));

test('idWpisu: stały, poprawny UUID, różny dla różnych dni', () => {
  assert.equal(idWpisu(n.id, '2027-01-05'), idWpisu(n.id, '2027-01-05'));
  assert.match(idWpisu(n.id, '2027-01-05'), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.notEqual(idWpisu(n.id, '2027-01-05'), idWpisu(n.id, '2027-01-06'));
});

test('łagodna seria: jeden opuszczony dzień nie zeruje, dwa z rzędu tak; dzisiejszy brak nie przerywa', () => {
  const w = wartosciNawyku(logi(['2026-12-20', '2026-12-21', '2026-12-23', '2026-12-24']), n.id);
  assert.equal(seria(n, w, '2026-12-24'), 4);
  assert.equal(seria(n, w, '2026-12-25'), 4);
  assert.equal(seria(n, wartosciNawyku(logi(['2026-12-20', '2026-12-23']), n.id), '2026-12-23'), 1);
});

test('wybrane dni tygodnia: niezaplanowane dni nie przerywają serii', () => {
  const pnSr = { ...n, frequency: { type: 'days', days: [1, 3] } };
  assert.equal(zaplanowany(pnSr, '2026-12-28'), true);
  assert.equal(zaplanowany(pnSr, '2026-12-29'), false);
  const w = wartosciNawyku(logi(['2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23']), n.id);
  assert.equal(seria(pnSr, w, '2026-12-27'), 4);
});

test('poziomy: progi i poziom z XP', () => {
  assert.deepEqual([2, 3, 5, 10].map(progPoziomu), [100, 300, 1000, 4500]);
  assert.equal(poziom(0).poziom, 1);
  assert.equal(poziom(99).poziom, 1);
  assert.equal(poziom(100).poziom, 2);
  assert.equal(poziom(1000).poziom, 5);
});

test('XP: nawyki, bonus za 7 dni serii, wpis dnia, kamień, cel; bez punktów za puste wpisy', () => {
  const dni = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];
  const x = obliczXP({
    wpisy: [{ entry_date: '2026-12-07', mood: 4 }, { entry_date: '2026-12-06', tags: [] }],
    nawyki: [n], logi: logi(dni),
    cele: [{ id: 'c', year: 2026, title: 'C', area: 'zdrowie', status: 'done', top: true, done_at: '2026-12-07T10:00:00Z' }],
    kamienie: [{ id: 'k', goal_id: 'c', title: 'K', done_at: '2026-12-05T10:00:00Z' }],
  }, '2026-12-07');
  assert.deepEqual(x.rozbicie, { nawyki: 70, serie: 25, wpisy: 15, wdziecznosc: 0, zadania: 0, ksiazki: 0, kolo: 0, kamienie: 50, cele: 300 });
  assert.equal(x.wDniu, 10 + 25 + 15 + 300);
});

test('postęp celu z kamieni milowych i ręczny', () => {
  const c = { id: 'c', year: 2027, title: 'C', area: 'inne', progress_mode: 'milestones', status: 'active' };
  const k = [{ id: '1', goal_id: 'c', title: 'a', done_at: 'x' }, { id: '2', goal_id: 'c', title: 'b' }];
  assert.equal(postepCelu(c, k, [], [], '2027-01-01'), 0.5);
  assert.equal(postepCelu({ ...c, progress_mode: 'manual', progress_manual: 30 }, [], [], [], '2027-01-01'), 0.3);
  assert.equal(postepCelu({ ...c, status: 'done' }, [], [], [], '2027-01-01'), 1);
});

test('XP za Dziennik wdzięczności i seria aplikacji', async () => {
  const { obliczXP, seriaAplikacji } = await import('../js/postepy.js');
  const pusto = { wpisy: [], nawyki: [], logi: [], cele: [], kamienie: [] };
  const wdz = [{ entry_date: '2026-03-01', items: ['kawa'] }, { entry_date: '2026-03-02', items: [] }];
  const x = obliczXP({ ...pusto, wdziecznosc: wdz }, '2026-03-01');
  assert.equal(x.rozbicie.wdziecznosc, 5);
  assert.equal(x.wDniu, 5);
  const p = { ...pusto, zadania: [{ done_at: '2026-03-03T10:00:00' }], wdziecznosc: [{ entry_date: '2026-03-01', items: ['a'] }, { entry_date: '2026-03-02', items: ['b'] }], wpisy: [{ entry_date: '2026-02-20', mood: 3 }] };
  assert.deepEqual(seriaAplikacji(p, '2026-03-03'), { dni: 3, dzisAktywny: true, najdluzsza: 3 });
  assert.deepEqual(seriaAplikacji(p, '2026-03-04'), { dni: 3, dzisAktywny: false, najdluzsza: 3 });
  assert.equal(seriaAplikacji(p, '2026-03-06').dni, 0);
});
