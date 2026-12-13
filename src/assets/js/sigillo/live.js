// Dati live della stazione di Sigillo: lettura, età e stato, tutto calcolato nel browser.
// Il file latest.json (schema 2) arriva dal ramo "dati-live", aggiornato dal raccoglitore ogni 10 minuti.
// Se quel ramo non risponde si ripiega sulla copia pubblicata con il sito, che può essere molto più vecchia:
// l'età si calcola sempre dall'ora scritta nel dato, mai da "quando ho scaricato il file".
import { leggiJson } from './comune.js';

export const SOGLIA_MIN = 60;
export const URL_LIVE = 'https://raw.githubusercontent.com/maloxplay/overnext.biz/dati-live/latest.json';

const CHIAVI_ESTERNE = [
  'temperatura_c', 'punto_rugiada_c', 'umidita_pct', 'wind_chill_c', 'indice_calore_c',
  'consolle_temperatura_min_c', 'consolle_temperatura_max_c',
  'vento_kmh', 'vento_direzione', 'vento_media_10min_kmh', 'raffica_max_giorno_kmh',
  'pioggia_giorno_mm', 'pioggia_intensita_mmh', 'radiazione_wm2', 'evapotraspirazione_giorno_mm',
];

// Porta un file schema 1 (solo "lettura") alla forma schema 2.
export function normalizza(dati) {
  if (!dati) return null;
  if (dati.schema >= 2) return dati;
  const l = dati.lettura || {};
  const ha = (k) => l[k] != null;
  const esterni = l.t && l.temperatura_c != null ? { t: l.t, ...Object.fromEntries(CHIAVI_ESTERNE.filter(ha).map((k) => [k, l[k]])) } : null;
  const chiaviP = Object.keys(l).filter((k) => k.startsWith('pressione'));
  const pressione = l.t && chiaviP.length ? { t: l.t, ...Object.fromEntries(chiaviP.map((k) => [k, l[k]])) } : null;
  return { ...dati, schema: 2, pagina_t: l.t || null, sensori_esterni: l.sensori_esterni !== false, esterni, pressione };
}

export async function leggiLive() {
  const minuto = Math.floor(Date.now() / 60000);
  try {
    const res = await fetch(URL_LIVE + '?m=' + minuto, { cache: 'no-store' });
    if (res.ok) return { dati: normalizza(await res.json()), origine: 'live' };
  } catch { /* ripiego sotto */ }
  try {
    return { dati: normalizza(await leggiJson('latest.json')), origine: 'sito' };
  } catch {
    return { dati: null, origine: 'nessuna' };
  }
}

export function etaMinuti(t, ora = new Date()) {
  if (!t) return null;
  const ms = new Date(t).getTime();
  if (!Number.isFinite(ms)) return null;
  return Math.max(0, Math.round((ora.getTime() - ms) / 60000));
}

export function etaTesto(min) {
  if (min == null) return 'età sconosciuta';
  if (min < 1) return 'meno di un minuto fa';
  if (min < 60) return min + ' min fa';
  const g = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (g >= 1) return g + (g === 1 ? ' giorno' : ' giorni') + ' e ' + h + (h === 1 ? ' ora' : ' ore') + ' fa';
  return h + (h === 1 ? ' ora' : ' ore') + (m ? ' e ' + m + ' min' : '') + ' fa';
}

export function oraRoma(t) {
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
}

export function giornoRoma(t) {
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit' }).format(new Date(t));
}

function statoGruppo(g, ora) {
  if (!g?.t) return null;
  const eta = etaMinuti(g.t, ora);
  return { t: g.t, eta, fresco: eta != null && eta <= SOGLIA_MIN, ora: oraRoma(g.t), giorno: giornoRoma(g.t), testo: etaTesto(eta) };
}

// Stato complessivo. "inDiretta" è vero solo se i sensori esterni hanno un dato più giovane della soglia.
export function stato(dati, ora = new Date()) {
  const d = normalizza(dati);
  if (!d) return { inDiretta: false, esterni: null, pressione: null, motivo: 'nessun-dato' };
  const esterni = statoGruppo(d.esterni, ora);
  const pressione = statoGruppo(d.pressione, ora);
  const inDiretta = !!(esterni && esterni.fresco && d.sensori_esterni !== false);
  let motivo = 'ok';
  if (!inDiretta) motivo = esterni ? (esterni.fresco ? 'sensori-muti' : 'esterni-vecchi') : 'senza-esterni';
  const raccoglitoreFermo = etaMinuti(d.raccolto, ora);
  return { inDiretta, esterni, pressione, motivo, raccoglitoreMin: raccoglitoreFermo, errore: d.errore || null };
}

// Valori usabili per i calcoli (tendenze ecc.): solo i gruppi ancora freschi.
export function valoriFreschi(dati, ora = new Date()) {
  const d = normalizza(dati);
  const s = stato(d, ora);
  const out = {};
  if (s.esterni?.fresco && d.sensori_esterni !== false) Object.assign(out, d.esterni);
  if (s.pressione?.fresco) Object.assign(out, d.pressione);
  return out;
}
