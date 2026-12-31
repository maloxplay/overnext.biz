// Esportazione CSV e PDF nel browser: report giornalieri e letture di alba/tramonto, con giorno singolo o intervallo.
import { caricaAlbaTramonto, caricaGiornalieri, caricaIndiceArchivio, nelIntervallo } from './archivio-csv.js';
import { fmt, testoSicuro } from './comune.js';
import { LUOGO } from './luogo.js';
import { Pdf } from './pdf-mini.js';

export const FONTE_REPORT = 'https://sigillometeo.it/report.php';
export const FONTE_LIVE = 'https://sigillometeo.it/completi.php';
export const MAX_RIGHE_PDF = 300;
export const CREDITO = 'A cura di Manuele Cesarini · overnext · www.overnext.biz';
export const FIRMA = 'ab ignorantia ad victoriam | overnext';
export const SLUG_CREDITO = 'a-cura-di-manuele-cesarini-overnext';
export const AUTORE_PDF = 'Manuele Cesarini · overnext · www.overnext.biz; dati di sigillometeo.it';
export const CREATORE_PDF = 'Manuele Cesarini · overnext · www.overnext.biz';

export const COLONNE_GIORNO = [
  ['data', 'Data', 'AAAA-MM-GG'],
  ['t_media_c', 'Temperatura media', '°C'],
  ['t_max_c', 'Temperatura massima', '°C'],
  ['ora_max', 'Ora della massima', 'HH:MM'],
  ['t_min_c', 'Temperatura minima', '°C'],
  ['ora_min', 'Ora della minima', 'HH:MM'],
  ['umidita_pct', 'Umidità media', '%'],
  ['radiazione_wm2', 'Radiazione media', 'W/m²'],
  ['pioggia_mm', 'Pioggia', 'mm'],
  ['vento_kmh', 'Vento medio', 'km/h'],
  ['raffica_kmh', 'Raffica massima', 'km/h'],
  ['dir_dominante', 'Direzione dominante', 'sigla'],
  ['et_mm', 'Evapotraspirazione', 'mm'],
];

export const COLONNE_SOLE = [
  ['tipo', 'Evento', 'alba o tramonto'],
  ['t', 'Ora della lettura (Europe/Rome)', 'ISO 8601'],
  ['temperatura_c', 'Temperatura', '°C'],
  ['punto_rugiada_c', 'Punto di rugiada', '°C'],
  ['umidita_pct', 'Umidità relativa', '%'],
  ['pressione_stazione_hpa', 'Pressione alla quota della stazione (490 m)', 'hPa'],
  ['pressione_slm_hpa', 'Pressione ridotta al livello del mare', 'hPa'],
  ['vento_kmh', 'Vento', 'km/h'],
  ['vento_direzione', 'Vento, direzione di provenienza', 'sigla'],
  ['pioggia_giorno_mm', 'Pioggia dalla mezzanotte', 'mm'],
  ['radiazione_wm2', 'Radiazione solare', 'W/m²'],
];

export function isoRoma(t) {
  if (!t) return '';
  const d = new Date(t);
  if (!Number.isFinite(d.getTime())) return String(t);
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'longOffset' }).formatToParts(d).map((x) => [x.type, x.value]));
    const off = (p.timeZoneName || '').replace('GMT', '') || '+00:00';
    return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':' + p.second + (off.length === 3 ? off + ':00' : off);
  } catch { return String(t); }
}

export function dataOraBreve(t) {
  return t ? new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)).replace(',', '') : '';
}

function cella(v, sep) {
  const s = String(v ?? '');
  return s.includes(sep) || s.includes('"') || s.includes('\n') || s.includes('\r') ? '"' + s.replaceAll('"', '""') + '"' : s;
}

function numCsv(v, virgola) {
  if (v == null || v === '') return '';
  return virgola ? String(v).replace('.', ',') : String(v);
}

export function filtraArchivio({ giorni = [], sole = [], da = '', a = '', usaGiorni = true, usaSole = true } = {}) {
  return {
    giorni: usaGiorni ? giorni.filter((g) => nelIntervallo(g.data, da, a)) : [],
    sole: usaSole ? sole.filter((r) => nelIntervallo(r.t, da, a)) : [],
  };
}

