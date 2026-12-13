import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  analizzaElencoEventi, analizzaElencoLanci, costruisciBollettino, controllaBollettino,
  dedupLanci, estraiComunicatiNasa, estraiRss, quandoRoma, vaScritto,
} from './spazio/parse.mjs';

const leggi = (nome) => readFileSync(new URL('./fixture/spazio/' + nome, import.meta.url), 'utf8');

test('RSS ASI: titolo, link, entità, ordine e scarto dei link non https', () => {
  const voci = estraiRss(leggi('asi-mini.xml'), 'https://www.asi.it/');
  assert.equal(voci.length, 2);
  assert.equal(voci[0].titolo, 'BepiColombo, due sonde');
  assert.equal(voci[0].link, 'https://www.asi.it/2026/12/bepicolombo/');
  assert.match(voci[0].sintesi, /trattino/);
  assert.match(voci[0].sintesi, /grassetto/);
  assert.doesNotMatch(voci[0].sintesi, /<b>/);
  assert.equal(voci[0].quando, '10/12/2026 11:11');
  assert.equal(voci[1].titolo, 'Workshop più vecchio');
});

test('comunicati NASA: data UTC e titolo ripulito', () => {
  const voci = estraiComunicatiNasa(JSON.parse(leggi('nasa-mini.json')));
  assert.equal(voci.length, 1);
  assert.equal(voci[0].titolo, 'Kazakhstan’s Accords');
  assert.equal(voci[0].iso, '2026-12-13T16:59:26.000Z');
  assert.equal(voci[0].quando, '13/12/2026 17:59');
  assert.equal(voci[0].sintesi, 'Prima frase del comunicato.');
});

test('ora di Roma: inverno, estate, mese senza giorno finto', () => {
  assert.equal(quandoRoma('2026-12-14T02:10:58Z', 'minute').testo, '14/12/2026 03:10');
  assert.equal(quandoRoma('2026-07-01T22:30:00Z', 'minute').testo, '02/07/2026 00:30');
  const mese = quandoRoma('2027-06-30T00:00:00Z', { abbrev: 'MON', name: 'Month' });
  assert.equal(mese.testo, 'giugno 2027');
  assert.match(mese.nota, /mese/);
  assert.doesNotMatch(mese.testo, /30/);
  assert.match(quandoRoma('2026-12-14T02:10:58Z', 'hour').testo, /ore 03/);
});

test('lancio SpaceX: link ufficiale, Starlink, finestra e ora di Roma', () => {
  const [l] = analizzaElencoLanci(JSON.parse(leggi('ll2-spacex.json')), 'spacex');
  assert.equal(l.missione, 'Starlink Group 6-99');
  assert.equal(l.quando, '14/12/2026 03:10');
  assert.equal(l.link, 'https://www.spacex.com/launches/starlink-6-99');
  assert.equal(l.linkUfficiale, true);
  assert.equal(l.stato, 'Via libera');
  assert.ok(l.gruppi.includes('spacex'));
  assert.ok(l.gruppi.includes('starlink'));
  assert.equal(l.finestra.da, '14/12/2026 01:11');
  assert.equal(l.finestra.db, '14/12/2026 05:11');
});

test('Artemis a precisione mese non mostra un orario', () => {
  const [l] = analizzaElencoLanci(JSON.parse(leggi('ll2-artemis.json')), 'nasa');
  assert.equal(l.quando, 'giugno 2027');
  assert.ok(l.gruppi.includes('nasa'));
  assert.equal(l.link, 'https://www.nasa.gov/mission/artemis-iii/');
  assert.equal(l.stato, 'Orario da definire');
});

test('eventi: tiene ESA/NASA e scarta gli altri', () => {
  const ev = analizzaElencoEventi(JSON.parse(leggi('ll2-eventi.json')));
  assert.equal(ev.length, 1);
  assert.equal(ev[0].nome, 'Solar Orbiter Venus Flyby');
  assert.equal(ev[0].quando, '24 dicembre 2026');
  assert.equal(ev[0].link, 'https://www.esa.int/Science_Exploration/Space_Science/Solar_Orbiter');
});

test('dedup tiene il link ufficiale e unisce i gruppi', () => {
  const sx = analizzaElencoLanci(JSON.parse(leggi('ll2-spacex.json')), 'spacex')[0];
  const copia = { ...sx, id: sx.id, link: 'https://ll.thespacedevs.com/2.2.0/launch/aaa/', linkUfficiale: false, linkFonte: 'Launch Library 2', gruppi: ['nasa'], origine: 'nasa', origini: ['nasa'] };
  const [u] = dedupLanci([copia, sx]);
  assert.equal(u.linkUfficiale, true);
  assert.ok(u.gruppi.includes('nasa'));
  assert.ok(u.gruppi.includes('starlink'));
  assert.ok(u.origini.includes('spacex'));
  assert.ok(u.origini.includes('nasa'));
});

