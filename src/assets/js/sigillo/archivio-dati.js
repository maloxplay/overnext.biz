// Contratto dei file in data/sigillo/. Un altro raccoglitore (per esempio sul
// ZimaBoard) può scrivere gli stessi JSON: il sito ricalcola i riepiloghi dalle letture.

import { LUOGO } from './luogo.js';

export const SCHEMA = 1;

export const CAMPI_NUMERO = [
  'temperatura_c',
  'punto_rugiada_c',
  'umidita_pct',
  'pressione_stazione_hpa',
  'pressione_slm_hpa',
  'pressione_tendenza_3h_hpa',
  'vento_kmh',
  'vento_media_10min_kmh',
  'raffica_max_giorno_kmh',
  'pioggia_giorno_mm',
  'pioggia_intensita_mmh',
  'radiazione_wm2',
  'evapotraspirazione_giorno_mm',
  'wind_chill_c',
  'indice_calore_c',
  'consolle_temperatura_max_c',
  'consolle_temperatura_min_c',
];

export const CAMPI_TESTO = ['vento_direzione', 'pressione_tendenza'];

export function stazione() {
  return {
    id: LUOGO.id,
    nome: LUOGO.nome,
    lat: LUOGO.lat,
    lon: LUOGO.lon,
    quota_m: LUOGO.quota_m,
  };
}

export function letturaCanon(lettura) {
  const out = {};
  if (lettura.t) out.t = lettura.t;
  for (const k of CAMPI_NUMERO) {
    if (lettura[k] == null || lettura[k] === '') continue;
    const n = Number(lettura[k]);
    if (Number.isFinite(n)) out[k] = Math.round(n * 1000) / 1000;
  }
  for (const k of CAMPI_TESTO) {
    if (lettura[k]) out[k] = String(lettura[k]);
  }
  if (lettura.sensori_esterni === false) out.sensori_esterni = false;
  return out;
}

export function stessiValori(a, b) {
  if (!a || !b) return false;
  const ka = letturaCanon(a);
  const kb = letturaCanon(b);
  delete ka.t;
  delete kb.t;
  return JSON.stringify(ka) === JSON.stringify(kb);
}

function numeri(letture, campo) {
  return letture.map((l) => l[campo]).filter((v) => typeof v === 'number' && Number.isFinite(v));
}

function stats(vals) {
  if (!vals.length) return null;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const media = vals.reduce((s, v) => s + v, 0) / vals.length;
  return {
    min: arrotonda(min),
    max: arrotonda(max),
    media: arrotonda(media),
    n: vals.length,
  };
}

function arrotonda(n) {
  return Math.round(n * 100) / 100;
}

export function giornoDaIso(iso) {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  return f;
}

export function riepilogoGiorno(letture) {
  const out = { n: letture.length };
  for (const campo of CAMPI_NUMERO) {
    if (campo === 'pioggia_giorno_mm' || campo === 'evapotraspirazione_giorno_mm' || campo.startsWith('consolle_') || campo === 'pressione_tendenza_3h_hpa' || campo === 'raffica_max_giorno_kmh') {
      continue;
    }
    const s = stats(numeri(letture, campo));
    if (s) out[campo] = s;
  }
  const piogge = numeri(letture, 'pioggia_giorno_mm');
  if (piogge.length) out.pioggia_mm = arrotonda(Math.max(...piogge));
  const et = numeri(letture, 'evapotraspirazione_giorno_mm');
  if (et.length) out.evapotraspirazione_mm = arrotonda(Math.max(...et));
  const raffiche = numeri(letture, 'raffica_max_giorno_kmh');
  if (raffiche.length) out.raffica_max_kmh = arrotonda(Math.max(...raffiche));
  const p = letture.filter((l) => typeof l.pressione_stazione_hpa === 'number');
  if (p.length >= 2) {
    out.pressione_tendenza_hpa = arrotonda(p[p.length - 1].pressione_stazione_hpa - p[0].pressione_stazione_hpa);
  }
  return out;
}

export function riepilogoMese(giorni) {
  const elenco = Object.values(giorni);
  if (!elenco.length) return { n_giorni: 0 };
  const out = { n_giorni: elenco.length };
  for (const campo of ['temperatura_c', 'umidita_pct', 'pressione_stazione_hpa', 'vento_kmh', 'radiazione_wm2']) {
    const mins = elenco.map((g) => g[campo]?.min).filter((v) => typeof v === 'number');
    const maxs = elenco.map((g) => g[campo]?.max).filter((v) => typeof v === 'number');
    const medie = elenco.map((g) => g[campo]?.media).filter((v) => typeof v === 'number');
    if (mins.length) {
      out[campo] = {
        min: arrotonda(Math.min(...mins)),
        max: arrotonda(Math.max(...maxs)),
        media: arrotonda(medie.reduce((s, v) => s + v, 0) / medie.length),
        n_giorni: medie.length,
      };
    }
  }
  const piogge = elenco.map((g) => g.pioggia_mm).filter((v) => typeof v === 'number');
  if (piogge.length) out.pioggia_mm = arrotonda(piogge.reduce((s, v) => s + v, 0));
  return out;
}

