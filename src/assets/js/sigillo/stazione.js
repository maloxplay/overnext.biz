// Mini stazione meteo in SVG: termometro, rosa dei venti, barometro, umidità, pluviometro e sole.
// Ogni strumento legge il suo gruppo di dati (sensori esterni o pressione) e ne rispetta l'ora:
// dato fresco = colori pieni; dato vecchio = strumento spento con l'ora dell'ultima lettura; dato assente = "n.d.".
// Nessun valore viene stimato o riempito: se la stazione non lo manda, lo strumento resta vuoto.
import { fmt, testoSicuro } from './comune.js';
import { SOGLIA_MIN } from './live.js';
import { beaufort, gradiDaSigla } from './meteo-formule.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r2 = (n) => Math.round(n * 100) / 100;
const punto = (cx, cy, r, gradiDaNord) => {
  const a = (gradiDaNord * Math.PI) / 180;
  return [r2(cx + r * Math.sin(a)), r2(cy - r * Math.cos(a))];
};
const segno = (n, dec = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), dec);

// Stato di uno strumento: "fresco", "vecchio" o "mancante".
export function statoStrumento(dati, st, gruppo) {
  const parte = dati?.[gruppo];
  const s = st?.[gruppo];
  if (!parte || !s) return 'mancante';
  if (gruppo === 'esterni' && dati.sensori_esterni === false) return 'vecchio';
  return s.fresco ? 'fresco' : 'vecchio';
}

function chip(stato, s, gruppo, dati) {
  if (stato === 'mancante') return '<span class="chip chip-mancante">nessun dato valido</span>';
  if (stato === 'fresco') return '<span class="chip chip-ok"><time datetime="' + testoSicuro(s.t) + '">alle ' + s.ora + '</time> · ' + testoSicuro(s.testo) + '</span>';
  const motivo = gruppo === 'esterni' && dati.sensori_esterni === false ? 'sensori esterni non ricevuti' : 'non aggiornato';
  return '<span class="chip chip-vecchio"><b>' + motivo + '</b> · ultimo dato alle <time datetime="' + testoSicuro(s.t) + '">' + s.ora + ' del ' + s.giorno + '</time></span>';
}

function tessera(id, titolo, gruppo, dati, st, ariaLabel, svg, testo) {
  const stato = statoStrumento(dati, st, gruppo);
  const s = st?.[gruppo];
  const corpo = stato === 'mancante'
    ? '<p class="nd" role="img" aria-label="' + testoSicuro(titolo) + ': dato non disponibile">n.d.</p>'
    : '<svg class="sv" viewBox="0 0 280 180" role="img" aria-label="' + testoSicuro(ariaLabel) + '" focusable="false">' + svg + '</svg>';
  const sotto = stato === 'mancante' ? '' : '<p class="strumento-testo">' + testo + '</p>';
  return '<section class="strumento" data-strumento="' + id + '" data-stato="' + stato + '"><header><h3>' + titolo + '</h3>' + chip(stato, s, gruppo, dati) + '</header><div class="strumento-corpo">' + corpo + '</div>' + sotto + '</section>';
}