test('se una fonte fallisce restano le voci precedenti', () => {
  const prima = costruisciBollettino(null, '2026-12-13T10:00:00.000Z', {
    nasa: { ok: true, voci: estraiComunicatiNasa(JSON.parse(leggi('nasa-mini.json'))) },
    asi: { ok: true, voci: estraiRss(leggi('asi-mini.xml'), 'https://www.asi.it/') },
    lanci: [{ ok: true, chiave: 'spacex', voci: analizzaElencoLanci(JSON.parse(leggi('ll2-spacex.json')), 'spacex') }],
    eventi: { ok: true, voci: [] },
  });
  const dopo = costruisciBollettino(prima, '2026-12-13T18:00:00.000Z', {
    nasa: { ok: false, errore: 'HTTP 503' },
    asi: { ok: true, voci: [] },
    lanci: [{ ok: false, chiave: 'spacex', errore: 'HTTP 429' }],
    eventi: { ok: false, errore: 'HTTP 429' },
  });
  assert.equal(dopo.fonti.nasa.stato, 'fallback');
  assert.equal(dopo.fonti.nasa.voci[0].titolo, 'Kazakhstan’s Accords');
  assert.equal(dopo.fonti.nasa.scaricato, '2026-12-13T10:00:00.000Z');
  assert.equal(dopo.fonti.asi.stato, 'ok');
  assert.equal(dopo.fonti.asi.voci.length, 0);
  assert.equal(dopo.fonti.lanci.stato, 'fallback');
  assert.equal(dopo.fonti.lanci.voci[0].missione, 'Starlink Group 6-99');
  assert.equal(dopo.fonti.eventi.stato, 'errore');
});

test('un elenco vuoto ma riuscito non è un fallback', () => {
  const b = costruisciBollettino(null, '2026-12-13T18:00:00.000Z', {
    nasa: { ok: true, voci: [] },
    asi: { ok: true, voci: [] },
    lanci: [],
    eventi: { ok: true, voci: [] },
  });
  assert.equal(b.fonti.nasa.stato, 'ok');
  assert.equal(b.fonti.lanci.stato, 'errore');
});

test('non si riscrive se i contenuti sono uguali da meno di 12 ore', () => {
  const b = costruisciBollettino(null, '2026-12-13T10:00:00.000Z', {
    nasa: { ok: true, voci: estraiComunicatiNasa(JSON.parse(leggi('nasa-mini.json'))) },
    asi: { ok: true, voci: [] },
    lanci: [{ ok: true, chiave: 'spacex', voci: [] }],
    eventi: { ok: true, voci: [] },
  });
  const uguale = costruisciBollettino(b, '2026-12-13T12:00:00.000Z', {
    nasa: { ok: true, voci: estraiComunicatiNasa(JSON.parse(leggi('nasa-mini.json'))) },
    asi: { ok: true, voci: [] },
    lanci: [{ ok: true, chiave: 'spacex', voci: [] }],
    eventi: { ok: true, voci: [] },
  });
  assert.equal(vaScritto(b, uguale, Date.parse('2026-12-13T12:00:00.000Z')), false);
  assert.equal(vaScritto(b, uguale, Date.parse('2026-12-14T00:00:00.000Z')), true);
});

test('il GM e il raggio medi della scheda NASA danno la velocità di fuga pubblicata', () => {
  const mu = 0.39860e6;
  const raggio = 6371;
  assert.ok(Math.abs(Math.sqrt(2 * mu / raggio) - 11.186) < 0.0005);
  assert.ok(Math.abs(Math.sqrt(mu / raggio) - 7.91) < 0.005);
  assert.ok(Math.abs(Math.sqrt(mu / (raggio + 400)) - 7.67) < 0.005);
});

test('bollettino pubblicato, se c’è, rispetta lo schema', () => {
  let testo;
  try { testo = readFileSync(new URL('../data/spazio/bollettino.json', import.meta.url), 'utf8'); }
  catch { return; }
  const errori = controllaBollettino(JSON.parse(testo));
  assert.deepEqual(errori, []);
  const b = JSON.parse(testo);
  assert.ok(b.fonti.nasa.voci.some((v) => v.link.includes('nasa.gov')));
  assert.ok(b.fonti.asi.voci.some((v) => v.link.includes('asi.it')));
  assert.ok(b.fonti.lanci.voci.some((v) => v.gruppi.includes('spacex')));
});
