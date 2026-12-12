// Sole: formule NOAA (rifrazione e semidiametro nell'alba).
// Luna, tempo siderale e altezze: Paul Schlyter, «How to compute planetary positions».
// L'errore è di qualche primo d'arco: basta per una fase, un'altezza e una soglia di 40°.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

function rev(g) {
  return ((g % 360) + 360) % 360;
}

function truncDiv(a, b) {
  return Math.trunc(a / b);
}

export function dSchlyter(data) {
  const y = data.getUTCFullYear();
  const m = data.getUTCMonth() + 1;
  const D = data.getUTCDate();
  const ut = data.getUTCHours() + data.getUTCMinutes() / 60 + data.getUTCSeconds() / 3600 + data.getUTCMilliseconds() / 3600000;
  const d0 = 367 * y
    - truncDiv(7 * (y + truncDiv(m + 9, 12)), 4)
    - truncDiv(3 * (truncDiv(y + truncDiv(m - 9, 7), 100) + 1), 4)
    + truncDiv(275 * m, 9)
    + D
    - 730515;
  return d0 + ut / 24;
}

function soleSchlyter(d) {
  const w = 282.9404 + 4.70935e-5 * d;
  const e = 0.016709 - 1.151e-9 * d;
  const M = rev(356.0470 + 0.9856002585 * d);
  const Mr = M * RAD;
  const E = Mr + e * Math.sin(Mr) * (1 + e * Math.cos(Mr));
  const xv = Math.cos(E) - e;
  const yv = Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv) * DEG;
  const r = Math.hypot(xv, yv);
  const lonsun = rev(v + w);
  const ecl = (23.4393 - 3.563e-7 * d) * RAD;
  const xs = r * Math.cos(lonsun * RAD);
  const ys = r * Math.sin(lonsun * RAD);
  const xe = xs;
  const ye = ys * Math.cos(ecl);
  const ze = ys * Math.sin(ecl);
  return {
    raOre: rev(Math.atan2(ye, xe) * DEG) / 15,
    dec: Math.atan2(ze, Math.hypot(xe, ye)) * DEG,
    lon: lonsun,
    distAu: r,
    M,
    w,
  };
}

function lunaSchlyter(d, sole) {
  const N = rev(125.1228 - 0.0529538083 * d);
  const i = 5.1454;
  const w = rev(318.0634 + 0.1643573223 * d);
  const a = 60.2666;
  const e = 0.0549;
  const M = rev(115.3654 + 13.0649929509 * d);
  let E = M + e * DEG * Math.sin(M * RAD) * (1 + e * Math.cos(M * RAD));
  for (let k = 0; k < 8; k++) {
    const Er = E * RAD;
    E = E - (E - e * DEG * Math.sin(Er) - M) / (1 - e * Math.cos(Er));
  }
  const xv = a * (Math.cos(E * RAD) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E * RAD);
  const v = Math.atan2(yv, xv) * DEG;
  let r = Math.hypot(xv, yv);
  const xh = r * (Math.cos(N * RAD) * Math.cos((v + w) * RAD) - Math.sin(N * RAD) * Math.sin((v + w) * RAD) * Math.cos(i * RAD));
  const yh = r * (Math.sin(N * RAD) * Math.cos((v + w) * RAD) + Math.cos(N * RAD) * Math.sin((v + w) * RAD) * Math.cos(i * RAD));
  const zh = r * Math.sin((v + w) * RAD) * Math.sin(i * RAD);
  let lon = rev(Math.atan2(yh, xh) * DEG);
  let lat = Math.atan2(zh, Math.hypot(xh, yh)) * DEG;

  const Ms = sole.M;
  const Mm = M;
  const Ls = rev(sole.M + sole.w);
  const Lm = rev(M + w + N);
  const D = rev(Lm - Ls);
  const F = rev(Lm - N);
  const s = (g) => Math.sin(g * RAD);
  const c = (g) => Math.cos(g * RAD);
  lon = rev(lon
    - 1.274 * s(Mm - 2 * D)
    + 0.658 * s(2 * D)
    - 0.186 * s(Ms)
    - 0.059 * s(2 * Mm - 2 * D)
    - 0.057 * s(Mm - 2 * D + Ms)
    + 0.053 * s(Mm + 2 * D)
    + 0.046 * s(2 * D - Ms)
    + 0.041 * s(Mm - Ms)
    - 0.035 * s(D)
    - 0.031 * s(Mm + Ms)
    - 0.015 * s(2 * F - 2 * D)
    + 0.011 * s(Mm - 4 * D));
  lat += -0.173 * s(F - 2 * D)
    - 0.055 * s(Mm - F - 2 * D)
    - 0.046 * s(Mm + F - 2 * D)
    + 0.033 * s(F + 2 * D)
    + 0.017 * s(2 * Mm + F);
  r += -0.58 * c(Mm - 2 * D) - 0.46 * c(2 * D);

  const ecl = (23.4393 - 3.563e-7 * d) * RAD;
  const xg = r * Math.cos(lon * RAD) * Math.cos(lat * RAD);
  const yg = r * Math.sin(lon * RAD) * Math.cos(lat * RAD);
  const zg = r * Math.sin(lat * RAD);
  const xe = xg;
  const ye = yg * Math.cos(ecl) - zg * Math.sin(ecl);
  const ze = yg * Math.sin(ecl) + zg * Math.cos(ecl);
  const elong = Math.acos(Math.max(-1, Math.min(1, Math.cos((sole.lon - lon) * RAD) * Math.cos(lat * RAD)))) * DEG;
  const faseAngolo = 180 - elong;
  const illuminazione = (1 + Math.cos(faseAngolo * RAD)) / 2;
  const dlon = rev(lon - sole.lon);
  return {
    raOre: rev(Math.atan2(ye, xe) * DEG) / 15,
    dec: Math.atan2(ze, Math.hypot(xe, ye)) * DEG,
    lon,
    lat,
    distRaggi: r,
    illuminazione,
    crescente: dlon < 180,
    elongazione: elong,
  };
}