export function testoCsvGiorni(righe, { sep = ',', virgola = false } = {}) {
  const stazione = LUOGO.nome + ', ' + LUOGO.comune + ' (' + LUOGO.provincia + '), ' + LUOGO.quota_m + ' m';
  const head = [...COLONNE_GIORNO.map((c) => c[1] + (c[2] ? ' [' + c[2] + ']' : '')), 'Fonte', 'Stazione'];
  const linee = [head.map((h) => cella(h, sep)).join(sep)];
  for (const r of righe) {
    linee.push([
      r.data,
      numCsv(r.t_media_c, virgola), numCsv(r.t_max_c, virgola), r.ora_max || '',
      numCsv(r.t_min_c, virgola), r.ora_min || '',
      numCsv(r.umidita_pct, virgola), numCsv(r.radiazione_wm2, virgola), numCsv(r.pioggia_mm, virgola),
      numCsv(r.vento_kmh, virgola), numCsv(r.raffica_kmh, virgola), r.dir_dominante || '', numCsv(r.et_mm, virgola),
      r.fonte || FONTE_REPORT, stazione,
    ].map((x) => cella(x, sep)).join(sep));
  }
  return '\ufeff' + linee.join('\r\n') + '\r\n';
}

export function testoCsvSole(righe, { sep = ',', virgola = false } = {}) {
  const stazione = LUOGO.nome + ', ' + LUOGO.comune + ' (' + LUOGO.provincia + '), ' + LUOGO.quota_m + ' m';
  const head = [...COLONNE_SOLE.map((c) => c[1] + (c[2] ? ' [' + c[2] + ']' : '')), 'Fonte', 'Stazione'];
  const linee = [head.map((h) => cella(h, sep)).join(sep)];
  for (const r of righe) {
    linee.push([
      r.tipo, isoRoma(r.t),
      numCsv(r.temperatura_c, virgola), numCsv(r.punto_rugiada_c, virgola), numCsv(r.umidita_pct, virgola),
      numCsv(r.pressione_stazione_hpa, virgola), numCsv(r.pressione_slm_hpa, virgola),
      numCsv(r.vento_kmh, virgola), r.vento_direzione || '', numCsv(r.pioggia_giorno_mm, virgola), numCsv(r.radiazione_wm2, virgola),
      r.fonte || FONTE_LIVE, stazione,
    ].map((x) => cella(x, sep)).join(sep));
  }
  return '\ufeff' + linee.join('\r\n') + '\r\n';
}

export function testoCsv(archivio, opzioni = {}) {
  const pezzi = [];
  if (archivio.giorni?.length) pezzi.push(testoCsvGiorni(archivio.giorni, opzioni).replace(/^\ufeff/, ''));
  if (archivio.sole?.length) pezzi.push(testoCsvSole(archivio.sole, opzioni).replace(/^\ufeff/, ''));
  if (!pezzi.length) return '\ufeff';
  if (pezzi.length === 1) return '\ufeff' + pezzi[0];
  return '\ufeff' + pezzi.join('\r\n');
}

const GRIGIO = [0.4, 0.4, 0.45];
const LIME = [0.69, 1, 0];
const MARGINE = 42;

