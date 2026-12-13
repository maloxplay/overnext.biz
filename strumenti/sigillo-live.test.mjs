import assert from 'node:assert/strict';
import test from 'node:test';
import { etaMinuti, etaTesto, normalizza, stato, valoriFreschi } from '../src/assets/js/sigillo/live.js';

const ORA = new Date('2026-12-13T10:20:00Z'); // 11:20 a Roma
const dati = (esterniT, pressT, esterniOk = true) => ({
  schema: 2,
  sensori_esterni: esterniOk,
  esterni: esterniT ? { t: esterniT, temperatura_c: 5.8, umidita_pct: 59 } : null,
  pressione: pressT ? { t: pressT, pressione_stazione_hpa: 965.3, pressione_slm_hpa: 1024.7 } : null,
});

test('dato di 6 minuti: in diretta', () => {
  const s = stato(dati('2026-12-13T11:14:00+01:00', '2026-12-13T11:14:00+01:00'), ORA);
  assert.equal(s.inDiretta, true);
  assert.equal(s.esterni.eta, 6);
  assert.equal(s.esterni.ora, '11:14');
});

test('esterni vecchi di 11 ore, pressione fresca: niente diretta, pressione viva', () => {
  const s = stato(dati('2026-12-12T23:37:00+01:00', '2026-12-13T11:10:00+01:00', false), ORA);
  assert.equal(s.inDiretta, false);
  assert.equal(s.motivo, 'esterni-vecchi');
  assert.equal(s.esterni.fresco, false);
  assert.equal(s.esterni.testo, '11 ore e 43 min fa');
  assert.equal(s.pressione.fresco, true);
  const v = valoriFreschi(dati('2026-12-12T23:37:00+01:00', '2026-12-13T11:10:00+01:00', false), ORA);
  assert.equal(v.temperatura_c, undefined);
  assert.equal(v.pressione_stazione_hpa, 965.3);
});

test('soglia di 60 minuti', () => {
  assert.equal(stato(dati('2026-12-13T10:20:00+01:00', null), ORA).esterni.fresco, true); // 60 minuti esatti: ancora entro la soglia
  assert.equal(stato(dati('2026-12-13T10:19:00+01:00', null), ORA).esterni.fresco, false); // 61 minuti: scaduto
});

test('schema 1 portato a schema 2', () => {
  const d = normalizza({ schema: 1, lettura: { t: '2026-12-12T23:37:00+01:00', temperatura_c: -1.1, pressione_stazione_hpa: 964.1 } });
  assert.equal(d.schema, 2);
  assert.equal(d.esterni.temperatura_c, -1.1);
  assert.equal(d.pressione.pressione_stazione_hpa, 964.1);
  assert.equal(stato(d, ORA).inDiretta, false);
});

test('testi dell\'età', () => {
  assert.equal(etaTesto(5), '5 min fa');
  assert.equal(etaTesto(60), '1 ora fa');
  assert.equal(etaTesto(125), '2 ore e 5 min fa');
  assert.equal(etaTesto(26 * 60), '1 giorno e 2 ore fa');
  assert.equal(etaMinuti(null), null);
});

test('nessun dato', () => {
  assert.equal(stato(null, ORA).inDiretta, false);
});
