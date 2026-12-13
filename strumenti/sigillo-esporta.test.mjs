import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AUTORE_PDF, COLONNE, COLONNE_TESTO, CREATORE_PDF, CREDITO, FIRMA, SLUG_CREDITO, costruisciRighe, creaPdf, intestazioniCsv, isoRoma, nomeFile, testoCsv } from '../src/assets/js/sigillo/esporta.js';
import { Pdf } from '../src/assets/js/sigillo/pdf-mini.js';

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

function parseRigaCsv(riga, sep) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < riga.length; i++) {
    const ch = riga[i];
    if (q) {
      if (ch === '"') { if (riga[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}
function decodificaUtf16be(hex) {
  const buf = Buffer.from(hex, 'hex');
  let i = buf[0] === 0xfe && buf[1] === 0xff ? 2 : 0;
  let out = '';
  for (; i + 1 < buf.length; i += 2) out += String.fromCharCode((buf[i] << 8) | buf[i + 1]);
  return out;
}
function estraiPdf(pdf) {
  const s = Buffer.from(pdf).toString('latin1');
  const visibili = [...s.matchAll(/<([0-9a-fA-F]*)> Tj/g)].map((m) => Buffer.from(m[1], 'hex').toString('latin1'));
  const meta = {};
  for (const m of s.matchAll(/\/(Title|Author|Creator|Subject|Producer) <([0-9a-fA-F]+)>/g)) meta[m[1]] = decodificaUtf16be(m[2]);
  const count = Number(s.match(/\/Count (\d+)/)[1]);
  return { visibili, testo: visibili.join(' '), meta, count };
}

test('CSV: il credito sta nel nome del file, il corpo resta importabile', () => {
  const righe = costruisciRighe(archivio, live, ORA);
  for (const [csv, sep] of [[testoCsv(righe), ','], [testoCsv(righe, { sep: ';', virgola: true }), ';']]) {
    assert.equal(csv.includes('Manuele'), false);
    assert.equal(csv.includes('Cesarini'), false);
    assert.equal(csv.includes(CREDITO), false);
    assert.equal(csv.includes(FIRMA), false);
    const linee = csv.trim().split('\r\n');
    assert.equal(linee.length, righe.length + 1);
    assert.deepEqual(parseRigaCsv(linee[0], sep), intestazioniCsv());
    for (const l of linee.slice(1)) {
      assert.equal(parseRigaCsv(l, sep).length, intestazioniCsv().length);
      assert.match(l, /^\d{4}-\d\d-\d\dT/);
    }
  }
  // Una riga in coda non è un commento: diventerebbe l’ultimo record, nella colonna della data.
  const conNota = testoCsv(righe) + CREDITO + '\r\n';
  const ultima = conNota.trim().split('\r\n').at(-1);
  assert.equal(ultima, CREDITO);
  assert.equal(/^\d{4}-\d\d-\d\dT/.test(ultima), false);
  assert.equal(nomeFile('csv', ORA), 'sigillo-meteo-20261213-1640-' + SLUG_CREDITO + '.csv');
  assert.equal(nomeFile('pdf', ORA), 'sigillo-meteo-20261213-1640-' + SLUG_CREDITO + '.pdf');
});

test('PDF: credito accanto alla fonte, firma nel piè, autore e creatore', () => {
  const righe = costruisciRighe(archivio, live, ORA);
  const { visibili, testo, meta, count } = estraiPdf(creaPdf(righe, { generato: ORA, archivioN: archivio.length }));
  assert.ok(visibili.includes(CREDITO));
  assert.equal(visibili.filter((t) => t === FIRMA).length, count);
  assert.equal(visibili.filter((t) => t === 'Fonte dei dati: sigillometeo.it · elaborazione: overnext.biz').length, count);
  assert.ok(testo.includes('fonte dei numeri: sigillometeo.it'));
  assert.ok(testo.includes('non validati e senza valore ufficiale'));
  assert.ok(testo.includes('(Osservatorio Meteorologico di Sigillo, sigillometeo.it)'));
  assert.equal(meta.Author, AUTORE_PDF);
  assert.equal(meta.Creator, CREATORE_PDF);
  assert.match(meta.Author, /Manuele Cesarini/);
  assert.match(meta.Author, /dati di sigillometeo\.it/);
  assert.equal(meta.Producer, 'overnext.biz, scrittore PDF minimo');
  assert.equal(meta.Subject, 'Letture della stazione Davis di Sigillo (PG)');
});

test('la firma entra nel piè di pagina anche con due cifre', () => {
  const pdf = new Pdf();
  const larg = pdf.w - 84;
  const fonte = 'Fonte dei dati: sigillometeo.it · elaborazione: overnext.biz';
  const spazio = larg - pdf.larghezza(fonte, 8) - pdf.larghezza('Pagina 99 di 99', 8);
  assert.ok(pdf.larghezza(FIRMA, 8) + 32 <= spazio);
});

test('pagina: disclaimer e citazione della fonte invariati', () => {
  const html = readFileSync(new URL('../src/sigillo/index.njk', import.meta.url), 'utf8');
  assert.ok(html.includes('Dati letti dalla consolle, non validati e senza valore ufficiale. Per un lavoro pubblicato cita la fonte: Osservatorio Meteorologico di Sigillo (<a href="https://sigillometeo.it/">sigillometeo.it</a>), via overnext.biz.'));
  assert.ok(html.includes('Fonte dei numeri: <a href="https://sigillometeo.it/">Osservatorio Meteorologico di Sigillo</a>'));
  assert.ok(html.includes('A cura di Manuele Cesarini · overnext · <a href="https://www.overnext.biz/">www.overnext.biz</a>'));
  assert.ok(html.includes(SLUG_CREDITO));
});
