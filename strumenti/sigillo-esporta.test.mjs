import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { COLONNE, COLONNE_TESTO, costruisciRighe, creaPdf, intestazioniCsv, isoRoma, testoCsv } from '../src/assets/js/sigillo/esporta.js';

const campi = (riga) => riga.match(/("([^"]|"")*"|[^,]*)(,|$)/g).slice(0, -1).length;
const ORA = new Date('2026-12-13T15:40:00Z'); // 16:40 a Roma
const live = JSON.parse(readFileSync(new URL('../data/sigillo/latest.json', import.meta.url), 'utf8'));
const archivio = JSON.parse(readFileSync(new URL('../data/sigillo/2026/12.json', import.meta.url), 'utf8')).letture;

test('isoRoma: ora locale con scarto, inverno ed estate', () => {
  assert.equal(isoRoma('2026-12-13T15:32:00Z'), '2026-12-13T16:32:00+01:00');
  assert.equal(isoRoma('2026-07-01T12:00:00+02:00'), '2026-07-01T12:00:00+02:00');
  assert.equal(isoRoma('2026-07-01T10:00:00Z'), '2026-07-01T12:00:00+02:00');
  assert.equal(isoRoma(null), '');
});

test('CSV: intestazioni con unità, una riga per lettura, valori mancanti vuoti', () => {
  const righe = costruisciRighe(archivio, live, ORA);
  assert.ok(righe.length >= 1);
  const csv = testoCsv(righe);
  assert.ok(csv.startsWith('\ufeff'));
  const linee = csv.trim().split('\r\n');
  assert.equal(linee.length, righe.length + 1);
  assert.equal(campi(linee[0]), intestazioniCsv().length);
  for (const l of linee.slice(1)) assert.equal(campi(l), intestazioniCsv().length);
  assert.match(linee[0], /Temperatura \[°C\]/);
  assert.match(linee[0], /Pressione ridotta al livello del mare \[hPa\]/);
  assert.match(linee[0], /Europe\/Rome/);
  assert.match(csv, /sigillometeo\.it\/completi\.php/);
  for (const l of linee.slice(1)) assert.match(l, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d,/);
});

test('CSV per Excel: punto e virgola e virgola decimale', () => {
  const righe = costruisciRighe([], { schema: 2, sensori_esterni: true, esterni: { t: '2026-12-13T16:32:00+01:00', temperatura_c: 8.2, umidita_pct: 56 }, pressione: null }, ORA);
  const csv = testoCsv(righe, { sep: ';', virgola: true });
  assert.match(csv, /;8,2;/);
  assert.equal(righe[0].statoPressione, 'assente');
  assert.equal(righe[0].tPressione, '');
});

test('lettura vecchia: marcata non aggiornata, mai nascosta né ritoccata', () => {
  const vecchio = { schema: 2, sensori_esterni: true, esterni: { t: '2026-12-12T23:37:00+01:00', temperatura_c: -1.1 }, pressione: null };
  const [r] = costruisciRighe([], vecchio, ORA);
  assert.match(r.statoEsterni, /non aggiornato/);
  assert.equal(r.valori.temperatura_c, -1.1);
});

test('lettura live uguale a un campione d\'archivio non duplica la riga', () => {
  const l = { schema: 2, sensori_esterni: true, esterni: { t: '2026-12-12T23:37:00+01:00', temperatura_c: -1.1 }, pressione: { t: '2026-12-12T23:37:00+01:00', pressione_slm_hpa: 1024.9 } };
  const righe = costruisciRighe([{ t: '2026-12-12T23:37:00+01:00', temperatura_c: -1.1, pressione_slm_hpa: 1024.9 }], l, ORA);
  assert.equal(righe.length, 1);
});

test('PDF: intestazione, trailer e pagine', () => {
  const righe = costruisciRighe(archivio, live, ORA);
  const pdf = creaPdf(righe, { generato: ORA, archivioN: archivio.length });
  const testo = Buffer.from(pdf).toString('latin1');
  assert.ok(testo.startsWith('%PDF-1.4'));
  assert.ok(testo.trimEnd().endsWith('%%EOF'));
  assert.match(testo, /\/Count [1-9]/);
  assert.ok(COLONNE.length > 10 && COLONNE_TESTO.length === 2);
});
