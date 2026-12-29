import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsujWpis, poniedzialek } from '../js/zadania.js';

const DZIS = '2026-12-28'; // poniedziałek

test('szybki wpis: dzień tygodnia i godzina', () => {
  assert.deepEqual(
    { ...parsujWpis('dentysta wt 16:00', DZIS) },
    { ...parsujWpis('dentysta wt 16:00', DZIS), title: 'Dentysta', due_date: '2026-12-29', due_time: '16:00' });
});

test('szybki wpis: zakres godzin i czas trwania', () => {
  const w = parsujWpis('basen jutro 7-8', DZIS);
  assert.equal(w.due_date, '2026-12-29');
  assert.equal(w.due_time, '07:00');
  assert.equal(w.duration_min, 60);
  assert.equal(parsujWpis('trening sob o 10 1,5h', DZIS).duration_min, 90);
});

test('szybki wpis: data d.m przechodzi na następny rok', () => {
  assert.equal(parsujWpis('urodziny mamy 12.01', DZIS).due_date, '2027-01-12');
  assert.equal(parsujWpis('spacer', DZIS).due_date, null);
});

test('poniedziałek tygodnia', () => {
  assert.equal(poniedzialek('2027-01-03'), '2026-12-28');
});