export function ricalcola(archivio) {
  const letture = [...(archivio.letture || [])].sort((a, b) => String(a.t).localeCompare(String(b.t)));
  const perGiorno = new Map();
  for (const l of letture) {
    if (!l.t) continue;
    const g = giornoDaIso(l.t);
    if (!perGiorno.has(g)) perGiorno.set(g, []);
    perGiorno.get(g).push(l);
  }
  const giorni = {};
  for (const [g, ls] of perGiorno) giorni[g] = riepilogoGiorno(ls);
  return {
    schema: SCHEMA,
    anno: archivio.anno,
    mese: archivio.mese,
    stazione: archivio.stazione || stazione(),
    fonte: archivio.fonte || 'https://sigillometeo.it/completi.php',
    letture,
    giorni,
    mese_riepilogo: riepilogoMese(giorni),
  };
}

export function nuovoMese(anno, mese) {
  return ricalcola({
    schema: SCHEMA,
    anno,
    mese,
    stazione: stazione(),
    fonte: 'https://sigillometeo.it/completi.php',
    letture: [],
  });
}

export function aggiungiLettura(archivio, lettura) {
  const c = letturaCanon(lettura);
  const ultima = archivio.letture?.[archivio.letture.length - 1];
  if (ultima && stessiValori(ultima, c)) {
    return { archivio: ricalcola(archivio), aggiunto: false };
  }
  const letture = [...(archivio.letture || []), c];
  return { archivio: ricalcola({ ...archivio, letture }), aggiunto: true };
}

export function csvLetture(archivio) {
  const colonne = ['t', ...CAMPI_NUMERO, ...CAMPI_TESTO];
  const righe = [colonne.join(',')];
  for (const l of archivio.letture || []) {
    righe.push(colonne.map((c) => cellaCsv(l[c])).join(','));
  }
  return righe.join('\n') + '\n';
}

export function csvGiorni(archivio) {
  const campi = ['temperatura_c', 'umidita_pct', 'pressione_stazione_hpa', 'punto_rugiada_c', 'vento_kmh'];
  const colonne = ['data', 'n', 'pioggia_mm', 'evapotraspirazione_mm', 'raffica_max_kmh', 'pressione_tendenza_hpa'];
  for (const f of campi) colonne.push(`${f}_min`, `${f}_max`, `${f}_media`);
  const righe = [colonne.join(',')];
  for (const [data, g] of Object.entries(archivio.giorni || {})) {
    const r = {
      data,
      n: g.n,
      pioggia_mm: g.pioggia_mm,
      evapotraspirazione_mm: g.evapotraspirazione_mm,
      raffica_max_kmh: g.raffica_max_kmh,
      pressione_tendenza_hpa: g.pressione_tendenza_hpa,
    };
    for (const f of campi) {
      r[`${f}_min`] = g[f]?.min;
      r[`${f}_max`] = g[f]?.max;
      r[`${f}_media`] = g[f]?.media;
    }
    righe.push(colonne.map((c) => cellaCsv(r[c])).join(','));
  }
  return righe.join('\n') + '\n';
}

function cellaCsv(v) {
  if (v == null || v === '') return '';
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function tendenzaOre(letture, ore, adesso = new Date()) {
  const serie = (letture || [])
    .filter((l) => typeof l.pressione_stazione_hpa === 'number' && l.t)
    .map((l) => ({ t: new Date(l.t).getTime(), p: l.pressione_stazione_hpa, l }))
    .filter((x) => Number.isFinite(x.t))
    .sort((a, b) => a.t - b.t);
  if (!serie.length) return null;
  const fine = serie[serie.length - 1];
  const limite = adesso.getTime() - ore * 3600000;
  // il campione più vicino all'istante «ore fa», non più nuovo di quello
  let prima = null;
  for (const x of serie) {
    if (x.t <= fine.t - (ore * 3600000 - 20 * 60000)) prima = x;
  }
  if (!prima || fine.t - prima.t < (ore - 0.5) * 3600000) {
    // se adesso è molto dopo l'ultima lettura, confronta con il campione vicino a limite
    prima = null;
    for (const x of serie) {
      if (x.t <= limite + 20 * 60000) prima = x;
    }
  }
  if (!prima || prima === fine) return null;
  const dtOre = (fine.t - prima.t) / 3600000;
  if (dtOre < ore * 0.6) return null;
  return {
    ore,
    delta_hpa: Math.round((fine.p - prima.p) * 100) / 100,
    da: new Date(prima.t).toISOString(),
    a: new Date(fine.t).toISOString(),
    ore_reali: Math.round(dtOre * 10) / 10,
  };
}