// ---- Termometro: scala fissa da −15 a +40 °C
function termometro(e) {
  const t = num(e.temperatura_c);
  if (t == null) return null;
  const Y0 = 14; const Y1 = 140; const MIN = -15; const MAX = 40;
  const y = (v) => r2(Y1 - ((clamp(v, MIN, MAX) - MIN) / (MAX - MIN)) * (Y1 - Y0));
  let tacche = '';
  for (let v = MIN; v <= MAX; v += 5) {
    const lungo = v % 10 === 0;
    tacche += '<line class="sv-tacca' + (v === 0 ? ' sv-zero' : '') + '" x1="62" x2="' + (lungo ? 72 : 67) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>';
    if (lungo) tacche += '<text class="sv-num" x="78" y="' + r2(y(v) + 3.5) + '">' + (v < 0 ? '−' + Math.abs(v) : v) + '</text>';
  }
  const colore = t <= 0 ? 'sv-freddo' : t >= 25 ? 'sv-caldo' : 'sv-mite';
  const marche = (v, classe) => (num(v) == null ? '' : '<line class="sv-marca ' + classe + '" x1="36" x2="45" y1="' + y(v) + '" y2="' + y(v) + '"/>');
  const rug = num(e.punto_rugiada_c);
  const rugiada = rug == null ? '' : '<path class="sv-rugiada" d="M58 ' + (y(rug) - 4) + ' L66 ' + y(rug) + ' L58 ' + (y(rug) + 4) + ' Z" transform="translate(-4 0)"/>';
  const fuori = t < MIN || t > MAX ? '<text class="sv-num" x="110" y="120">fuori scala</text>' : '';
  const svg = '<rect class="sv-tubo" x="44" y="8" width="14" height="140" rx="7"/><circle class="sv-tubo" cx="51" cy="158" r="15"/>' +
    '<rect class="sv-liquido ' + colore + '" x="48" y="' + y(t) + '" width="6" height="' + r2(150 - y(t)) + '" rx="3"/><circle class="sv-liquido ' + colore + '" cx="51" cy="158" r="11"/>' +
    tacche + marche(e.consolle_temperatura_min_c, 'sv-min') + marche(e.consolle_temperatura_max_c, 'sv-max') + rugiada +
    '<text class="sv-grande" x="112" y="84">' + fmt(t) + '</text><text class="sv-unita" x="112" y="104">°C</text>' + fuori;
  const pezzi = [];
  if (rug != null) pezzi.push('<span class="k k-rug">punto di rugiada ' + fmt(rug) + ' °C</span>');
  if (num(e.consolle_temperatura_min_c) != null) pezzi.push('<span class="k k-min">minima di oggi ' + fmt(e.consolle_temperatura_min_c) + ' °C</span>');
  if (num(e.consolle_temperatura_max_c) != null) pezzi.push('<span class="k k-max">massima di oggi ' + fmt(e.consolle_temperatura_max_c) + ' °C</span>');
  return { aria: 'Termometro: ' + fmt(t) + ' °C su una scala da −15 a +40 °C', svg, testo: pezzi.join(' · ') };
}

// ---- Rosa dei venti: la freccia parte dal punto da cui arriva il vento
function vento(e) {
  const v = num(e.vento_kmh);
  if (v == null) return null;
  const gradi = gradiDaSigla(e.vento_direzione);
  const cx = 90; const cy = 90; const R = 60;
  let tacche = '';
  for (let i = 0; i < 16; i++) {
    const g = i * 22.5;
    const [x1, y1] = punto(cx, cy, R, g);
    const [x2, y2] = punto(cx, cy, R - (i % 4 === 0 ? 10 : i % 2 === 0 ? 7 : 4), g);
    tacche += '<line class="sv-tacca" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
  }
  const lettere = [['N', 0], ['E', 90], ['S', 180], ['O', 270]].map(([l, g]) => {
    const [x, y] = punto(cx, cy, R + 13, g);
    return '<text class="sv-cardinale' + (l === 'N' ? ' sv-nord' : '') + '" x="' + x + '" y="' + r2(y + 4) + '">' + l + '</text>';
  }).join('');
  const calmo = v < 1;
  let freccia = '';
  if (gradi != null) {
    const [ox, oy] = punto(cx, cy, 46, gradi); // origine del vento
    const [hx, hy] = punto(cx, cy, 30, gradi + 180); // punta: dove va
    const [b1x, b1y] = punto(hx, hy, 11, gradi + 180 - 150);
    const [b2x, b2y] = punto(hx, hy, 11, gradi + 180 + 150);
    freccia = '<g class="sv-freccia' + (calmo ? ' sv-calma' : '') + '"><line x1="' + ox + '" y1="' + oy + '" x2="' + hx + '" y2="' + hy + '"/><polygon points="' + hx + ',' + hy + ' ' + b1x + ',' + b1y + ' ' + b2x + ',' + b2y + '"/><circle cx="' + ox + '" cy="' + oy + '" r="4"/></g>';
  }
  const b = beaufort(v);
  const svg = '<circle class="sv-tubo" cx="' + cx + '" cy="' + cy + '" r="' + R + '"/>' + tacche + lettere + freccia + '<circle class="sv-mozzo" cx="' + cx + '" cy="' + cy + '" r="3.5"/>' +
    '<text class="sv-grande" x="176" y="78">' + fmt(v) + '</text><text class="sv-unita" x="176" y="98">km/h</text>' +
    '<text class="sv-etichetta" x="176" y="124">' + (gradi == null ? 'direzione n.d.' : calmo ? 'calma · ultima direzione ' + testoSicuro(e.vento_direzione) : 'da ' + testoSicuro(e.vento_direzione)) + '</text>' +
    '<text class="sv-etichetta" x="176" y="140">Beaufort ' + b.forza + '</text>';
  const pezzi = [];
  if (num(e.vento_media_10min_kmh) != null) pezzi.push('media 10 min ' + fmt(e.vento_media_10min_kmh) + ' km/h');
  if (num(e.raffica_max_giorno_kmh) != null) pezzi.push('raffica massima di oggi ' + fmt(e.raffica_max_giorno_kmh) + ' km/h');
  pezzi.push(b.nome);
  return { aria: 'Rosa dei venti: ' + fmt(v) + ' km/h' + (gradi == null ? ', direzione non disponibile' : ', da ' + e.vento_direzione) + ', forza Beaufort ' + b.forza, svg, testo: pezzi.join(' · ') };
}

