// Archivio pubblicato: report giornalieri e letture di alba/tramonto, file CSV mensili.
import { urlDati } from './comune.js';

export function parseCsv(testo) {
  const linee = String(testo || '').replace(/^\ufeff/, '').trim().split(/\r?\n/).filter(Boolean);
  if (!linee.length) return [];
  const campi = splitCsv(linee[0]);
  return linee.slice(1).map((linea) => {
    const celle = splitCsv(linea);
    const r = {};
    campi.forEach((c, i) => {
      const v = celle[i] ?? '';
      r[c] = v === '' ? null : v;
    });
    return r;
  });
}

function splitCsv(linea) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (q) {
      if (ch === '"') {
        if (linea[i + 1] === '"') { cur += '"'; i++; }
        else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function numero(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function rigaGiorno(r) {
  return {
    data: r.data,
    t_media_c: numero(r.t_media_c),
    t_max_c: numero(r.t_max_c),
    ora_max: r.ora_max,
    t_min_c: numero(r.t_min_c),
    ora_min: r.ora_min,
    umidita_pct: numero(r.umidita_pct),
    radiazione_wm2: numero(r.radiazione_wm2),
    pioggia_mm: numero(r.pioggia_mm),
    vento_kmh: numero(r.vento_kmh),
    raffica_kmh: numero(r.raffica_kmh),
    dir_dominante: r.dir_dominante,
    et_mm: numero(r.et_mm),
    fonte: r.fonte || 'https://sigillometeo.it/report.php',
  };
}

export function rigaSole(r) {
  const n = (k) => numero(r[k]);
  return {
    tipo: r.tipo,
    t: r.t,
    temperatura_c: n('temperatura_c'),
    punto_rugiada_c: n('punto_rugiada_c'),
    umidita_pct: n('umidita_pct'),
    pressione_stazione_hpa: n('pressione_stazione_hpa'),
    pressione_slm_hpa: n('pressione_slm_hpa'),
    pressione_tendenza_3h_hpa: n('pressione_tendenza_3h_hpa'),
    vento_kmh: n('vento_kmh'),
    vento_direzione: r.vento_direzione,
    vento_media_10min_kmh: n('vento_media_10min_kmh'),
    raffica_max_giorno_kmh: n('raffica_max_giorno_kmh'),
    pioggia_giorno_mm: n('pioggia_giorno_mm'),
    pioggia_intensita_mmh: n('pioggia_intensita_mmh'),
    radiazione_wm2: n('radiazione_wm2'),
    evapotraspirazione_giorno_mm: n('evapotraspirazione_giorno_mm'),
    wind_chill_c: n('wind_chill_c'),
    indice_calore_c: n('indice_calore_c'),
    consolle_temperatura_min_c: n('consolle_temperatura_min_c'),
    consolle_temperatura_max_c: n('consolle_temperatura_max_c'),
    fonte: r.fonte || 'https://sigillometeo.it/completi.php',
  };
}

async function leggiTesto(file) {
  const res = await fetch(urlDati(file));
  if (!res.ok) throw new Error(file);
  return res.text();
}

export async function caricaIndiceArchivio() {
  const res = await fetch(urlDati('archivio.json'));
  if (!res.ok) return { giornalieri: { mesi: [] }, alba_tramonto: { mesi: [] } };
  return res.json();
}

export async function caricaGiornalieri() {
  const indice = await caricaIndiceArchivio();
  const out = [];
  for (const m of indice.giornalieri?.mesi || []) {
    try {
      const testo = await leggiTesto('giornalieri/' + m + '.csv');
      out.push(...parseCsv(testo).map(rigaGiorno));
    } catch { /* un mese mancante non ferma gli altri */ }
  }
  return out.sort((a, b) => String(a.data).localeCompare(String(b.data)));
}

export async function caricaAlbaTramonto() {
  const indice = await caricaIndiceArchivio();
  const out = [];
  for (const m of indice.alba_tramonto?.mesi || []) {
    try {
      const testo = await leggiTesto('alba-tramonto/' + m + '.csv');
      out.push(...parseCsv(testo).map(rigaSole));
    } catch { /* mese assente */ }
  }
  return out.sort((a, b) => String(a.t).localeCompare(String(b.t)));
}

export function nelIntervallo(isoGiorno, da, a) {
  if (!isoGiorno) return false;
  const g = isoGiorno.slice(0, 10);
  if (da && g < da) return false;
  if (a && g > a) return false;
  return true;
}
