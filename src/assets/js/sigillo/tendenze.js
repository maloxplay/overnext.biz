import { intervalloBuio } from './astro.js';
import { bandaPressione3h, fraseTendenza, valutaCombinata } from './combinata.js';
import { grafico, serieOraria } from './grafico.js';
import { FONTI, LUOGO } from './luogo.js';
import { avviaCuriosita, commentoPer, dataOraIt, fmt, giornoChiave, leggiJson, oraIt, seme, testoSicuro } from './comune.js';
import { tendenzaOre } from './archivio-dati.js';
import { leggiLive, valoriFreschi } from './live.js';

const CAMPI = 'temperature_2m,precipitation_probability,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m';

function modelloDa(hourly, id) {
  const out = { time: hourly.time };
  const coda = '_' + id;
  for (const [k, v] of Object.entries(hourly)) {
    if (k.endsWith(coda)) out[k.slice(0, -coda.length)] = v;
  }
  return out;
}

async function openMeteo() {
  const url = new URL(FONTI.openMeteo);
  url.searchParams.set('latitude', String(LUOGO.lat));
  url.searchParams.set('longitude', String(LUOGO.lon));
  url.searchParams.set('hourly', CAMPI);
  url.searchParams.set('forecast_days', '4');
  url.searchParams.set('timezone', 'Europe/Rome');
  url.searchParams.set('wind_speed_unit', 'kmh');
  url.searchParams.set('models', 'ecmwf_ifs,icon_seamless');
  const res = await fetch(url);
  if (!res.ok) throw new Error('open-meteo');
  const json = await res.json();
  return {
    ecmwf: modelloDa(json.hourly, 'ecmwf_ifs'),
    icon: modelloDa(json.hourly, 'icon_seamless'),
  };
}

function mediaOre(punti) {
  const v = punti.map((p) => p.v).filter((n) => typeof n === 'number');
  if (!v.length) return null;
  return v.reduce((s, n) => s + n, 0) / v.length;
}

function notti(modelli) {
  const adesso = new Date();
  const pezzi = [];
  for (let i = 0; i < 3; i++) {
    const giorno = new Date(adesso.getTime() + i * 86400000);
    const buio = intervalloBuio(giorno, LUOGO);
    if (!buio) continue;
    const nubiE = mediaOre(serieOraria(modelli.ecmwf, 'cloud_cover', +buio.inizio, +buio.fine));
    const nubiI = mediaOre(serieOraria(modelli.icon, 'cloud_cover', +buio.inizio, +buio.fine));
    const basse = mediaOre(serieOraria(modelli.icon, 'cloud_cover_low', +buio.inizio, +buio.fine));
    const nubi = [nubiE, nubiI].filter((n) => n != null);
    const media = nubi.length ? nubi.reduce((s, n) => s + n, 0) / nubi.length : null;
    let voto = 'non classificabile';
    if (media != null && media < 30 && (basse == null || basse < 25)) voto = 'promettente';
    else if (media != null && media < 60) voto = 'incerta';
    else if (media != null) voto = 'coperta';
    pezzi.push(`<li><b>${testoSicuro(giorno.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'short' }))}</b> — buio astronomico ${oraIt(buio.inizio)}–${oraIt(buio.fine)}. Nubi medie ${media == null ? '—' : fmt(media, 0) + '%'}${basse == null ? '' : `, nubi basse ICON ${fmt(basse, 0)}%`}. <span class="voto voto-${voto}">${voto}</span></li>`);
  }
  return pezzi.join('');
}

