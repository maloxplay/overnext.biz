import * as satellite from '../vendor/satellite.es.js';
import { altezzaSole, posizioneSole, puntoCardinale } from './astro.js';
import { FONTI, LUOGO } from './luogo.js';
import { avviaCuriosita, dataOraIt, leggiJson, oraIt, testoSicuro } from './comune.js';

function vettoreSole(data) {
  const s = posizioneSole(data);
  const r = s.distAu * 149597870.7;
  const ra = (s.raOre * 15 * Math.PI) / 180;
  const dec = (s.dec * Math.PI) / 180;
  return {
    x: r * Math.cos(dec) * Math.cos(ra),
    y: r * Math.cos(dec) * Math.sin(ra),
    z: r * Math.sin(dec),
  };
}

function inOmbra(pos, data) {
  const sole = vettoreSole(data);
  const nsu = Math.hypot(sole.x, sole.y, sole.z);
  const along = (pos.x * sole.x + pos.y * sole.y + pos.z * sole.z) / nsu;
  if (along >= 0) return false;
  const perp2 = pos.x * pos.x + pos.y * pos.y + pos.z * pos.z - along * along;
  return perp2 < 6371 * 6371;
}

function campione(satrec, osservatore, luogo, date) {
  const pv = satellite.propagate(satrec, date);
  if (!pv?.position || !Number.isFinite(pv.position.x)) return null;
  const gmst = satellite.gstime(date);
  const ecf = satellite.eciToEcf(pv.position, gmst);
  const look = satellite.ecfToLookAngles(osservatore, ecf);
  return {
    data: date,
    altezza: satellite.radiansToDegrees(look.elevation),
    azimut: (satellite.radiansToDegrees(look.azimuth) + 360) % 360,
    sole: altezzaSole(date, luogo),
    ombra: inOmbra(pv.position, date),
  };
}

export function calcolaPassaggi(riga1, riga2, luogo = LUOGO, inizio = new Date(), giorni = 4) {
  const satrec = satellite.twoline2satrec(riga1.trim(), riga2.trim());
  const osservatore = {
    longitude: satellite.degreesToRadians(luogo.lon),
    latitude: satellite.degreesToRadians(luogo.lat),
    height: luogo.quota_m / 1000,
  };
  const passo = 30 * 1000;
  const fine = inizio.getTime() + giorni * 86400000;
  const passaggi = [];
  let aperto = null;
  for (let t = inizio.getTime(); t <= fine; t += passo) {
    const c = campione(satrec, osservatore, luogo, new Date(t));
    const buono = c && c.altezza >= 10 && c.sole < -6 && !c.ombra;
    if (buono) {
      if (!aperto) aperto = { inizio: c, max: c, fine: c };
      else {
        aperto.fine = c;
        if (c.altezza > aperto.max.altezza) aperto.max = c;
      }
    } else if (aperto) {
      passaggi.push(aperto);
      aperto = null;
    }
  }
  if (aperto) passaggi.push(aperto);
  return passaggi.filter((p) => p.fine.data - p.inizio.data >= 60 * 1000);
}

export function epocaTle(riga1) {
  const raw = riga1.slice(18, 32).trim();
  const yy = Number(raw.slice(0, 2));
  const giorno = Number(raw.slice(2));
  const anno = yy >= 57 ? 1900 + yy : 2000 + yy;
  const data = new Date(Date.UTC(anno, 0, 1) + (Math.floor(giorno) - 1) * 86400000);
  return { raw, data };
}

function rigaPassaggio(p) {
  const dur = Math.round((p.fine.data - p.inizio.data) / 60000);
  return `<tr><td>${testoSicuro(dataOraIt(p.inizio.data))}</td><td>${testoSicuro(oraIt(p.max.data))}</td><td>${testoSicuro(dataOraIt(p.fine.data))}</td><td>${Math.round(p.max.altezza)}°</td><td>${testoSicuro(puntoCardinale(p.inizio.azimut))} → ${testoSicuro(puntoCardinale(p.max.azimut))} → ${testoSicuro(puntoCardinale(p.fine.azimut))}</td><td>${dur} min</td></tr>`;
}

async function leggiTle() {
  try {
    const res = await fetch(FONTI.celestrak, { headers: { accept: 'text/plain' } });
    if (res.ok) {
      const testo = await res.text();
      const righe = testo.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
      const riga1 = righe.find((r) => r.startsWith('1 '));
      const riga2 = righe.find((r) => r.startsWith('2 '));
      if (riga1 && riga2) return { riga1, riga2, da: 'CelesTrak, adesso' };
    }
  } catch {
    /* si prova la copia locale */
  }
  const locale = await leggiJson('iss-tle.json');
  if (!locale?.riga1 || !locale?.riga2) throw new Error('niente tle');
  return { riga1: locale.riga1, riga2: locale.riga2, da: `copia archiviata ${locale.scaricato || ''}` };
}

export async function avviaIss() {
  const nodo = document.querySelector('#passaggi');
  if (!nodo) return;
  try {
    const tle = await leggiTle();
    const epoca = epocaTle(tle.riga1);
    const passaggi = calcolaPassaggi(tle.riga1, tle.riga2);
    const capo = `<p class="nota">Elementi orbitali: ${testoSicuro(tle.da)}. Epoca del TLE: ${testoSicuro(epoca.raw)} (giorno intero ${epoca.data.toISOString().slice(0, 10)} UTC). Calcolo SGP4 con satellite.js, licenza MIT. Un passaggio entra in tabella se l'altezza supera 10°, il Sole è sotto i −6° e la stazione non è nel cilindro d'ombra della Terra. La penombra non è modellata.</p>`;
    if (!passaggi.length) {
      nodo.innerHTML = `${capo}<p>Nessun passaggio con questi criteri nei prossimi 4 giorni. Può essere vero, oppure il TLE è vecchio. Controllo indipendente: <a href="${FONTI.heavensIss}">Heavens-Above per Sigillo</a>.</p>`;
      return;
    }
    const righe = passaggi.slice(0, 12).map(rigaPassaggio).join('');
    nodo.innerHTML = `${capo}<div class="tabella-wrap"><table><caption>Passaggi della ISS sopra i 10°, prossimi 4 giorni</caption><thead><tr><th>Inizio</th><th>Massimo</th><th>Fine</th><th>Altezza max</th><th>Direzione</th><th>Durata</th></tr></thead><tbody>${righe}</tbody></table></div>`;
  } catch {
    nodo.innerHTML = `<p>Non riesco a calcolare i passaggi: né CelesTrak né la copia locale hanno risposto. <a href="${FONTI.heavensIss}">Heavens-Above</a> ha le stesse coordinate già compilate. <a href="${FONTI.celestrak}">TLE su CelesTrak</a>.</p>`;
  }
}

if (typeof document !== 'undefined') {
  avviaIss();
  avviaCuriosita();
}