// ---- Barometro: scala 980–1040 hPa sulla pressione ridotta al mare; se manca, sulla pressione di stazione non si disegna nulla
function barometro(p) {
  const v = num(p.pressione_slm_hpa);
  if (v == null) return null;
  const MIN = 980; const MAX = 1040; const cx = 140; const cy = 140; const R = 100;
  const ang = (x) => 180 - ((clamp(x, MIN, MAX) - MIN) / (MAX - MIN)) * 180; // 180° a sinistra, 0° a destra
  const pt = (x, r) => { const a = (ang(x) * Math.PI) / 180; return [r2(cx + r * Math.cos(a)), r2(cy - r * Math.sin(a))]; };
  const [sx, sy] = pt(MIN, R); const [ex, ey] = pt(v, R); const [fx, fy] = pt(MAX, R);
  let tacche = '';
  for (let x = MIN; x <= MAX; x += 10) {
    const [x1, y1] = pt(x, R + 6); const [x2, y2] = pt(x, R + (x % 20 === 0 ? 14 : 10));
    tacche += '<line class="sv-tacca" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
    if (x % 20 === 0) { const [tx, ty] = pt(x, R - 20); tacche += '<text class="sv-num" x="' + tx + '" y="' + r2(ty + 3.5) + '">' + x + '</text>'; }
  }
  const [nx, ny] = pt(v, R - 8);
  const svg = '<path class="sv-arco" d="M' + sx + ' ' + sy + ' A' + R + ' ' + R + ' 0 0 1 ' + fx + ' ' + fy + '"/>' +
    '<path class="sv-arco sv-arco-val" d="M' + sx + ' ' + sy + ' A' + R + ' ' + R + ' 0 0 1 ' + ex + ' ' + ey + '"/>' + tacche +
    '<line class="sv-ago" x1="' + cx + '" y1="' + cy + '" x2="' + nx + '" y2="' + ny + '"/><circle class="sv-mozzo" cx="' + cx + '" cy="' + cy + '" r="5"/>' +
    '<text class="sv-grande sv-centro" x="140" y="174">' + fmt(v) + '</text><text class="sv-unita" x="212" y="174">hPa</text>';
  const pezzi = ['ridotta al livello del mare'];
  const tr = num(p.pressione_tendenza_3h_hpa);
  if (tr != null) {
    const parole = { in_aumento: 'in aumento', in_calo: 'in calo', stabile: 'stabile' };
    pezzi.push('<span class="k k-tend">' + (tr > 0 ? '▲' : tr < 0 ? '▼' : '►') + ' ' + segno(tr) + ' hPa in 3 ore' + (parole[p.pressione_tendenza] ? ', ' + parole[p.pressione_tendenza] : '') + '</span>');
  }
  if (num(p.pressione_stazione_hpa) != null) pezzi.push('a 490 m: ' + fmt(p.pressione_stazione_hpa) + ' hPa');
  if (v < MIN || v > MAX) pezzi.push('oltre la scala 980–1040 hPa');
  return { aria: 'Barometro: ' + fmt(v) + ' hPa ridotti al livello del mare' + (tr != null ? ', variazione nelle ultime 3 ore ' + segno(tr) + ' hPa' : ''), svg, testo: pezzi.join(' · ') };
}