function gibs(nodo) {
  const strati = ['MODIS_Terra_CorrectedReflectance_TrueColor', 'VIIRS_SNPP_CorrectedReflectance_TrueColor'];
  const giorni = [0, 1, 2, 3, 4].map((n) => {
    const d = new Date(Date.now() - n * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const img = nodo.querySelector('img');
  const dida = nodo.querySelector('figcaption span');
  let s = 0;
  let g = 0;
  const prova = () => {
    if (s >= strati.length) {
      img.hidden = true;
      dida.textContent = 'Nessuna immagine GIBS negli ultimi giorni. Il link a Worldview resta.';
      return;
    }
    const params = new URLSearchParams({
      SERVICE: 'WMS', VERSION: '1.1.1', REQUEST: 'GetMap',
      LAYERS: strati[s], SRS: 'EPSG:4326', BBOX: '10.5,41.5,14.2,44.8',
      WIDTH: '640', HEIGHT: '480', FORMAT: 'image/jpeg', TIME: giorni[g],
    });
    img.onload = () => { dida.textContent = `${strati[s].replaceAll('_', ' ')}, ${giorni[g]}. È l’ultimo scatto diurno trovato, non la nuvola di questo minuto.`; };
    img.onerror = () => {
      g += 1;
      if (g >= giorni.length) { g = 0; s += 1; }
      prova();
    };
    img.src = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params}`;
  };
  prova();
}

async function power(nodo) {
  const fine = new Date();
  const inizio = new Date(fine.getTime() - 8 * 86400000);
  const ymd = (d) => d.toISOString().slice(0, 10).replaceAll('-', '');
  const url = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,RH2M,PS,PRECTOTCORR,WS10M&community=RE&longitude=${LUOGO.lon}&latitude=${LUOGO.lat}&start=${ymd(inizio)}&end=${ymd(fine)}&format=JSON`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('power');
    const json = await res.json();
    const p = json.properties.parameter;
    const quota = json.geometry?.coordinates?.[2];
    const righe = Object.keys(p.T2M).filter((k) => p.T2M[k] !== -999).map((k) => {
      const data = `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`;
      const ps = p.PS[k] === -999 ? null : p.PS[k] * 10;
      return `<tr><td>${data}</td><td>${fmt(p.T2M[k])}</td><td>${fmt(p.RH2M[k], 0)}</td><td>${ps == null ? '—' : fmt(ps)}</td><td>${fmt(p.WS10M[k] * 3.6)}</td><td>${fmt(p.PRECTOTCORR[k])}</td></tr>`;
    }).join('');
    nodo.innerHTML = `<p>NASA POWER è una media giornaliera su un punto di griglia, non la stazione. L’elevazione che restituisce il servizio è ${quota == null ? 'non indicata' : fmt(quota, 0) + ' m'}, contro i 490 m della Davis. La pressione è in kPa nella risposta e qui è in hPa (×10). I giorni con −999, il codice di dato mancante, non compaiono.</p>
      <div class="tabella-wrap"><table><caption>NASA POWER, ultimi giorni</caption><thead><tr><th>Giorno</th><th>T °C</th><th>UR %</th><th>Pressione hPa</th><th>Vento km/h</th><th>Pioggia mm</th></tr></thead><tbody>${righe}</tbody></table></div>
      <p class="fonte"><a href="${FONTI.powerDocs}">Metodologia NASA POWER</a></p>`;
  } catch {
    nodo.innerHTML = `<p>NASA POWER non ha risposto. Il link resta: <a href="${FONTI.power}">power.larc.nasa.gov</a>.</p>`;
  }
}

function bloccoAm(am) {
  if (!am?.disponibile || !am.messaggi?.length) {
    return `<p>Nessun testo dell’Aeronautica in archivio. Non ne invento uno. <a href="${FONTI.am}">Previsioni testuali</a> e <a href="${FONTI.amUmbria}">pagina Umbria</a>.</p>`;
  }
  return am.messaggi.map((m) => {
    const brano = (m.umbria?.length ? m.umbria : m.centro) || [];
    const corpo = brano.length ? brano.map((f) => `<p>${testoSicuro(f)}</p>`).join('') : '<p>In questo messaggio l’Umbria non è nominata e il brano del Centro non è stato isolato.</p>';
    return `<article><h3>${testoSicuro(m.titolo)} <span class="mono">${testoSicuro(m.codice)}</span></h3>${corpo}</article>`;
  }).join('') + `<p class="nota">${testoSicuro(am.nota || '')} Emesso intorno a ${testoSicuro(am.messaggi[0].emesso || '')}. <a href="${FONTI.am}">Testo integrale</a>.</p>`;
}

function testoPerAccordo(am) {
  if (!am?.disponibile) return null;
  return am.messaggi.map((m) => (m.umbria?.length ? m.umbria.join(' ') : (m.centro || []).join(' '))).join(' ');
}

const adesso = new Date();
const da = adesso.getTime();
const a72 = da + 72 * 3600000;
const box = document.querySelector('#grafici');
const combinataNodo = document.querySelector('#combinata');
const nottiNodo = document.querySelector('#notti');
const commentoNodo = document.querySelector('#commento-modello');

let modelli = null;
try {
  modelli = await openMeteo();
} catch {
  box.innerHTML = '<p>Open-Meteo non ha risposto. I grafici mancano; il resto della pagina no.</p>';
}

const [am, latest, indice, curiosita] = await Promise.all([
  leggiJson('am.json').catch(() => null),
  leggiLive().then((r) => r.dati).catch(() => null),
  leggiJson('indice.json').catch(() => null),
  leggiJson('curiosita.json').catch(() => null),
]);

let letture = [];
if (indice?.mesi?.length) {
  const ultimo = indice.mesi[indice.mesi.length - 1];
  const mese = await leggiJson(`${ultimo}.json`).catch(() => null);
  letture = mese?.letture || [];
}

if (modelli) {
  const coppie = [
    ['temperature_2m', 'Temperatura', '°C', '#7eb6ff'],
    ['precipitation_probability', 'Probabilità di precipitazione', '%', '#ff4ad8'],
    ['cloud_cover', 'Nubi totali', '%', '#c6ff00'],
    ['cloud_cover_low', 'Nubi basse', '%', '#ffb089'],
    ['cloud_cover_mid', 'Nubi medie', '%', '#d0d0d0'],
    ['cloud_cover_high', 'Nubi alte', '%', '#9ad0ff'],
    ['pressure_msl', 'Pressione al livello del mare', 'hPa', '#ff4600'],
    ['wind_speed_10m', 'Vento a 10 m', 'km/h', '#c6ff00'],
    ['wind_gusts_10m', 'Raffica', 'km/h', '#ff4ad8'],
  ];
  box.innerHTML = coppie.map(([campo, titolo, unita, colore]) => grafico([
    { nome: 'ECMWF IFS', colore, punti: serieOraria(modelli.ecmwf, campo, da, a72) },
    { nome: 'ICON', colore: '#ffffff', tratteggio: true, punti: serieOraria(modelli.icon, campo, da, a72) },
  ], { titolo, unita })).join('');
  nottiNodo.innerHTML = `<ul>${notti(modelli)}</ul><p class="nota">Soglie di questa pagina, non di un ente: promettente sotto il 30% di nubi e sotto il 25% di nubi basse; incerta fino al 60%; oltre, coperta. Il buio è quello astronomico, Sole sotto i −18°.</p>`;
}

// Solo valori della stazione più giovani di 60 minuti entrano nel confronto con i modelli.
const stazioneFresca = valoriFreschi(latest);
const dp3 = bandaPressione3h(stazioneFresca.pressione_tendenza_3h_hpa);
const dp12 = tendenzaOre(letture, 12, adesso);
const dp24 = tendenzaOre(letture, 24, adesso);
const valutazione = valutaCombinata({
  adesso,
  ecmwf: modelli?.ecmwf,
  icon: modelli?.icon,
  stazione: stazioneFresca,
  amTesto: testoPerAccordo(am),
});

const righeAccordo = valutazione.accordi.map((r) => `<li>${r.ok ? 'Concordano' : 'Non concordano'} su ${testoSicuro(r.etichetta)}. ${testoSicuro(r.dettaglio)}.</li>`).join('');
combinataNodo.innerHTML = `
  <p class="livello livello-${valutazione.livello}">Confidenza ${valutazione.livello} — ${valutazione.punti} accordi su ${valutazione.possibili}. ${testoSicuro(fraseTendenza(valutazione))}</p>
  <p>Il punteggio è un conteggio di scarti, non una probabilità. Temperatura entro 2 °C, pioggia entro 20 punti, vento entro 15 km/h, stesso segno della pressione. La stazione entra solo se la tendenza su 3 ore è almeno 0,5 hPa.</p>
  <ul>${righeAccordo || '<li>Non c’è ancora un confronto numerico.</li>'}</ul>
  <h3>Pressione della stazione</h3>
  <p>${dp3 ? `Ultime 3 ore: ${fmt(dp3.delta)} hPa, ${dp3.frase}. Sulla scala del Met Office questa fascia si chiama «${dp3.banda}».` : 'La stazione non ha una tendenza a 3 ore abbastanza recente (meno di 60 minuti): qui non la uso.'}</p>
  <p>${dp12 ? `Circa 12 ore: ${fmt(dp12.delta_hpa)} hPa in ${fmt(dp12.ore_reali)} ore.` : 'Non c’è ancora un campione abbastanza vecchio per le 12 ore.'} ${dp24 ? `Circa 24 ore: ${fmt(dp24.delta_hpa)} hPa in ${fmt(dp24.ore_reali)} ore.` : 'Nemmeno per le 24 ore, finché l’archivio non cresce.'}</p>
  <p class="fonte">Soglie: <a href="${FONTI.metOfficeTendenza}">Met Office</a>. Modelli: <a href="${FONTI.ecmwf}">ECMWF</a>, <a href="${FONTI.icon}">ICON / DWD</a>, via <a href="${FONTI.openMeteoLicenza}">Open-Meteo</a> (CC BY 4.0).</p>
  <h3>Aeronautica Militare</h3>
  ${bloccoAm(am)}
  <h3>Satellite, Italia centrale</h3>
  <figure id="gibs"><img alt="Immagine satellitare a colori reali dell’Italia centrale, NASA GIBS" width="640" height="480"><figcaption><span>Carico l’ultimo scatto…</span> We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Observing System Data and Information System (EOSDIS). <a href="https://worldview.earthdata.nasa.gov/">Worldview</a>.</figcaption></figure>
  <h3>NASA POWER, giorni recenti</h3>
  <div id="power"></div>`;

gibs(document.querySelector('#gibs'));
power(document.querySelector('#power'));

if (curiosita && commentoNodo && modelli) {
  const t24 = valutazione.modelli.ecmwf?.h24;
  const tags = ['generale'];
  if ((t24?.precipitazione ?? 0) >= 40) tags.push('pioggia');
  if ((t24?.nubi ?? 100) < 40) tags.push('sereno');
  else tags.push('nubi');
  if ((t24?.vento ?? 0) >= 25) tags.push('vento');
  if ((t24?.temperatura ?? 20) < 2) tags.push('freddo');
  if (dp3 && Math.abs(dp3.delta) >= 1.6) tags.push('pressione');
  const ora = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(adesso);
  const c = commentoPer(curiosita, tags, `${giornoChiave()}-${ora}-${seme(tags.join())}`);
  if (c) commentoNodo.innerHTML = `<p>${testoSicuro(c.testo)}</p><p class="fonte"><a href="${testoSicuro(c.fonte)}">fonte del commento</a></p>`;
}

avviaCuriosita();