export function tempoSideraleOre(data, lonEst) {
  const d = dSchlyter(data);
  const sole = soleSchlyter(d);
  const Ls = rev(sole.M + sole.w);
  const ut = data.getUTCHours() + data.getUTCMinutes() / 60 + data.getUTCSeconds() / 3600 + data.getUTCMilliseconds() / 3600000;
  const gmst = Ls / 15 + 12 + ut;
  return ((gmst + lonEst / 15) % 24 + 24) % 24;
}

export function altezzaAzimut(raOre, decDeg, data, luogo) {
  const lst = tempoSideraleOre(data, luogo.lon);
  let ha = (lst - raOre) * 15;
  ha = ((ha + 540) % 360) - 180;
  const lat = luogo.lat * RAD;
  const dec = decDeg * RAD;
  const H = ha * RAD;
  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * DEG;
  const cosA = (Math.sin(dec) - Math.sin(lat) * Math.sin(alt * RAD)) / (Math.cos(lat) * Math.cos(alt * RAD) || 1e-9);
  let az = Math.acos(Math.max(-1, Math.min(1, cosA))) * DEG;
  if (Math.sin(H) > 0) az = 360 - az;
  return { altezza: alt, azimut: az };
}

export function posizioneSole(data) {
  return soleSchlyter(dSchlyter(data));
}

export function posizioneLuna(data) {
  const d = dSchlyter(data);
  return lunaSchlyter(d, soleSchlyter(d));
}

// Parallasse orizzontale ≈ arcsin(1/r), poi si toglie all'altezza. Schlyter, §13, forma breve.
export function altezzaLunaTopocentrica(data, luogo) {
  const luna = posizioneLuna(data);
  const geo = altezzaAzimut(luna.raOre, luna.dec, data, luogo);
  const parallasse = Math.asin(Math.min(1, 1 / luna.distRaggi)) * DEG;
  const altezza = geo.altezza - parallasse * Math.cos(geo.altezza * RAD);
  return { ...luna, ...geo, altezza, altezzaGeocentrica: geo.altezza };
}

export function nomeFase(illuminazione, crescente) {
  if (illuminazione < 0.03) return 'nuova';
  if (illuminazione > 0.97) return 'piena';
  if (crescente && illuminazione < 0.4) return 'crescente';
  if (crescente && illuminazione < 0.6) return 'primo quarto';
  if (crescente) return 'gibbosa crescente';
  if (!crescente && illuminazione > 0.6) return 'gibbosa calante';
  if (!crescente && illuminazione > 0.4) return 'ultimo quarto';
  return 'calante';
}

