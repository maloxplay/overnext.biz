import assert from 'node:assert/strict';
import test from 'node:test';
import { beaufort, gradiDaSigla, indiceCaloreC, riduzioneAlMare, temperaturaInQuota, windChillC } from '../src/assets/js/sigillo/meteo-formule.js';

const vicino = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, a + ' non è vicino a ' + b + ' (tolleranza ' + tol + ')');

test('direzione del vento: sigle italiane in gradi', () => {
  assert.equal(gradiDaSigla('N'), 0);
  assert.equal(gradiDaSigla('E'), 90);
  assert.equal(gradiDaSigla('SSO'), 202.5);
  assert.equal(gradiDaSigla('NO'), 315);
  assert.equal(gradiDaSigla('NNO'), 337.5);
  assert.equal(gradiDaSigla('---'), null);
  assert.equal(gradiDaSigla(null), null);
});

test('Beaufort: limiti in km/h', () => {
  assert.deepEqual(beaufort(0), { forza: 0, nome: 'calma' });
  assert.equal(beaufort(0.9).forza, 0);
  assert.equal(beaufort(1).forza, 1);
  assert.equal(beaufort(19.9).forza, 3);
  assert.equal(beaufort(20).forza, 4);
  assert.equal(beaufort(61.9).forza, 7);
  assert.equal(beaufort(117.9).forza, 11);
  assert.equal(beaufort(118).forza, 12);
  assert.equal(beaufort(null), null);
});

test('riduzione al mare: coincide con i due campioni reali della consolle Davis di Sigillo', () => {
  vicino(riduzioneAlMare(964.1, -1.1, 490), 1024.9, 0.05); // 12 dicembre 2026, 23:37
  vicino(riduzioneAlMare(962.2, 8.2, 490), 1020.9, 0.05); // 13 dicembre 2026, 16:32
});

test('wind chill: valore NWS e campo di validità', () => {
  vicino(windChillC(-5, 20), (35.74 + 0.6215 * 23 - 35.75 * Math.pow(20 / 1.609344, 0.16) + 0.4275 * 23 * Math.pow(20 / 1.609344, 0.16) - 32) * 5 / 9, 0.1);
  assert.equal(windChillC(12, 30), null);
  assert.equal(windChillC(5, 4.8), null);
  assert.equal(windChillC(5, 0), null);
});

test('indice di calore: righe della tabella NWS', () => {
  vicino(indiceCaloreC((90 - 32) * 5 / 9, 60), (100 - 32) * 5 / 9, 0.6); // 90 °F e 60%: 100 °F
  vicino(indiceCaloreC((80 - 32) * 5 / 9, 40), (80 - 32) * 5 / 9, 0.6); // 80 °F e 40%: 80 °F
  vicino(indiceCaloreC((100 - 32) * 5 / 9, 50), (118 - 32) * 5 / 9, 1); // 100 °F e 50%: 118 °F
});

test('temperatura in quota: 6,5 K/km', () => {
  vicino(temperaturaInQuota(10, 490, 1566), 10 - 6.994, 0.001);
});