export function creaPdf(archivio, { generato = new Date(), da = '', a = '' } = {}) {
  const pdf = new Pdf({ titolo: 'Stazione meteo di Sigillo: dati scaricati', autore: AUTORE_PDF, creatore: CREATORE_PDF, soggetto: 'Report giornalieri e letture di alba e tramonto della Davis di Sigillo (PG)' });
  const W = pdf.w; const H = pdf.h; const larg = W - 2 * MARGINE;
  let y = 0;
  const intestazione = () => {
    pdf.nuovaPagina();
    pdf.rettangolo(0, H - 30, W, 30, { riempi: LIME });
    pdf.testo(MARGINE, H - 20, 'OVERNEXT', { dim: 11, grassetto: true, colore: [0.03, 0.03, 0.05] });
    pdf.testo(W - MARGINE, H - 20, 'Sigillo Meteo Space · overnext.biz/sigillo/', { dim: 9, allinea: 'dx', colore: [0.03, 0.03, 0.05] });
    y = H - 56;
  };
  const serve = (alt) => { if (y - alt < 52) intestazione(); };
  const paragrafo = (testo, { dim = 9, colore = [0.1, 0.1, 0.12], interlinea = 1.4 } = {}) => {
    for (const riga of pdf.avvolgi(testo, larg, dim)) { serve(dim * interlinea); pdf.testo(MARGINE, y, riga, { dim, colore }); y -= dim * interlinea; }
  };
  const titolo = (t) => { serve(34); y -= 8; pdf.testo(MARGINE, y, t, { dim: 12, grassetto: true }); y -= 5; pdf.linea(MARGINE, y, W - MARGINE, y, { spessore: 1.2, colore: LIME }); y -= 15; };
  const tabella = (colonne, dim, linee) => {
    const alt = dim + 6;
    const testa = () => { serve(alt * 2); pdf.rettangolo(MARGINE, y - 4, larg, alt, { riempi: [0.93, 0.93, 0.95] }); for (const c of colonne) pdf.testo(c.allinea === 'dx' ? c.x + c.w : c.x, y, c.t, { dim, grassetto: true, allinea: c.allinea }); y -= alt; };
    testa();
    for (const l of linee) {
      if (y - alt < 52) { intestazione(); testa(); }
      colonne.forEach((c, i) => pdf.testo(c.allinea === 'dx' ? c.x + c.w : c.x, y, l[i], { dim, allinea: c.allinea }));
      pdf.linea(MARGINE, y - 3, W - MARGINE, y - 3, { spessore: 0.25, colore: [0.85, 0.85, 0.88] });
      y -= alt;
    }
  };
  const f = (v, d = 1) => (v == null || v === '' ? '' : fmt(v, d));

  intestazione();
  pdf.testo(MARGINE, y, 'Stazione meteo di Sigillo (PG): dati scaricati', { dim: 17, grassetto: true }); y -= 20;
  paragrafo(LUOGO.nome + ', Davis Vantage Pro 2 · 43,3456° N, 12,7255° E · ' + LUOGO.quota_m + ' m s.l.m. · fonte dei numeri: sigillometeo.it', { dim: 9, colore: GRIGIO });
  paragrafo(CREDITO, { dim: 10 });
  paragrafo('Generato il ' + dataOraBreve(generato) + ' (Europe/Rome) da overnext.biz/sigillo/. Tutte le ore sono Europe/Rome.', { dim: 9, colore: GRIGIO });

  const giorni = archivio.giorni || [];
  const sole = archivio.sole || [];
  if (giorni.length) {
    titolo('Report giornalieri');
    const ultime = giorni.slice(-MAX_RIGHE_PDF);
    if (giorni.length > ultime.length) paragrafo('Sono mostrati gli ultimi ' + ultime.length + ' giorni su ' + giorni.length + '; il CSV li contiene tutti.');
    tabella([
      { t: 'Data', x: MARGINE, w: 62 }, { t: 'T media', x: MARGINE + 64, w: 40, allinea: 'dx' }, { t: 'T max', x: MARGINE + 108, w: 36, allinea: 'dx' },
      { t: 'T min', x: MARGINE + 148, w: 36, allinea: 'dx' }, { t: 'UR %', x: MARGINE + 188, w: 32, allinea: 'dx' }, { t: 'Pioggia', x: MARGINE + 224, w: 42, allinea: 'dx' },
      { t: 'Vento', x: MARGINE + 270, w: 36, allinea: 'dx' }, { t: 'Raffica', x: MARGINE + 310, w: 42, allinea: 'dx' }, { t: 'Dir.', x: MARGINE + 358, w: 32 },
      { t: 'ET mm', x: MARGINE + 394, w: 36, allinea: 'dx' },
    ], 8, ultime.map((r) => [r.data, f(r.t_media_c), f(r.t_max_c), f(r.t_min_c), f(r.umidita_pct, 0), f(r.pioggia_mm), f(r.vento_kmh), f(r.raffica_kmh), r.dir_dominante || '', f(r.et_mm)]));
  }
  if (sole.length) {
    titolo('Letture di alba e tramonto');
    tabella([
      { t: 'Evento', x: MARGINE, w: 58 }, { t: 'Ora', x: MARGINE + 60, w: 88 }, { t: 'T °C', x: MARGINE + 150, w: 36, allinea: 'dx' },
      { t: 'Td °C', x: MARGINE + 190, w: 36, allinea: 'dx' }, { t: 'UR %', x: MARGINE + 230, w: 32, allinea: 'dx' },
      { t: 'p mare', x: MARGINE + 266, w: 42, allinea: 'dx' }, { t: 'Vento', x: MARGINE + 312, w: 40, allinea: 'dx' }, { t: 'Dir.', x: MARGINE + 358, w: 32 },
    ], 8, sole.map((r) => [r.tipo, dataOraBreve(r.t), f(r.temperatura_c), f(r.punto_rugiada_c), f(r.umidita_pct, 0), f(r.pressione_slm_hpa), f(r.vento_kmh), r.vento_direzione || '']));
  }
  if (!giorni.length && !sole.length) {
    titolo('Archivio');
    paragrafo('Nessuna riga nell’intervallo scelto.');
  }

  titolo('Che cosa copre questo file');
  const pezzi = [];
  if (giorni.length) pezzi.push(giorni.length + (giorni.length === 1 ? ' report giornaliero' : ' report giornalieri') + ' dell’Osservatorio (sigillometeo.it)');
  if (sole.length) pezzi.push(sole.length + (sole.length === 1 ? ' lettura' : ' letture') + ' di alba o tramonto');
  const intervallo = da || a ? ' Intervallo: ' + (da || 'inizio') + ' – ' + (a || 'oggi') + '.' : '';
  paragrafo((pezzi.length ? 'Contiene ' + pezzi.join(' e ') + '.' : 'Nessun dato nell’intervallo scelto.') + intervallo + ' I valori mancanti restano vuoti. Non sono medie ricalcolate da noi: i report giornalieri sono quelli pubblicati dalla stazione.');
  titolo('Note sui dati');
  paragrafo('Valori letti dalla consolle della stazione, non validati e senza valore ufficiale. Per usarli in un lavoro pubblicato cita la fonte (Osservatorio Meteorologico di Sigillo, sigillometeo.it) e overnext.biz come tramite. Le colonne e le unità sono le stesse del CSV.');

  const tot = pdf.npagine;
  const fontePie = 'Fonte dei dati: sigillometeo.it · elaborazione: overnext.biz';
  const gapFirma = 16;
  for (let i = 0; i < tot; i++) {
    const paginaTxt = 'Pagina ' + (i + 1) + ' di ' + tot;
    pdf.linea(MARGINE, 40, W - MARGINE, 40, { spessore: 0.4, colore: [0.8, 0.8, 0.84], pagina: i });
    pdf.testo(MARGINE, 28, fontePie, { dim: 8, colore: GRIGIO, pagina: i });
    pdf.testo(W - MARGINE, 28, paginaTxt, { dim: 8, colore: GRIGIO, allinea: 'dx', pagina: i });
    const wFonte = pdf.larghezza(fontePie, 8);
    const spazio = larg - wFonte - pdf.larghezza(paginaTxt, 8);
    const wFirma = pdf.larghezza(FIRMA, 8);
    if (wFirma + 2 * gapFirma <= spazio) {
      pdf.testo(MARGINE + wFonte + (spazio - wFirma) / 2, 28, FIRMA, { dim: 8, colore: GRIGIO, pagina: i });
    }
  }
  return pdf.costruisci();
}