function jdDaUtc(ms) {
  return ms / 86400000 + 2440587.5;
}

function soleNoaa(jd) {
  const T = (jd - 2451545) / 36525;
  const L0 = rev(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = rev(357.52911 + T * (35999.05029 - 0.0001537 * T));
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD;
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T)
    + Math.sin(3 * Mr) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const secondi = 21.448 - T * (46.815 + T * (0.00059 - T * 0.001813));
  const eps0 = 23 + (26 + secondi / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const dec = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) * DEG;
  const y = Math.tan((eps * RAD) / 2) ** 2;
  const L0r = L0 * RAD;
  const eqTime = 4 * DEG * (
    y * Math.sin(2 * L0r)
    - 2 * e * Math.sin(Mr)
    + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r)
    - 0.5 * y * y * Math.sin(4 * L0r)
    - 1.25 * e * e * Math.sin(2 * Mr)
  );
  return { dec, eqTime };
}

// Depressione dell'orizzonte, in gradi: circa 1,76 minuti d'arco per radice della quota in metri.
export function depressioneOrizzonte(quotaM) {
  if (!quotaM || quotaM <= 0) return 0;
  return (1.76 * Math.sqrt(quotaM)) / 60;
}

function minutiEvento(anno, mese, giorno, luogo, zenith) {
  const mezzogiornoUtc = Date.UTC(anno, mese - 1, giorno, 12, 0, 0);
  const sole = soleNoaa(jdDaUtc(mezzogiornoUtc));
  const lat = luogo.lat * RAD;
  const dec = sole.dec * RAD;
  const cosH = Math.cos(zenith * RAD) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec);
  if (cosH < -1) return { tipo: 'sempre_sopra', eqTime: sole.eqTime, dec: sole.dec };
  if (cosH > 1) return { tipo: 'sempre_sotto', eqTime: sole.eqTime, dec: sole.dec };
  const ha = Math.acos(cosH) * DEG;
  const noon = 720 - 4 * luogo.lon - sole.eqTime;
  return {
    tipo: 'ok',
    albaMin: noon - ha * 4,
    tramontoMin: noon + ha * 4,
    mezzogiornoMin: noon,
    eqTime: sole.eqTime,
    dec: sole.dec,
  };
}

function dataDaMinutiUtc(anno, mese, giorno, minuti) {
  const base = Date.UTC(anno, mese - 1, giorno, 0, 0, 0);
  return new Date(base + minuti * 60000);
}

export function eventiSole(anno, mese, giorno, luogo) {
  const dip = depressioneOrizzonte(luogo.quota_m);
  const alba = minutiEvento(anno, mese, giorno, luogo, 90.833 + dip);
  const civile = minutiEvento(anno, mese, giorno, luogo, 96 + dip);
  const nautico = minutiEvento(anno, mese, giorno, luogo, 102 + dip);
  const astronomico = minutiEvento(anno, mese, giorno, luogo, 108 + dip);
  if (alba.tipo !== 'ok') {
    return { tipo: alba.tipo, dec: alba.dec };
  }
  const out = {
    tipo: 'ok',
    alba: dataDaMinutiUtc(anno, mese, giorno, alba.albaMin),
    tramonto: dataDaMinutiUtc(anno, mese, giorno, alba.tramontoMin),
    mezzogiorno: dataDaMinutiUtc(anno, mese, giorno, alba.mezzogiornoMin),
    durataOre: (alba.tramontoMin - alba.albaMin) / 60,
    dec: alba.dec,
  };
  if (civile.tipo === 'ok') {
    out.crepuscoloCivileMattina = dataDaMinutiUtc(anno, mese, giorno, civile.albaMin);
    out.crepuscoloCivileSera = dataDaMinutiUtc(anno, mese, giorno, civile.tramontoMin);
  }
  if (nautico.tipo === 'ok') {
    out.crepuscoloNauticoMattina = dataDaMinutiUtc(anno, mese, giorno, nautico.albaMin);
    out.crepuscoloNauticoSera = dataDaMinutiUtc(anno, mese, giorno, nautico.tramontoMin);
  }
  if (astronomico.tipo === 'ok') {
    out.buioAstronomicoMattina = dataDaMinutiUtc(anno, mese, giorno, astronomico.albaMin);
    out.buioAstronomicoSera = dataDaMinutiUtc(anno, mese, giorno, astronomico.tramontoMin);
  }
  return out;
}

