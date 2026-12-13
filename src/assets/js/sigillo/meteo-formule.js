// Formule meteorologiche usate dalla pagina Sigillo Meteo Space. Funzioni pure, senza DOM: le prova strumenti/sigillo-stazione.test.mjs.
// Ogni formula dice da dove arriva; i numeri vengono sempre dalla stazione, mai inventati.

export const SIGLE_VENTO = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];

// La consolle scrive da dove arriva il vento. Restituisce i gradi dal Nord in senso orario, o null se la sigla non è nota.
export function gradiDaSigla(sigla) {
  const i = SIGLE_VENTO.indexOf(String(sigla ?? '').trim().toUpperCase());
  return i < 0 ? null : i * 22.5;
}

// Scala Beaufort in km/h (Royal Meteorological Society). Il limite alto di ogni forza è escluso.
const BEAUFORT = [
  [1, 'calma'], [6, 'bava di vento'], [12, 'brezza leggera'], [20, 'brezza tesa'], [29, 'vento moderato'], [39, 'vento teso'],
  [50, 'vento fresco'], [62, 'vento forte'], [75, 'burrasca'], [89, 'burrasca forte'], [103, 'tempesta'], [118, 'tempesta violenta'],
];
export function beaufort(kmh) {
  if (typeof kmh !== 'number' || !Number.isFinite(kmh) || kmh < 0) return null;
  const i = BEAUFORT.findIndex(([limite]) => kmh < limite);
  return i < 0 ? { forza: 12, nome: 'uragano' } : { forza: i, nome: BEAUFORT[i][1] };
}
export const TABELLA_BEAUFORT = [
  [0, 'calma', '< 1'], [1, 'bava di vento', '1–5'], [2, 'brezza leggera', '6–11'], [3, 'brezza tesa', '12–19'], [4, 'vento moderato', '20–28'],
  [5, 'vento teso', '29–38'], [6, 'vento fresco', '39–49'], [7, 'vento forte', '50–61'], [8, 'burrasca', '62–74'], [9, 'burrasca forte', '75–88'],
  [10, 'tempesta', '89–102'], [11, 'tempesta violenta', '103–117'], [12, 'uragano', '≥ 118'],
];

// Riduzione al livello del mare: p0 = p · (1 − 0,0065·h / (T + 0,0065·h + 273,15))^(−5,257). p in hPa, h in m, T in °C.
export function riduzioneAlMare(p, t, h) {
  const g = 0.0065 * h;
  return p * Math.pow(1 - g / (t + g + 273.15), -5.257);
}

// Wind chill NWS 2001 in °C e km/h. Vale solo con T ≤ 10 °C e vento > 4,8 km/h: fuori da lì restituisce null.
export function windChillC(t, vkmh) {
  if (!(t <= 10) || !(vkmh > 4.8)) return null;
  const v = Math.pow(vkmh, 0.16);
  return 13.12 + 0.6215 * t - 11.37 * v + 0.3965 * t * v;
}

// Indice di calore NWS (regressione di Rothfusz con le correzioni ufficiali). Il calcolo è in °F come nella fonte; qui entra e esce °C.
export const SOGLIA_CALORE_C = (80 - 32) * 5 / 9; // 80 °F = 26,67 °C
export function indiceCaloreC(tc, ur) {
  const T = tc * 9 / 5 + 32;
  const RH = ur;
  const semplice = 0.5 * (T + 61 + (T - 68) * 1.2 + RH * 0.094);
  let hi = semplice;
  if ((semplice + T) / 2 >= 80) {
    hi = -42.379 + 2.04901523 * T + 10.14333127 * RH - 0.22475541 * T * RH - 0.00683783 * T * T - 0.05481717 * RH * RH +
      0.00122874 * T * T * RH + 0.00085282 * T * RH * RH - 0.00000199 * T * T * RH * RH;
    if (RH < 13 && T >= 80 && T <= 112) hi -= ((13 - RH) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    else if (RH > 85 && T >= 80 && T <= 87) hi += ((RH - 85) / 10) * ((87 - T) / 5);
  }
  return (hi - 32) * 5 / 9;
}

// Temperatura a un'altra quota con il gradiente dell'atmosfera standard, 6,5 K per chilometro. È una stima teorica, non una misura.
export function temperaturaInQuota(t, quotaDa, quotaA) {
  return t - 0.0065 * (quotaA - quotaDa);
}
