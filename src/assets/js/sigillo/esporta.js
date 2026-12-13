// Esportazione dei dati della stazione di Sigillo in CSV e PDF, tutto nel browser (nessun server, nessuna libreria esterna).
// Cosa copre davvero: la lettura in corso (latest.json) più le letture dell'archivio pubblicato con il sito (data/sigillo/indice.json e i file mensili).
// Per aggiungere un archivio più ricco basta aggiungere una funzione a SORGENTI_ARCHIVIO che restituisca letture piatte {t, temperatura_c, ...}.
import { CAMPI_NUMERO } from './archivio-dati.js';
import { fmt, leggiJson, testoSicuro } from './comune.js';
import { LUOGO } from './luogo.js';
import { SOGLIA_MIN, etaMinuti, stato } from './live.js';
import { Pdf } from './pdf-mini.js';

export const FONTE_URL = 'https://sigillometeo.it/completi.php';
export const MAX_RIGHE_PDF = 300;
export const CREDITO = 'A cura di Manuele Cesarini · overnext · www.overnext.biz';
export const FIRMA = 'ab ignorantia ad victoriam | overnext';
export const SLUG_CREDITO = 'a-cura-di-manuele-cesarini-overnext';
export const AUTORE_PDF = 'Manuele Cesarini · overnext · www.overnext.biz; dati di sigillometeo.it';
export const CREATORE_PDF = 'Manuele Cesarini · overnext · www.overnext.biz';

// [chiave, nome, unità, gruppo]
export const COLONNE = [
  ['temperatura_c', 'Temperatura', '°C', 'esterni'],
  ['punto_rugiada_c', 'Punto di rugiada', '°C', 'esterni'],
  ['umidita_pct', 'Umidità relativa', '%', 'esterni'],
  ['pressione_stazione_hpa', 'Pressione alla quota della stazione (490 m)', 'hPa', 'pressione'],
  ['pressione_slm_hpa', 'Pressione ridotta al livello del mare', 'hPa', 'pressione'],
  ['pressione_tendenza_3h_hpa', 'Variazione di pressione nelle ultime 3 ore', 'hPa', 'pressione'],
  ['vento_kmh', 'Vento', 'km/h', 'esterni'],
  ['vento_media_10min_kmh', 'Vento, media 10 minuti', 'km/h', 'esterni'],
  ['raffica_max_giorno_kmh', 'Raffica massima di oggi', 'km/h', 'esterni'],
  ['pioggia_giorno_mm', 'Pioggia dalla mezzanotte', 'mm', 'esterni'],
  ['pioggia_intensita_mmh', 'Intensità della pioggia', 'mm/h', 'esterni'],
  ['radiazione_wm2', 'Radiazione solare', 'W/m²', 'esterni'],
  ['evapotraspirazione_giorno_mm', 'Evapotraspirazione di oggi', 'mm', 'esterni'],
  ['wind_chill_c', 'Wind chill (consolle)', '°C', 'esterni'],
  ['indice_calore_c', 'Indice di calore (consolle)', '°C', 'esterni'],
  ['consolle_temperatura_min_c', 'Temperatura minima di oggi (consolle)', '°C', 'esterni'],
  ['consolle_temperatura_max_c', 'Temperatura massima di oggi (consolle)', '°C', 'esterni'],
];
export const COLONNE_TESTO = [
  ['vento_direzione', 'Vento, direzione di provenienza', 'sigla', 'esterni'],
  ['pressione_tendenza', 'Pressione, tendenza', 'testo', 'pressione'],
];
const CHIAVI_PRESSIONE = new Set([...COLONNE, ...COLONNE_TESTO].filter((c) => c[3] === 'pressione').map((c) => c[0]));

// ---- Ore in Europe/Rome, con scarto dall'UTC (2026-12-13T16:32:00+01:00)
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

// ---- Sorgenti dell'archivio. Ogni sorgente è una funzione asincrona che restituisce letture piatte.
async function archivioDelSito() {
  const indice = await leggiJson('indice.json');
  const mesi = (indice.mesi || []).slice(-24);
  const out = [];
  for (const m of mesi) {
    try { out.push(...((await leggiJson(m + '.json')).letture || [])); } catch { /* un mese che manca non ferma gli altri */ }
  }
  return out;
}
export const SORGENTI_ARCHIVIO = [archivioDelSito];

export async function caricaArchivio() {
  const mappa = new Map();
  for (const sorgente of SORGENTI_ARCHIVIO) {
    try { for (const l of await sorgente()) if (l?.t) mappa.set(l.t, l); } catch { /* sorgente non raggiungibile: si esporta quel che c'è */ }
  }
  return [...mappa.values()].sort((a, b) => new Date(a.t) - new Date(b.t));
}

