// Righe "adesso" delle schede di curiosità: la formula resta scritta nella pagina, qui si applica ai numeri veri della stazione.
// Se un dato non è fresco la riga non compare: meglio nessun calcolo che un calcolo su un numero vecchio.
import { LUOGO } from './luogo.js';
import { fmt, rugiadaMagnus } from './comune.js';
import { beaufort, indiceCaloreC, riduzioneAlMare, SOGLIA_CALORE_C, temperaturaInQuota, windChillC } from './meteo-formule.js';

const QUOTA_VETTA_M = 1566; // Monte Cucco, Wikipedia
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function freschi(dati, st) {
  const e = st?.esterni?.fresco && dati?.sensori_esterni !== false ? dati.esterni : null;
  const p = st?.pressione?.fresco ? dati.pressione : null;
  return { e, p };
}

export function righeNerd(dati, st) {
  const { e, p } = freschi(dati, st);
  const out = {};
  const t = num(e?.temperatura_c);
  const ur = num(e?.umidita_pct);
  const v = num(e?.vento_kmh);

  if (p && t != null && num(p.pressione_stazione_hpa) != null) {
    const calc = riduzioneAlMare(p.pressione_stazione_hpa, t, LUOGO.quota_m);
    const cons = num(p.pressione_slm_hpa);
    out.riduzione = 'Con ' + fmt(p.pressione_stazione_hpa) + ' hPa misurati a ' + LUOGO.quota_m + ' m e ' + fmt(t) + ' °C, la formula dà ' + fmt(calc) + ' hPa.' +
      (cons != null ? ' La consolle segna ' + fmt(cons) + ' hPa: differenza ' + fmt(Math.abs(calc - cons)) + ' hPa.' : '');
  }
  if (t != null && ur != null) {
    const td = rugiadaMagnus(t, ur);
    const cons = num(e.punto_rugiada_c);
    out.rugiada = 'Con ' + fmt(t) + ' °C e ' + fmt(ur, 0) + '% di umidità, Magnus–Tetens dà un punto di rugiada di ' + fmt(td) + ' °C' +
      (cons != null ? '; la consolle segna ' + fmt(cons) + ' °C (differenza ' + fmt(Math.abs(td - cons)) + ' °C)' : '') + '. Lo scarto T − Td è ' + fmt(t - td) + ' °C.';
  }
  if (t != null && v != null) {
    const wc = windChillC(t, v);
    const cons = num(e.wind_chill_c);
    out.chill = wc == null
      ? 'Con ' + fmt(t) + ' °C e ' + fmt(v) + ' km/h, la formula non si applica (serve T ≤ 10 °C e vento > 4,8 km/h).' + (cons != null ? ' La consolle segna ' + fmt(cons) + ' °C.' : '')
      : 'Con ' + fmt(t) + ' °C e ' + fmt(v) + ' km/h, la formula dà ' + fmt(wc) + ' °C.' + (cons != null ? ' La consolle segna ' + fmt(cons) + ' °C.' : '');
  }
  if (t != null && ur != null) {
    const cons = num(e.indice_calore_c);
    out.calore = t < SOGLIA_CALORE_C
      ? 'Con ' + fmt(t) + ' °C siamo sotto i 26,7 °C (80 °F): l’indice di calore non ha senso.' + (cons != null ? ' La consolle segna ' + fmt(cons) + ' °C.' : '')
      : 'Con ' + fmt(t) + ' °C e ' + fmt(ur, 0) + '% di umidità, la formula dà ' + fmt(indiceCaloreC(t, ur)) + ' °C.' + (cons != null ? ' La consolle segna ' + fmt(cons) + ' °C.' : '');
  }
  if (v != null) {
    const b = beaufort(v);
    out.beaufort = fmt(v) + ' km/h: forza Beaufort ' + b.forza + ', ' + b.nome + '.';
  }
  if (t != null) {
    out.quota = 'A Sigillo ci sono ' + fmt(t) + ' °C: a ' + fmt(QUOTA_VETTA_M, 0).replace('.', ' ') + ' m, con il gradiente standard, sarebbero circa ' + fmt(temperaturaInQuota(t, LUOGO.quota_m, QUOTA_VETTA_M)) + ' °C. È un calcolo teorico, non una misura: l’aria vera, d’inverno, può fare di testa sua.';
  }
  return out;
}

export function riempiNerd(dati, st) {
  const righe = righeNerd(dati, st);
  for (const nodo of document.querySelectorAll('[data-nerd]')) {
    const testo = righe[nodo.dataset.nerd];
    nodo.hidden = !testo;
    nodo.textContent = testo || '';
  }
}
