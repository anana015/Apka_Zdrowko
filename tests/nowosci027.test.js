import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zalecanySen, zalecanePicie, bmi, wiek, propozycjeNawykow, CELE } from '../js/osoba.js';
import { nowosciOd, porownaj, NOWOSCI } from '../js/co-nowego.js';
import { normalizuj } from '../js/tryb.js';
import { WSZYSTKIE } from '../js/katalog-nawykow.js';

test('Zalecenia snu (NSF 2015) i picia (EFSA 2010)', () => {
  assert.equal(zalecanySen(12), null);
  assert.deepEqual(zalecanySen(16), { od: 8, do: 10 });
  assert.deepEqual(zalecanySen(36), { od: 7, do: 9 });
  assert.deepEqual(zalecanySen(64), { od: 7, do: 9 });
  assert.deepEqual(zalecanySen(70), { od: 7, do: 8 });
  assert.equal(zalecanePicie('k').litry, 1.6);
  assert.equal(zalecanePicie('m').litry, 2.0);
  assert.equal(zalecanePicie(null).opis, '1,6–2 l napojów dziennie (6–8 szklanek)');
  assert.equal(wiek(1990, '2026-12-29'), 36);
  assert.equal(wiek(null), null);
});

test('BMI bez zaokrągleń w górę i bez danych', () => {
  assert.equal(bmi(81.7, 180), 25.2);
  assert.equal(bmi(60, 165), 22);
  assert.equal(bmi(null, 170), null);
  assert.equal(bmi(70, null), null);
});

test('Propozycje nawyków do celów: z katalogu, bez tych, które już są', () => {
  for (const c of CELE) for (const n of c.nawyki) assert.ok(WSZYSTKIE.some((s) => s.name === n), `brak w katalogu: ${n}`);
  const p = propozycjeNawykow(['sen', 'ruch'], [{ name: 'Spacer' }]).map((s) => s?.name);
  assert.deepEqual(p, ['Sen przed 23:00', 'Bez telefonu w łóżku', 'Trening siłowy', 'Joga']);
});

test('Profil w ustawieniach: walidacja przy wczytaniu', () => {
  const u = normalizuj({ osoba: { plec: 'x', rokUrodzenia: '1990', wzrost: 'abc', cele: ['sen', 3], zapytano: 'teraz' } });
  assert.deepEqual(u.osoba, { plec: null, rokUrodzenia: 1990, wzrost: null, cele: ['sen', '3'], zapytano: 'teraz' });
  assert.equal(normalizuj({}).osoba, null);
  assert.equal(normalizuj({}).zdrowie.waga, true);
});

test('Co nowego: tylko wersje od ostatnio używanej', () => {
  assert.ok(porownaj('0.27.0', '0.26.1') > 0 && porownaj('0.26.0', '0.26.0') === 0 && porownaj('0.9.0', '0.10.0') < 0);
  assert.deepEqual(nowosciOd('0.25.1', '0.27.0').map((n) => n.wersja), ['0.27.0', '0.26.0']);
  assert.deepEqual(nowosciOd('0.27.0', '0.27.0'), []);
  assert.equal(NOWOSCI[0].wersja, '0.27.0');
});