// ---- Righe: una per lettura. Valori vuoti restano vuoti, mai zero finti.
function descrizioneStato(s, bloccato) {
  if (!s) return 'assente';
  if (bloccato) return 'sensori esterni non ricevuti';
  return s.fresco ? 'aggiornato' : 'non aggiornato (più di ' + SOGLIA_MIN + ' min)';
}
export function rigaDaArchivio(l) {
  const ha = (chiavi) => chiavi.some((k) => l[k] != null);
  const esterniChiavi = [...COLONNE, ...COLONNE_TESTO].filter((c) => c[3] === 'esterni').map((c) => c[0]);
  const pressChiavi = [...COLONNE, ...COLONNE_TESTO].filter((c) => c[3] === 'pressione').map((c) => c[0]);
  return {
    origine: 'archivio del sito', t: l.t,
    tEsterni: ha(esterniChiavi) ? l.t : '', tPressione: ha(pressChiavi) ? l.t : '',
    statoEsterni: ha(esterniChiavi) ? 'archivio' : 'assente', statoPressione: ha(pressChiavi) ? 'archivio' : 'assente',
    valori: l,
  };
}
export function rigaDaLive(dati, ora = new Date()) {
  if (!dati || (!dati.esterni && !dati.pressione)) return null;
  const st = stato(dati, ora);
  const valori = { ...(dati.esterni || {}), ...(dati.pressione || {}) };
  delete valori.t;
  return {
    origine: 'lettura in corso', t: dati.esterni?.t || dati.pressione?.t,
    tEsterni: dati.esterni?.t || '', tPressione: dati.pressione?.t || '',
    statoEsterni: descrizioneStato(st.esterni, dati.sensori_esterni === false && !!st.esterni),
    statoPressione: descrizioneStato(st.pressione, false),
    valori,
  };
}
export function costruisciRighe(archivio, dati, ora = new Date()) {
  const live = rigaDaLive(dati, ora);
  // La lettura in corso resta sempre; se coincide con un campione d'archivio si tiene lei e si scarta la copia.
  const righe = archivio.filter((l) => !(live && l.t === live.t)).map(rigaDaArchivio);
  if (live) righe.push(live);
  return righe;
}

// ---- CSV
// Il credito non entra nel corpo. Excel e il modulo csv di Python leggono una riga
// finale (anche se inizia con # e anche senza virgole) come un record: il testo
// finisce nella colonna della data. Intestazione e colonne restano queste; il nome
// sta nel file scaricato, vedi nomeFile.
function cella(v, sep) {
  const s = String(v ?? '');
  return s.includes(sep) || s.includes('"') || s.includes('\n') || s.includes('\r') ? '"' + s.replaceAll('"', '""') + '"' : s;
}
export function intestazioniCsv() {
  return ['Data e ora della lettura (Europe/Rome)', 'Ora lettura sensori esterni (Europe/Rome)', 'Ora lettura pressione (Europe/Rome)', 'Stato sensori esterni', 'Stato pressione',
    ...COLONNE.map((c) => c[1] + ' [' + c[2] + ']'), ...COLONNE_TESTO.map((c) => c[1] + ' [' + c[2] + ']'), 'Origine', 'Fonte', 'Stazione'];
}
export function testoCsv(righe, { sep = ',', virgola = false } = {}) {
  const num = (v) => (v == null || v === '' ? '' : virgola ? String(v).replace('.', ',') : String(v));
  const stazione = LUOGO.nome + ', ' + LUOGO.comune + ' (' + LUOGO.provincia + '), ' + LUOGO.quota_m + ' m';
  const linee = [intestazioniCsv().map((h) => cella(h, sep)).join(sep)];
  for (const r of righe) {
    const v = r.valori;
    linee.push([
      isoRoma(r.t), isoRoma(r.tEsterni), isoRoma(r.tPressione), r.statoEsterni, r.statoPressione,
      ...COLONNE.map((c) => num(v[c[0]])), ...COLONNE_TESTO.map((c) => v[c[0]] ?? ''),
      r.origine, FONTE_URL, stazione,
    ].map((x) => cella(x, sep)).join(sep));
  }
  return '\ufeff' + linee.join('\r\n') + '\r\n';
}