export function partiRoma(data) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(data);
  const g = Object.fromEntries(f.filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]));
  return { anno: +g.year, mese: +g.month, giorno: +g.day, ora: +g.hour, minuto: +g.minute };
}

export function daOraRoma(iso) {
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return new Date(iso);
  const Y = +m[1];
  const M = +m[2];
  const D = +m[3];
  const h = +m[4];
  const min = +m[5];
  for (const off of [1, 2]) {
    const utc = new Date(Date.UTC(Y, M - 1, D, h - off, min));
    const p = partiRoma(utc);
    if (p.anno === Y && p.mese === M && p.giorno === D && p.ora === h && p.minuto === min) return utc;
  }
  return new Date(Date.UTC(Y, M - 1, D, h - 1, min));
}

export function soleDelGiorno(data, luogo) {
  const p = partiRoma(data);
  return eventiSole(p.anno, p.mese, p.giorno, luogo);
}

export function altezzaSole(data, luogo) {
  const s = posizioneSole(data);
  return altezzaAzimut(s.raOre, s.dec, data, luogo).altezza;
}

// Campiona la notte locale che inizia la sera di `data`.
export function notteLocale(data, luogo) {
  const p = partiRoma(data);
  const sera = eventiSole(p.anno, p.mese, p.giorno, luogo);
  const domani = new Date(Date.UTC(p.anno, p.mese - 1, p.giorno) + 86400000);
  const pd = partiRoma(new Date(domani.getTime() + 12 * 3600000));
  const mattina = eventiSole(pd.anno, pd.mese, pd.giorno, luogo);
  return { sera, mattina };
}

export function intervalloBuio(data, luogo) {
  const { sera, mattina } = notteLocale(data, luogo);
  if (!sera.buioAstronomicoSera || !mattina.buioAstronomicoMattina) return null;
  const inizio = sera.buioAstronomicoSera;
  const fine = mattina.buioAstronomicoMattina;
  if (fine <= inizio) return null;
  return { inizio, fine };
}

// Minuti in cui il sole è sotto i −18° e la Luna è sotto l'orizzonte oppure illuminata meno del 20%.
export function finestraProfonda(data, luogo, passoMin = 10) {
  const buio = intervalloBuio(data, luogo);
  if (!buio) return { buio: null, utile: null, lunaInvadente: false };
  const tenuti = [];
  for (let t = buio.inizio.getTime(); t <= buio.fine.getTime(); t += passoMin * 60000) {
    const istante = new Date(t);
    const luna = altezzaLunaTopocentrica(istante, luogo);
    const lunaFuori = luna.altezza < 0 || luna.illuminazione < 0.2;
    if (lunaFuori) tenuti.push(istante);
  }
  if (!tenuti.length) return { buio, utile: null, lunaInvadente: true };
  // spezza se c'è un buco (la Luna sorge a metà notte)
  const blocchi = [];
  let a = tenuti[0];
  let b = tenuti[0];
  for (let i = 1; i < tenuti.length; i++) {
    if (tenuti[i].getTime() - b.getTime() <= (passoMin + 1) * 60000) b = tenuti[i];
    else {
      blocchi.push({ inizio: a, fine: b });
      a = b = tenuti[i];
    }
  }
  blocchi.push({ inizio: a, fine: b });
  blocchi.sort((x, y) => (y.fine - y.inizio) - (x.fine - x.inizio));
  return { buio, utile: blocchi[0], blocchi, lunaInvadente: false };
}

export function airmass(altezzaGradi) {
  const z = (90 - altezzaGradi) * RAD;
  if (altezzaGradi <= 0) return null;
  return 1 / Math.cos(z);
}

export function puntoCardinale(az) {
  const nomi = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'];
  const i = Math.round(rev(az) / 45) % 8;
  return nomi[i];
}
