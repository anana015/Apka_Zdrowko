import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kluczZHasla, nowaSol, zaszyfrujKopie, odszyfrujKopie, naglowekKopii } from '../js/kopie-szyfr.js';

test('kopia: szyfrowanie, odczyt, złe hasło, zmieniony nagłówek', async () => {
  const sol = nowaSol();
  const klucz = await kluczZHasla('dlugie-haslo-kopii', sol, 1000);
  const obiekt = { format: 'dziennik-zdrowia', dane: { daily_entries: [{ id: 'a', entry_date: '2026-12-29', note: 'zażółć gęślą jaźń' }] } };
  const plik = await zaszyfrujKopie(obiekt, klucz, sol, { iteracje: 1000 });
  assert.equal(naglowekKopii(plik).naglowek.szyfr, 'AES-256-GCM');
  assert.ok(!new TextDecoder().decode(plik).includes('zażółć'), 'treść nie może być jawna');
  assert.deepEqual((await odszyfrujKopie(plik, 'dlugie-haslo-kopii')).obiekt, obiekt);
  assert.deepEqual((await odszyfrujKopie(plik, klucz)).obiekt, obiekt);
  await assert.rejects(odszyfrujKopie(plik, 'zle-haslo-kopii'), /Złe hasło/);
  const zmieniony = plik.slice();
  zmieniony[20] ^= 1; // bajt w nagłówku (uwierzytelnionym)
  await assert.rejects(async () => odszyfrujKopie(zmieniony, klucz));
});