// ---- PDF
const GRIGIO = [0.4, 0.4, 0.45];
const LIME = [0.69, 1, 0];
const MARGINE = 42;
export function creaPdf(righe, { generato = new Date(), archivioN = 0 } = {}) {
  const pdf = new Pdf({ titolo: 'Stazione meteo di Sigillo: dati scaricati', autore: AUTORE_PDF, creatore: CREATORE_PDF, soggetto: 'Letture della stazione Davis di Sigillo (PG)' });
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
  const paragrafo = (testo, { dim = 9, colore = [0.1, 0.1, 0.12], interlinea = 1.4, grassetto = false } = {}) => {
    for (const riga of pdf.avvolgi(testo, larg, dim)) { serve(dim * interlinea); pdf.testo(MARGINE, y, riga, { dim, colore, grassetto }); y -= dim * interlinea; }
  };
  const titolo = (t) => { serve(34); y -= 8; pdf.testo(MARGINE, y, t, { dim: 12, grassetto: true }); y -= 5; pdf.linea(MARGINE, y, W - MARGINE, y, { spessore: 1.2, colore: LIME }); y -= 15; };
  const tabella = (colonne, dim, linee) => {
    // colonne: [{t, x, allinea}], linee: array di array di testo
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

  intestazione();
  pdf.testo(MARGINE, y, 'Stazione meteo di Sigillo (PG): dati scaricati', { dim: 17, grassetto: true }); y -= 20;
  paragrafo(LUOGO.nome + ', Davis Vantage Pro 2 · 43,3456° N, 12,7255° E · ' + LUOGO.quota_m + ' m s.l.m. · fonte dei numeri: sigillometeo.it', { dim: 9, colore: GRIGIO });
  paragrafo(CREDITO, { dim: 10, colore: [0.1, 0.1, 0.12] });
  paragrafo('Generato il ' + dataOraBreve(generato) + ' (Europe/Rome) da overnext.biz/sigillo/. Tutte le ore sono Europe/Rome.', { dim: 9, colore: GRIGIO });

  const live = righe.find((r) => r.origine === 'lettura in corso');
  if (live) {
    titolo('Lettura in corso');
    const linee = [];
    for (const [k, nome, u, g] of [...COLONNE, ...COLONNE_TESTO]) {
      const val = live.valori[k];
      if (val == null) continue;
      const num = typeof val === 'number';
      linee.push([nome, num ? fmt(val, k === 'umidita_pct' || k === 'radiazione_wm2' ? 0 : 1) : String(val).replaceAll('_', ' '), u, dataOraBreve(g === 'esterni' ? live.tEsterni : live.tPressione), g === 'esterni' ? live.statoEsterni : live.statoPressione]);
    }
    tabella([{ t: 'Grandezza', x: MARGINE, w: 200 }, { t: 'Valore', x: MARGINE + 200, w: 56, allinea: 'dx' }, { t: 'Unità', x: MARGINE + 266, w: 40 }, { t: 'Ora della lettura', x: MARGINE + 312, w: 80 }, { t: 'Stato', x: MARGINE + 398, w: 100 }], 8.5, linee);
  }

  const arch = righe.filter((r) => r.origine === 'archivio del sito');
  titolo('Archivio pubblicato con il sito');
  if (!arch.length) paragrafo('Nessuna lettura in archivio al momento.');
  else {
    const ultime = arch.slice(-MAX_RIGHE_PDF);
    if (arch.length > ultime.length) paragrafo('Sono mostrate le ultime ' + ultime.length + ' letture su ' + arch.length + '; il CSV le contiene tutte.');
    const f = (v, d = 1) => (v == null ? '' : fmt(v, d));
    tabella([
      { t: 'Data e ora', x: MARGINE, w: 80 }, { t: 'T °C', x: MARGINE + 84, w: 34, allinea: 'dx' }, { t: 'Td °C', x: MARGINE + 120, w: 34, allinea: 'dx' }, { t: 'UR %', x: MARGINE + 156, w: 30, allinea: 'dx' },
      { t: 'p mare hPa', x: MARGINE + 190, w: 52, allinea: 'dx' }, { t: 'p 490 m hPa', x: MARGINE + 246, w: 56, allinea: 'dx' }, { t: 'Vento km/h', x: MARGINE + 306, w: 52, allinea: 'dx' },
      { t: 'Raff. km/h', x: MARGINE + 362, w: 50, allinea: 'dx' }, { t: 'Pioggia mm', x: MARGINE + 416, w: 52, allinea: 'dx' }, { t: 'Dir.', x: MARGINE + 476, w: 28 },
    ], 8, ultime.map((r) => { const v = r.valori; return [dataOraBreve(r.t), f(v.temperatura_c), f(v.punto_rugiada_c), f(v.umidita_pct, 0), f(v.pressione_slm_hpa), f(v.pressione_stazione_hpa), f(v.vento_kmh), f(v.raffica_max_giorno_kmh), f(v.pioggia_giorno_mm), v.vento_direzione || '']; }));
  }

  titolo('Che cosa copre questo file');
  paragrafo('Contiene la lettura in corso' + (arch.length ? ' e ' + arch.length + (arch.length === 1 ? ' altra lettura' : ' altre letture') + ' dell’archivio pubblicato con il sito' : '; l’archivio pubblicato con il sito non ha altre letture') + '. Non è ancora una serie storica continua: il sito pubblica la lettura più recente ogni 10 minuti, ma finora ne conserva in archivio solo alcune. Quando l’archivio crescerà, i pulsanti della pagina includeranno le nuove righe senza cambiare formato.');
  titolo('Note sui dati');
  paragrafo('Valori letti dalla consolle della stazione, non validati e senza valore ufficiale. Per usarli in un lavoro pubblicato cita la fonte (Osservatorio Meteorologico di Sigillo, sigillometeo.it) e overnext.biz come tramite. Una lettura con più di ' + SOGLIA_MIN + ' minuti è marcata «non aggiornata»; sensori esterni e pressione hanno ciascuno la propria ora. La pressione ridotta al livello del mare è calcolata dalla consolle. Le colonne e le unità sono le stesse del CSV.');

  // piè di pagina: la fonte resta dov'era; la firma entra sulla stessa riga solo se
  // resta un vuoto tra la fonte e il numero di pagina (anche con due cifre).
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

// ---- Interfaccia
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

let archivio = null;
let ultimiDati = null;
let caricamento = null;

function righeAttuali() { return costruisciRighe(archivio || [], ultimiDati); }

function aggiornaTesto() {
  const nodo = document.querySelector('#esporta-stato');
  const bottoni = document.querySelectorAll('#esporta-dati [data-esporta]');
  if (!nodo) return;
  if (archivio == null) { nodo.textContent = 'Carico l’archivio…'; return; }
  const righe = righeAttuali();
  const live = righe.find((r) => r.origine === 'lettura in corso');
  const arch = righe.filter((r) => r.origine !== 'lettura in corso');
  const pezzi = [];
  if (live) {
    const st = stato(ultimiDati);
    pezzi.push('La lettura in corso è delle ' + dataOraBreve(live.t).slice(-5) + ' del ' + dataOraBreve(live.t).slice(0, 10) + (st.inDiretta ? ' (aggiornata)' : ' e non è aggiornata: nel file è marcata come tale'));
  } else pezzi.push('Al momento non c’è una lettura in corso valida');
  if (arch.length) pezzi.push('l’archivio del sito ha ' + arch.length + (arch.length === 1 ? ' lettura' : ' letture') + ', dal ' + dataOraBreve(arch[0].t) + (arch.length > 1 ? ' al ' + dataOraBreve(arch.at(-1).t) : ''));
  else pezzi.push('l’archivio del sito è vuoto');
  nodo.textContent = pezzi.join('; ') + '. Totale: ' + righe.length + (righe.length === 1 ? ' riga' : ' righe') + '.';
  for (const b of bottoni) b.disabled = righe.length === 0;
}

export function aggiornaEsporta(dati) {
  ultimiDati = dati;
  if (archivio != null) aggiornaTesto();
}

export function avviaEsporta() {
  const sezione = document.querySelector('#esporta-dati');
  if (!sezione) return;
  const tab = sezione.querySelector('#esporta-colonne');
  if (tab) {
    tab.innerHTML = '<thead><tr><th>Colonna</th><th>Unità</th><th>Da dove arriva</th></tr></thead><tbody>' +
      '<tr><td>Data e ora della lettura</td><td>ISO 8601, Europe/Rome</td><td>ora scritta dalla consolle</td></tr>' +
      [...COLONNE, ...COLONNE_TESTO].map((c) => '<tr><td>' + testoSicuro(c[1]) + '</td><td>' + testoSicuro(c[2]) + '</td><td>' + (c[3] === 'pressione' ? 'barometro, con la sua ora' : 'sensori esterni, con la loro ora') + '</td></tr>').join('') + '</tbody>';
  }
  caricamento = caricaArchivio().then((a) => { archivio = a; aggiornaTesto(); });
  sezione.addEventListener('click', async (e) => {
    const tipo = e.target.closest?.('[data-esporta]')?.dataset.esporta;
    if (!tipo) return;
    await caricamento;
    const righe = righeAttuali();
    if (!righe.length) return;
    if (tipo === 'csv') scarica(nomeFile('csv'), new Blob([testoCsv(righe)], { type: 'text/csv;charset=utf-8' }));
    else if (tipo === 'csv-it') scarica(nomeFile('csv'), new Blob([testoCsv(righe, { sep: ';', virgola: true })], { type: 'text/csv;charset=utf-8' }));
    else if (tipo === 'pdf') scarica(nomeFile('pdf'), new Blob([creaPdf(righe, { archivioN: righe.filter((r) => r.origine !== 'lettura in corso').length })], { type: 'application/pdf' }));
  });
}

export { etaMinuti, CAMPI_NUMERO };