// ---- Umidità: anello 0–100 %, con punto di rugiada e scarto T−Td
function umidita(e) {
  const u = num(e.umidita_pct);
  if (u == null) return null;
  const r = 56; const c = r2(2 * Math.PI * r); const lung = r2((clamp(u, 0, 100) / 100) * c);
  const t = num(e.temperatura_c); const td = num(e.punto_rugiada_c);
  const scarto = t != null && td != null ? t - td : null;
  const svg = '<circle class="sv-anello" cx="80" cy="90" r="' + r + '"/><circle class="sv-anello sv-anello-val" cx="80" cy="90" r="' + r + '" stroke-dasharray="' + lung + ' ' + c + '" transform="rotate(-90 80 90)"/>' +
    '<text class="sv-grande sv-centro" x="80" y="100">' + fmt(u, 0) + '</text><text class="sv-unita sv-centro-u" x="80" y="120">% UR</text>' +
    (td != null ? '<text class="sv-etichetta" x="164" y="62">punto di rugiada</text><text class="sv-medio" x="164" y="86">' + fmt(td) + ' °C</text>' : '') +
    (scarto != null ? '<text class="sv-etichetta" x="164" y="116">scarto T − Td</text><text class="sv-medio" x="164" y="140">' + fmt(scarto) + ' °C</text>' : '');
  return { aria: 'Umidità relativa ' + fmt(u, 0) + '%' + (td != null ? ', punto di rugiada ' + fmt(td) + ' °C' : '') + (scarto != null ? ', scarto tra temperatura e punto di rugiada ' + fmt(scarto) + ' °C' : ''), svg, testo: 'Più lo scarto è piccolo, più l’aria è vicina alla saturazione.' };
}

// ---- Pluviometro: provetta con scala che cresce a gradini di 10 mm
function pioggia(e) {
  const mm = num(e.pioggia_giorno_mm);
  if (mm == null) return null;
  const M = Math.max(10, Math.ceil(mm / 10) * 10);
  const H = 140; const Y1 = 154;
  const h = r2(clamp(mm / M, 0, 1) * H);
  let tacche = '';
  for (let v = 0; v <= M; v += M / 5) {
    const y = r2(Y1 - (v / M) * H);
    tacche += '<line class="sv-tacca" x1="86" x2="94" y1="' + y + '" y2="' + y + '"/><text class="sv-num" x="99" y="' + r2(y + 3.5) + '">' + fmt(v, 0) + '</text>';
  }
  const inten = num(e.pioggia_intensita_mmh);
  const goccia = inten > 0 ? '<path class="sv-goccia" d="M214 30 C214 30 204 44 204 51 A10 10 0 0 0 224 51 C224 44 214 30 214 30 Z"/>' : '';
  const svg = '<rect class="sv-tubo" x="40" y="10" width="46" height="144" rx="7"/>' + (h > 0 ? '<rect class="sv-acqua" x="42" y="' + r2(Y1 - h) + '" width="42" height="' + h + '" rx="4"/>' : '') + tacche +
    '<text class="sv-etichetta" x="150" y="80">oggi, dalla mezzanotte</text><text class="sv-grande" x="150" y="112">' + fmt(mm) + '</text><text class="sv-unita" x="150" y="134">mm' + (mm === 0 ? ' · asciutto' : '') + '</text>' + goccia;
  const pezzi = [];
  if (inten != null) pezzi.push(inten > 0 ? 'adesso piove a ' + fmt(inten) + ' mm/h' : 'adesso non piove (0,0 mm/h)');
  pezzi.push('1 mm = 1 litro per metro quadrato');
  return { aria: 'Pluviometro: ' + fmt(mm) + ' mm di pioggia da mezzanotte' + (inten != null ? ', intensità ' + fmt(inten) + ' mm/h' : ''), svg, testo: pezzi.join(' · ') };
}

