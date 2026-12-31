import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseCsv, rigaGiorno } from '../src/assets/js/sigillo/archivio-csv.js';
import { AUTORE_PDF, CREATORE_PDF, CREDITO, FIRMA, SLUG_CREDITO, creaPdf, filtraArchivio, isoRoma, nomeFile, testoCsvGiorni } from '../src/assets/js/sigillo/esporta.js';
import { Pdf } from '../src/assets/js/sigillo/pdf-mini.js';

const ORA = new Date('2026-12-13T15:40:00Z');
const csvMese = readFileSync(new URL('../data/sigillo/giornalieri/2026/12.csv', import.meta.url), 'utf8');
const giorni = parseCsv(csvMese).map(rigaGiorno);

test('isoRoma: ora locale con scarto, inverno ed estate', () => {
  assert.equal(isoRoma('2026-12-13T15:32:00Z'), '2026-12-13T16:32:00+01:00');
  assert.equal(isoRoma('2026-07-01T12:00:00+02:00'), '2026-07-01T12:00:00+02:00');
  assert.equal(isoRoma(null), '');
});

test('CSV giornaliero reale: dicembre 2026, giorno 20 assente, valori del report', () => {
  assert.ok(giorni.length >= 28);
  assert.equal(giorni.some((g) => g.data === '2026-12-20'), false);
  const g12 = giorni.find((g) => g.data === '2026-12-12');
  assert.equal(g12.t_media_c, 5.6);
  assert.equal(g12.t_max_c, 9.8);
  assert.equal(g12.t_min_c, -1.3);
  assert.match(g12.fonte, /sigillometeo\.it\/report\.php/);
});

test('filtro: un giorno solo e un intervallo', () => {
  const uno = filtraArchivio({ giorni, da: '2026-12-12', a: '2026-12-12', usaGiorni: true, usaSole: false });
  assert.equal(uno.giorni.length, 1);
  const sett = filtraArchivio({ giorni, da: '2026-12-01', a: '2026-12-07', usaGiorni: true, usaSole: false });
  assert.equal(sett.giorni.length, 7);
});

test('CSV: intestazioni, valori mancanti vuoti, credito fuori dal corpo', () => {
  const csv = testoCsvGiorni(giorni.slice(0, 3));
  assert.ok(csv.startsWith('\ufeff'));
  assert.match(csv, /Temperatura media \[°C\]/);
  assert.equal(csv.includes(CREDITO), false);
  const it = testoCsvGiorni([{ data: '2026-12-12', t_media_c: 5.6, fonte: 'https://sigillometeo.it/report.php' }], { sep: ';', virgola: true });
  assert.match(it, /;5,6;/);
});

test('PDF: credito, fonte, report giornalieri reali', () => {
  const pdf = creaPdf({ giorni: giorni.slice(0, 5), sole: [] }, { generato: ORA, da: '2026-12-01', a: '2026-12-05' });
  const testo = Buffer.from(pdf).toString('latin1');
  assert.ok(testo.startsWith('%PDF-1.4'));
  const visibili = [...testo.matchAll(/<([0-9a-fA-F]*)> Tj/g)].map((m) => Buffer.from(m[1], 'hex').toString('latin1'));
  const tutto = visibili.join(' ');
  assert.ok(visibili.includes(CREDITO));
  assert.ok(tutto.includes('sigillometeo.it'));
  assert.ok(tutto.includes('Report giornalieri'));
  assert.ok(tutto.includes('Che cosa copre questo file'));
  const meta = {};
  for (const m of testo.matchAll(/\/(Title|Author|Creator|Subject|Producer) <([0-9a-fA-F]+)>/g)) {
    const buf = Buffer.from(m[2], 'hex');
    let s = '';
    for (let i = buf[0] === 0xfe ? 2 : 0; i + 1 < buf.length; i += 2) s += String.fromCharCode((buf[i] << 8) | buf[i + 1]);
    meta[m[1]] = s;
  }
  assert.equal(meta.Author, AUTORE_PDF);
  assert.equal(meta.Creator, CREATORE_PDF);
});

test('nome file e pagina: disclaimer invariato', () => {
  assert.equal(nomeFile('csv', ORA), 'sigillo-meteo-20261213-1640-' + SLUG_CREDITO + '.csv');
  const html = readFileSync(new URL('../src/sigillo/index.njk', import.meta.url), 'utf8');
  assert.ok(html.includes('Dati letti dalla consolle, non validati e senza valore ufficiale. Per un lavoro pubblicato cita la fonte: Osservatorio Meteorologico di Sigillo (<a href="https://sigillometeo.it/">sigillometeo.it</a>), via overnext.biz.'));
  assert.ok(html.includes('Fonte dei numeri: <a href="https://sigillometeo.it/">Osservatorio Meteorologico di Sigillo</a>'));
  assert.ok(html.includes(SLUG_CREDITO));
  const pdf = new Pdf();
  const larg = pdf.w - 84;
  const fonte = 'Fonte dei dati: sigillometeo.it · elaborazione: overnext.biz';
  const spazio = larg - pdf.larghezza(fonte, 8) - pdf.larghezza('Pagina 99 di 99', 8);
  assert.ok(pdf.larghezza(FIRMA, 8) + 32 <= spazio);
});
