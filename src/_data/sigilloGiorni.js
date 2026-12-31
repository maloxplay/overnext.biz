import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pubblicazione } from '../../pubblicazione.mjs';
import { eventiSole } from '../assets/js/sigillo/astro.js';
import { LUOGO } from '../assets/js/sigillo/luogo.js';
import { dataLunga, numIt, oraIt } from '../assets/js/sigillo/testi.js';

const radice = new URL('../../data/sigillo/', import.meta.url);

function parseCsv(testo) {
  const linee = String(testo || '').trim().split(/\r?\n/).filter(Boolean);
  if (linee.length < 2) return [];
  const campi = linee[0].split(',');
  return linee.slice(1).map((linea) => {
    const celle = linea.split(',');
    const r = {};
    campi.forEach((c, i) => { r[c] = celle[i] === '' ? null : celle[i]; });
    return r;
  });
}

function numero(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function leggiGiorni() {
  const dir = new URL('giornalieri/', radice);
  if (!existsSync(dir)) return [];
  const out = [];
  for (const anno of readdirSync(dir)) {
    if (!/^\d{4}$/.test(anno)) continue;
    for (const file of readdirSync(join(dir.pathname, anno))) {
      if (!/^\d{2}\.csv$/.test(file)) continue;
      const testo = readFileSync(join(dir.pathname, anno, file), 'utf8');
      for (const r of parseCsv(testo)) {
        if (!r.data) continue;
        out.push({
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
          fonte: r.fonte,
        });
      }
    }
  }
  return out.sort((a, b) => a.data.localeCompare(b.data));
}

function leggiSole() {
  const dir = new URL('alba-tramonto/', radice);
  const mappa = new Map();
  if (!existsSync(dir)) return mappa;
  for (const anno of readdirSync(dir)) {
    if (!/^\d{4}$/.test(anno)) continue;
    const cartella = join(dir.pathname, anno);
    if (!existsSync(cartella)) continue;
    for (const file of readdirSync(cartella)) {
      if (!/^\d{2}\.csv$/.test(file)) continue;
      for (const r of parseCsv(readFileSync(join(cartella, file), 'utf8'))) {
        const giorno = (r.t || '').slice(0, 10);
        if (!giorno) continue;
        if (!mappa.has(giorno)) mappa.set(giorno, []);
        mappa.get(giorno).push(r);
      }
    }
  }
  return mappa;
}

export default function () {
  const giorni = leggiGiorni();
  const sole = leggiSole();
  return giorni.map((g) => {
    const quando = dataLunga(g.data);
    const [y, m, d] = g.data.split('-').map(Number);
    const ev = eventiSole(y, m, d, LUOGO);
    const tempTxt = numIt(g.t_media_c);
    return {
      ...g,
      anno: g.data.slice(0, 4),
      mese: g.data.slice(5, 7),
      titolo: tempTxt ? `${quando} a Sigillo: media ${tempTxt} °C` : `Meteo a Sigillo il ${quando}`,
      titoloSeo: `meteo Sigillo e Monte Cucco, ${quando}${tempTxt ? ', media ' + tempTxt + ' °C' : ''}`,
      descrizione: `Report giornaliero di Sigillo (PG), ${quando}. Media ${tempTxt || 'n.d.'} °C, pioggia ${numIt(g.pioggia_mm) || 'n.d.'} mm.`,
      aggancio: `Il ${quando} il report della stazione indica temperatura media ${tempTxt || 'n.d.'} °C, minima ${numIt(g.t_min_c) || 'n.d.'} °C, massima ${numIt(g.t_max_c) || 'n.d.'} °C.`,
      sole: ev.tipo === 'ok' ? { alba: oraIt(ev.alba), tramonto: oraIt(ev.tramonto) } : null,
      lettureSole: sole.get(g.data) || [],
      schema: {
        '@context': 'https://schema.org',
        '@type': 'Dataset',
        name: `Sigillo Meteo Space, ${quando}`,
        temporalCoverage: g.data,
        creator: { '@type': 'Person', name: 'Manuele Cesarini' },
        distribution: {
          '@type': 'DataDownload',
          encodingFormat: 'text/csv',
          contentUrl: `${pubblicazione.url}/data/sigillo/giornalieri/${g.data.slice(0, 4)}/${g.data.slice(5, 7)}.csv`,
        },
        url: `${pubblicazione.url}/sigillo/archivio/${g.data}/`,
      },
    };
  });
}
