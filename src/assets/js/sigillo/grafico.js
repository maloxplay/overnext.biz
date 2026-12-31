import { fmt, oraIt, testoSicuro } from './comune.js';
import { daOraRoma } from './astro.js';

export function grafico(serie, { titolo, unita = '', altezza = 220 } = {}) {
  const punti = serie.flatMap((s) => s.punti.filter((p) => p.v != null && Number.isFinite(p.v)));
  if (punti.length < 2) return `<p>Non ci sono abbastanza punti per «${testoSicuro(titolo)}».</p>`;
  const ys = punti.map((p) => p.v);
  let min = Math.min(...ys);
  let max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.08;
  min -= pad;
  max += pad;
  const W = 640;
  const H = altezza;
  const L = 46;
  const R = 12;
  const T = 16;
  const B = 28;
  const t0 = Math.min(...punti.map((p) => +p.t));
  const t1 = Math.max(...punti.map((p) => +p.t));
  const x = (t) => L + ((+t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const linee = serie.map((s) => {
    const d = s.punti.filter((p) => p.v != null).map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const dash = s.tratteggio ? ' stroke-dasharray="6 4"' : '';
    return `<path d="${d}" fill="none" stroke="${s.colore}" stroke-width="2.2"${dash}><title>${testoSicuro(s.nome)}</title></path>`;
  }).join('');
  const griglia = [0, 0.5, 1].map((f) => {
    const v = min + (max - min) * (1 - f);
    const yy = T + f * (H - T - B);
    return `<line x1="${L}" y1="${yy}" x2="${W - R}" y2="${yy}" stroke="rgba(233,242,236,.18)"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end" fill="#c6d3ca" font-size="12">${fmt(v, 0)}</text>`;
  }).join('');
  const etichettaAsse = (t) => {
    const d = new Date(t);
    if (t1 - t0 > 36 * 3600000) {
      return new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit' }).format(d);
    }
    return oraIt(d);
  };
  const asse = `<text x="${L}" y="${H - 6}" fill="#c6d3ca" font-size="12">${etichettaAsse(t0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" fill="#c6d3ca" font-size="12">${etichettaAsse(t1)}</text>`;
  const legenda = serie.map((s, i) => `<text x="${L + i * 160}" y="12" fill="${s.colore}" font-size="13">${testoSicuro(s.nome)}</text>`).join('');
  return `<figure class="grafico"><figcaption>${testoSicuro(titolo)}${unita ? ` (${testoSicuro(unita)})` : ''}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${testoSicuro(titolo)}">
    <title>${testoSicuro(titolo)}</title>${griglia}${linee}${asse}${legenda}</svg></figure>`;
}

export function serieOraria(modello, campo, da, a) {
  if (!modello?.time) return [];
  const out = [];
  for (let i = 0; i < modello.time.length; i++) {
    const t = daOraRoma(modello.time[i]);
    if (+t < da || +t > a) continue;
    const v = modello[campo]?.[i];
    out.push({ t, v: typeof v === 'number' ? v : null });
  }
  return out;
}
