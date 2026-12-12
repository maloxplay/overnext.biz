import { grafico } from './grafico.js';
import { avviaCuriosita, fmt, leggiJson, prefisso, testoSicuro } from './comune.js';

function punti(letture, campo) {
  return letture
    .filter((l) => typeof l[campo] === 'number')
    .map((l) => ({ t: new Date(l.t), v: l[campo] }));
}

function disegna(archivio) {
  const L = archivio.letture || [];
  const box = document.querySelector('#grafici-archivio');
  const serie = [
    ['temperatura_c', 'Temperatura dei campioni', '°C', '#7eb6ff'],
    ['pressione_stazione_hpa', 'Pressione in quota', 'hPa', '#ff4600'],
    ['umidita_pct', 'Umidità', '%', '#c6ff00'],
    ['vento_kmh', 'Vento', 'km/h', '#ff4ad8'],
    ['radiazione_wm2', 'Radiazione', 'W/m²', '#ffffff'],
  ];
  box.innerHTML = serie.map(([c, titolo, unita, colore]) => {
    const p = punti(L, c);
    if (p.length < 2) return `<p>${testoSicuro(titolo)}: servono almeno due campioni. Ora ce n'è ${p.length}.</p>`;
    return grafico([{ nome: titolo, colore, punti: p }], { titolo, unita });
  }).join('');

  const giorni = Object.entries(archivio.giorni || {});
  const corpo = giorni.map(([data, g]) => `<tr>
    <td>${testoSicuro(data)}</td><td>${g.n}</td>
    <td>${g.temperatura_c ? `${fmt(g.temperatura_c.min)} / ${fmt(g.temperatura_c.media)} / ${fmt(g.temperatura_c.max)}` : '—'}</td>
    <td>${g.umidita_pct ? fmt(g.umidita_pct.media, 0) : '—'}</td>
    <td>${g.pressione_stazione_hpa ? `${fmt(g.pressione_stazione_hpa.min)} → ${fmt(g.pressione_stazione_hpa.max)}` : '—'}</td>
    <td>${g.pressione_tendenza_hpa == null ? '—' : fmt(g.pressione_tendenza_hpa)}</td>
    <td>${g.pioggia_mm == null ? '—' : fmt(g.pioggia_mm)}</td>
    <td>${g.vento_kmh ? fmt(g.vento_kmh.media) : '—'}</td>
  </tr>`).join('');
  document.querySelector('#giorni').innerHTML = `<div class="tabella-wrap"><table><caption>Riepilogo dei giorni presenti in questo file</caption><thead><tr><th>Giorno</th><th>Campioni</th><th>Temperatura min/media/max</th><th>Umidità media</th><th>Pressione min → max</th><th>Tendenza hPa</th><th>Pioggia mm</th><th>Vento medio</th></tr></thead><tbody>${corpo}</tbody></table></div>`;
  const m = archivio.mese_riepilogo || {};
  document.querySelector('#mese').textContent = m.n_giorni
    ? `Nel mese, sui giorni archiviati: temperatura ${m.temperatura_c ? `${fmt(m.temperatura_c.min)}…${fmt(m.temperatura_c.max)} °C, media delle medie ${fmt(m.temperatura_c.media)}` : 'non disponibile'}. Pioggia sommata dai massimi giornalieri: ${m.pioggia_mm == null ? '—' : fmt(m.pioggia_mm) + ' mm'}.`
    : 'Il riepilogo del mese è vuoto.';
}

const indice = await leggiJson('indice.json').catch(() => ({ mesi: [] }));
const select = document.querySelector('#mese-scelto');
const mesi = indice.mesi || [];
if (!mesi.length) {
  document.querySelector('#grafici-archivio').textContent = 'L’archivio non ha ancora un mese.';
} else {
  select.innerHTML = mesi.map((m) => `<option value="${testoSicuro(m)}">${testoSicuro(m)}</option>`).join('');
  select.value = mesi[mesi.length - 1];
  const carica = async () => {
    const archivio = await leggiJson(`${select.value}.json`);
    const [anno, mese] = select.value.split('/');
    const base = prefisso();
    document.querySelector('#csv').innerHTML = `<a href="${base}data/sigillo/${anno}/${mese}.csv">CSV dei campioni</a> · <a href="${base}data/sigillo/${anno}/${mese}-giorni.csv">CSV dei giorni</a>`;
    disegna(archivio);
  };
  select.addEventListener('change', carica);
  await carica();
}

avviaCuriosita();
