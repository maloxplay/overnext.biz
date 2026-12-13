import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { puntoCardinale, daOraRoma } from '../assets/js/sigillo/astro.js';
import { calcolaPassaggi } from '../assets/js/sigillo/iss.js';
import { LUOGO } from '../assets/js/sigillo/luogo.js';
import { TABELLA_BEAUFORT } from '../assets/js/sigillo/meteo-formule.js';
import { bersagliDi, dataLunga, meteore, numIt, oraIt, schedaGiorno, sciamiDelGiorno } from '../assets/js/sigillo/testi.js';

const radice = new URL('../../data/sigillo/', import.meta.url);

function leggi(nome) {
  const p = new URL(nome, radice);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, 'utf8'));
}

function mesi() {
  const out = [];
  if (!existsSync(radice)) return out;
  for (const anno of readdirSync(radice)) {
    const dir = join(radice.pathname, anno);
    if (!/^\d{4}$/.test(anno)) continue;
    for (const file of readdirSync(dir)) {
      if (/^\d{2}\.json$/.test(file)) out.push(leggi(`${anno}/${file}`));
    }
  }
  return out.filter(Boolean);
}

async function modelli() {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(LUOGO.lat));
  url.searchParams.set('longitude', String(LUOGO.lon));
  url.searchParams.set('hourly', 'temperature_2m,precipitation_probability,cloud_cover,wind_speed_10m,wind_gusts_10m');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'Europe/Rome');
  url.searchParams.set('wind_speed_unit', 'kmh');
  url.searchParams.set('models', 'ecmwf_ifs,icon_seamless');
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const json = await res.json();
    const ore = [];
    const now = Date.now();
    json.hourly.time.forEach((t, i) => {
      const ms = daOraRoma(t).getTime();
      if (Number.isNaN(ms) || ms < now || ms > now + 24 * 3600000) return;
      if (i % 3 !== 0) return;
      ore.push({
        ora: t.slice(11, 16),
        tE: json.hourly.temperature_2m_ecmwf_ifs?.[i],
        tI: json.hourly.temperature_2m_icon_seamless?.[i],
        pE: json.hourly.precipitation_probability_ecmwf_ifs?.[i],
        pI: json.hourly.precipitation_probability_icon_seamless?.[i],
        nE: json.hourly.cloud_cover_ecmwf_ifs?.[i],
        nI: json.hourly.cloud_cover_icon_seamless?.[i],
        vE: json.hourly.wind_speed_10m_ecmwf_ifs?.[i],
        vI: json.hourly.wind_speed_10m_icon_seamless?.[i],
      });
    });
    return ore;
  } catch {
    return null;
  }
}

export default async function () {
  const latest = leggi('latest.json');
  const am = leggi('am.json');
  const tle = leggi('iss-tle.json');
  const eventi = leggi('eventi.json');
  const lettura = latest?.lettura || null;
  const iso = lettura?.t ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(lettura.t)) : null;
  const giorno = iso ? schedaGiorno(iso, lettura ? [lettura] : [], null) : null;
  let passaggi = [];
  if (tle?.riga1 && tle?.riga2) {
    try {
      passaggi = calcolaPassaggi(tle.riga1, tle.riga2, LUOGO, new Date(), 3).slice(0, 4).map((p) => ({
        inizio: oraIt(p.inizio.data),
        giorno: new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long' }).format(p.inizio.data),
        maxOra: oraIt(p.max.data),
        altezza: Math.round(p.max.altezza),
        da: puntoCardinale(p.inizio.azimut),
        verso: puntoCardinale(p.max.azimut),
      }));
    } catch { /* il testo della pagina dice che il calcolo non c'è */ }
  }
  const prossimo = passaggi[0];
  const cose = [...(giorno?.cose || [])];
  const coseCielo = [...(giorno?.coseCielo || [])];
  if (prossimo) {
    const iss = `Prossimo passaggio della ISS sopra i 10°, con il Sole sotto i −6°: ${prossimo.giorno} alle ${prossimo.inizio}, guarda verso ${prossimo.da}; al massimo, ${prossimo.altezza}° alle ${prossimo.maxOra}, verso ${prossimo.verso}. Esci cinque minuti prima. È un calcolo SGP4 sul TLE di CelesTrak, non un avviso ufficiale.`;
    cose.unshift(iss);
    coseCielo.unshift(iss);
  }
  const sciami = iso ? sciamiDelGiorno(iso).map((s) => s.nome) : [];
  const temp = numIt(lettura?.temperatura_c);
  // Titolo e descrizione non portano numeri: la pagina viene costruita una volta al giorno, un valore scritto qui sarebbe già vecchio.
  const titolo = `meteo di Sigillo, Monte Cucco: stazione, webcam, cielo e ${sciami[0] || 'grotte'}`;
  const descrizione = `Meteo in diretta a Sigillo (PG), Monte Cucco: mini stazione meteo con temperatura, vento, pressione e pioggia, curiosità per nerd e dati scaricabili in CSV e PDF. Webcam, alba, tramonto, ${sciami[0] || 'cielo'}.`;
  const stasera = bersagliDi(new Date());
  const meseRoma = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', month: '2-digit' }).format(new Date()));
  const stagione = (meseRoma === 12 || meseRoma <= 2) ? 'lime' : meseRoma <= 5 ? 'fucsia' : meseRoma <= 8 ? 'arancio' : 'blu';
  const stagioneTesto = {
    lime: 'verde acido, inverno meteorologico (dicembre–febbraio)',
    fucsia: 'fucsia, primavera (marzo–maggio)',
    arancio: 'arancio, estate (giugno–agosto)',
    blu: 'blu, autunno (settembre–novembre)',
  }[stagione];
  const place = {
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: 'Sigillo Meteo Space',
    alternateName: 'Osservatorio Meteorologico di Sigillo',
    description: 'Meteo da Sigillo, webcam, cielo e grotte del Monte Cucco. Stazione Davis Vantage Pro 2 del Comune di Sigillo, zona di atterraggio dei deltaplani.',
    url: 'https://sigillometeo.it/',
    geo: { '@type': 'GeoCoordinates', latitude: 43.3456, longitude: 12.7255, elevation: 490 },
    address: { '@type': 'PostalAddress', addressLocality: 'Sigillo', addressRegion: 'PG', addressCountry: 'IT' },
  };
  return {
    latest, am, eventi, meteore, lettura, giorno, cose, coseCielo, beaufort: TABELLA_BEAUFORT, curiosita: (leggi('curiosita.json')?.curiosita || []), titolo, descrizione, passaggi, stasera,
    stagione, stagioneTesto,
    oraCampione: lettura ? oraIt(new Date(lettura.t)) : '',
    dataCampione: iso ? dataLunga(iso) : '',
    modelli: await modelli(),
    place,
    archivi: mesi().flatMap((m) => Object.keys(m.giorni || {})),
  };
}
