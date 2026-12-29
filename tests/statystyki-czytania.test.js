import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statystykiRoku, dniCzytania } from '../js/statystyki-czytania.js';

const K = [
  { title: 'A', author: 'Anna Nowak', status: 'done', finished_on: '2026-01-20', pages_total: 300, genre: 'reportaż', format: 'paper', rating: 4, history: [{ od: '2026-01-01', do: '2026-01-10' }, { od: '2026-01-15', do: '2026-01-20' }] },
  { title: 'B', author: 'Anna Nowak, Jan Kot', status: 'done', finished_on: '2026-03-05', pages_total: 120, genre: 'reportaż', format: 'ebook', rating: 5, started_on: '2026-03-01' },
  { title: 'C', author: 'Ola', status: 'done', finished_on: '2026-03-30', pages_total: 500, format: 'paper' },
  { title: 'D', status: 'done', finished_on: '2025-12-30', pages_total: 900 },
  { title: 'E', status: 'reading', pages_total: 200 },
];

test('statystyki roku: miesiące, ulubione, najdłuższa, najszybsza, tempo', () => {
  const s = statystykiRoku(K, 2026);
  assert.equal(s.ile, 3);
  assert.equal(s.strony, 920);
  assert.deepEqual(s.miesiace[0], { ksiazki: 1, strony: 300 });
  assert.deepEqual(s.miesiace[2], { ksiazki: 2, strony: 620 });
  assert.equal(s.autor.nazwa, 'Anna Nowak');
  assert.equal(s.gatunek.nazwa, 'reportaż');
  assert.equal(s.format.nazwa, 'paper');
  assert.equal(s.najdluzsza.title, 'C');
  assert.equal(s.najszybsza.k.title, 'B');
  assert.equal(s.najszybsza.d, 5);
  assert.equal(s.srednioDni, 11); // A: 10 + 6 = 16 dni (bez przerwy), B: 5 dni → (16 + 5) / 2
  assert.equal(s.stronDziennie, 20); // (300 + 120) / 21
  assert.equal(s.ulubiona.title, 'B');
});

test('dni czytania: z historii, z dat albo brak', () => {
  assert.equal(dniCzytania(K[0]), 16);
  assert.equal(dniCzytania({ started_on: '2026-02-01', finished_on: '2026-02-01' }), 1);
  assert.equal(dniCzytania({ finished_on: '2026-02-01' }), null);
});