function scarica(nome, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function nomeFile(estensione, t = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map((x) => [x.type, x.value]));
  return 'sigillo-meteo-' + p.year + p.month + p.day + '-' + p.hour + p.minute + '-' + SLUG_CREDITO + '.' + estensione;
}

let giorni = [];
let sole = [];
let indice = null;
let caricamento = null;

function scelte() {
  const sezione = document.querySelector('#esporta-dati');
  const giornoSingolo = sezione?.querySelector('#esporta-giorno')?.value || '';
  const da = giornoSingolo || sezione?.querySelector('#esporta-da')?.value || '';
  const a = giornoSingolo || sezione?.querySelector('#esporta-a')?.value || '';
  const usaGiorni = sezione?.querySelector('#esporta-giornalieri')?.checked !== false;
  const usaSole = sezione?.querySelector('#esporta-sole')?.checked !== false;
  return filtraArchivio({ giorni, sole, da, a, usaGiorni, usaSole });
}

function aggiornaTesto() {
  const nodo = document.querySelector('#esporta-stato');
  const bottoni = document.querySelectorAll('#esporta-dati [data-esporta]');
  if (!nodo) return;
  if (!indice) { nodo.textContent = 'Carico l’archivio…'; return; }
  const sel = scelte();
  const n = sel.giorni.length + sel.sole.length;
  const pezzi = [];
  if (indice.giornalieri?.n) pezzi.push('report giornalieri dal ' + indice.giornalieri.dal + ' al ' + indice.giornalieri.al + ' (' + indice.giornalieri.n + ' giorni)');
  else pezzi.push('nessun report giornaliero in archivio');
  pezzi.push(sole.length ? sole.length + ' letture di alba o tramonto' : 'nessuna lettura di alba o tramonto ancora');
  nodo.textContent = pezzi.join('; ') + '. Selezione attuale: ' + sel.giorni.length + (sel.giorni.length === 1 ? ' giorno' : ' giorni') + ' e ' + sel.sole.length + (sel.sole.length === 1 ? ' lettura' : ' letture') + ' di alba/tramonto.';
  for (const b of bottoni) b.disabled = n === 0;
}

