import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { leggiSigilloDati } from './sigillo/dati.mjs';

test('senza file non inventa nulla', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sigillo-dati-'));
  const r = leggiSigilloDati(pathToFileURL(dir + '/'));
  assert.equal(r.locandina, false);
  assert.equal(r.spazio, null);
  assert.equal(r.evidenza.length, 0);
});

test('json illeggibile non ferma la lettura', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sigillo-dati-'));
  writeFileSync(join(dir, 'spazio.json'), '{');
  const r = leggiSigilloDati(pathToFileURL(dir + '/'));
  assert.equal(r.spazio, null);
});

test('evidenzia i telescopi NASA nominati nel file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sigillo-dati-'));
  writeFileSync(join(dir, 'spazio.json'), JSON.stringify({
    telescopi: [{ titolo: 'Scheda', tel: ['James Webb'], sintesi: 'x', link: 'https://example.test' }],
    telescopi_ultimi: [{ telescopio: 'Hubble', titolo: 'Ultimo', data: '01/01/2026', link: 'https://example.test' }],
  }));
  const r = leggiSigilloDati(pathToFileURL(dir + '/'));
  const webb = r.evidenza.find((t) => t.nome === 'Webb');
  const hubble = r.evidenza.find((t) => t.nome === 'Hubble');
  const tess = r.evidenza.find((t) => t.nome === 'TESS');
  assert.equal(webb.schede.length, 1);
  assert.equal(hubble.ultimi.length, 1);
  assert.equal(tess.schede.length, 0);
  assert.equal(r.evidenza.map((t) => t.nome).join(','), 'Webb,Hubble,Chandra,Roman,TESS,SPHEREx');
});