// ---- Sole: radiazione 0–1200 W/m²
function sole(e) {
  const w = num(e.radiazione_wm2);
  if (w == null) return null;
  const MAX = 1200; const f = clamp(w / MAX, 0, 1);
  const cx = 70; const cy = 128; let raggi = '';
  for (let i = 0; i < 9; i++) {
    const g = 270 + i * 22.5; // gradi dal Nord: da ovest (270) passando da nord (360) fino a est (450)
    const [x1, y1] = punto(cx, cy, 42, g);
    const [x2, y2] = punto(cx, cy, 42 + 6 + 20 * f, g);
    raggi += '<line class="sv-raggio" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
  }
  const barra = r2(f * 110);
  const svg = '<line class="sv-orizzonte" x1="14" x2="130" y1="' + cy + '" y2="' + cy + '"/>' +
    '<g class="sv-sole' + (w <= 0 ? ' sv-spento' : '') + '" style="opacity:' + r2(w <= 0 ? 1 : 0.35 + 0.65 * f) + '">' + raggi + '<path d="M' + (cx - 32) + ' ' + cy + ' A32 32 0 0 1 ' + (cx + 32) + ' ' + cy + ' Z"/></g>' +
    '<text class="sv-grande" x="150" y="62">' + fmt(w, 0) + '</text><text class="sv-unita" x="150" y="82">W/m²</text>' +
    '<rect class="sv-barra" x="150" y="100" width="110" height="10" rx="5"/>' + (barra > 0 ? '<rect class="sv-barra-val" x="150" y="100" width="' + barra + '" height="10" rx="5"/>' : '') +
    '<text class="sv-num" x="150" y="128">0</text><text class="sv-num sv-fine" x="260" y="128">1200</text>';
  const pezzi = [];
  if (num(e.evapotraspirazione_giorno_mm) != null) pezzi.push('evapotraspirazione di oggi ' + fmt(e.evapotraspirazione_giorno_mm) + ' mm');
  return { aria: 'Radiazione solare: ' + fmt(w, 0) + ' W/m² su una scala da 0 a 1200', svg, testo: pezzi.join(' · ') || 'Radiazione solare misurata dal sensore della stazione.' };
}

const STRUMENTI = [
  ['temperatura', 'Temperatura', 'esterni', termometro, 'e'],
  ['vento', 'Vento', 'esterni', vento, 'e'],
  ['pressione', 'Pressione', 'pressione', barometro, 'p'],
  ['umidita', 'Umidità', 'esterni', umidita, 'e'],
  ['pioggia', 'Pioggia', 'esterni', pioggia, 'e'],
  ['sole', 'Sole', 'esterni', sole, 'e'],
];

export function htmlStazione(dati, st) {
  if (!dati) return '';
  return STRUMENTI.map(([id, titolo, gruppo, fn]) => {
    const parte = dati[gruppo];
    const r = parte ? fn(parte) : null;
    if (!r) return tessera(id, titolo, gruppo, { ...dati, [gruppo]: null }, st, '', '', '');
    return tessera(id, titolo, gruppo, dati, st, r.aria, r.svg, r.testo);
  }).join('');
}

export { SOGLIA_MIN };