export function aggiornaEsporta() {
  if (indice) aggiornaTesto();
}

export function avviaEsporta() {
  const sezione = document.querySelector('#esporta-dati');
  if (!sezione) return;
  const tab = sezione.querySelector('#esporta-colonne');
  if (tab) {
    tab.innerHTML = '<thead><tr><th>Colonna</th><th>Unità</th><th>Serie</th></tr></thead><tbody>' +
      COLONNE_GIORNO.map((c) => '<tr><td>' + testoSicuro(c[1]) + '</td><td>' + testoSicuro(c[2]) + '</td><td>report giornaliero</td></tr>').join('') +
      COLONNE_SOLE.map((c) => '<tr><td>' + testoSicuro(c[1]) + '</td><td>' + testoSicuro(c[2]) + '</td><td>alba e tramonto</td></tr>').join('') +
      '</tbody>';
  }
  caricamento = Promise.all([caricaIndiceArchivio(), caricaGiornalieri(), caricaAlbaTramonto()]).then(([idx, g, s]) => {
    indice = idx; giorni = g; sole = s;
    const da = sezione.querySelector('#esporta-da');
    const a = sezione.querySelector('#esporta-a');
    if (da && idx.giornalieri?.dal) da.value = idx.giornalieri.dal;
    if (a && idx.giornalieri?.al) a.value = idx.giornalieri.al;
    aggiornaTesto();
  });
  sezione.addEventListener('change', () => aggiornaTesto());
  sezione.addEventListener('click', async (e) => {
    const tipo = e.target.closest?.('[data-esporta]')?.dataset.esporta;
    if (!tipo) return;
    await caricamento;
    const sel = scelte();
    if (!sel.giorni.length && !sel.sole.length) return;
    const giornoSingolo = sezione.querySelector('#esporta-giorno')?.value || '';
    const da = giornoSingolo || sezione.querySelector('#esporta-da')?.value || '';
    const a = giornoSingolo || sezione.querySelector('#esporta-a')?.value || '';
    const it = tipo === 'csv-it';
    const opt = it ? { sep: ';', virgola: true } : {};
    if (tipo === 'csv' || tipo === 'csv-it') {
      if (sel.giorni.length) scarica(nomeFile('csv').replace('.csv', '-giornalieri.csv'), new Blob([testoCsvGiorni(sel.giorni, opt)], { type: 'text/csv;charset=utf-8' }));
      if (sel.sole.length) scarica(nomeFile('csv').replace('.csv', '-alba-tramonto.csv'), new Blob([testoCsvSole(sel.sole, opt)], { type: 'text/csv;charset=utf-8' }));
    } else if (tipo === 'pdf') scarica(nomeFile('pdf'), new Blob([creaPdf(sel, { da, a })], { type: 'application/pdf' }));
  });
}
