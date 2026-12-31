import { caricaAlbaTramonto, caricaGiornalieri, caricaIndiceArchivio } from './archivio-csv.js';
import { grafico } from './grafico.js';
import { avviaCuriosita, fmt, prefisso, testoSicuro } from './comune.js';

function punti(giorni, campo) {
  return giorni
    .filter((g) => typeof g[campo] === 'number')
    .map((g) => ({ t: new Date(g.data + 'T12:00:00'), v: g[campo] }));
}

function disegna(giorni, sole) {
  const box = document.querySelector('#grafici-archivio');
  const serie = [
    ['t_max_c', 'Temperatura massima', '°C', '#ff4600'],
    ['t_min_c', 'Temperatura minima', '°C', '#7eb6ff'],
    ['t_media_c', 'Temperatura media', '°C', '#c6ff00'],
    ['pioggia_mm', 'Pioggia', 'mm', '#7db1ff'],
  ];
  box.innerHTML = serie.map(([c, titolo, unita, colore]) => {
    const p = punti(giorni, c);
    if (p.length < 2) return `<p>${testoSicuro(titolo)}: servono almeno due giorni. Ora ce n'è ${p.length}.</p>`;
    return grafico([{ nome: titolo, colore, punti: p }], { titolo, unita });
  }).join('');

  const corpo = giorni.map((g) => `<tr>
    <td><a href="/sigillo/archivio/${testoSicuro(g.data)}/">${testoSicuro(g.data)}</a></td>
    <td>${g.t_media_c == null ? '' : fmt(g.t_media_c)}</td>
    <td>${g.t_min_c == null ? '' : fmt(g.t_min_c)}</td>
    <td>${g.t_max_c == null ? '' : fmt(g.t_max_c)}</td>
    <td>${g.umidita_pct == null ? '' : fmt(g.umidita_pct, 0)}</td>
    <td>${g.pioggia_mm == null ? '' : fmt(g.pioggia_mm)}</td>
    <td>${g.vento_kmh == null ? '' : fmt(g.vento_kmh)}</td>
    <td>${g.raffica_kmh == null ? '' : fmt(g.raffica_kmh)}</td>
    <td>${testoSicuro(g.dir_dominante || '')}</td>
  </tr>`).join('');
  document.querySelector('#giorni').innerHTML = `<div class="tabella-wrap"><table><caption>Report giornalieri del mese</caption><thead><tr><th>Giorno</th><th>T media</th><th>T min</th><th>T max</th><th>UR %</th><th>Pioggia mm</th><th>Vento</th><th>Raffica</th><th>Dir.</th></tr></thead><tbody>${corpo}</tbody></table></div>`;

  const soleMese = document.querySelector('#sole-mese');
  if (!sole.length) soleMese.innerHTML = '<p>Nessuna lettura di alba o tramonto in questo mese.</p>';
  else {
    const rs = sole.map((r) => `<tr><td>${testoSicuro(r.tipo)}</td><td>${testoSicuro(r.t)}</td><td>${r.temperatura_c == null ? '' : fmt(r.temperatura_c)}</td><td>${r.umidita_pct == null ? '' : fmt(r.umidita_pct, 0)}</td><td>${r.pressione_stazione_hpa == null ? '' : fmt(r.pressione_stazione_hpa)}</td></tr>`).join('');
    soleMese.innerHTML = `<div class="tabella-wrap"><table><caption>Alba e tramonto del mese</caption><thead><tr><th>Evento</th><th>Ora</th><th>°C</th><th>UR %</th><th>hPa</th></tr></thead><tbody>${rs}</tbody></table></div>`;
  }

  const pioggia = giorni.map((g) => g.pioggia_mm).filter((v) => typeof v === 'number');
  document.querySelector('#mese').textContent = giorni.length
    ? `Giorni con report: ${giorni.length}. Pioggia sommata dai totali giornalieri pubblicati: ${pioggia.length ? fmt(pioggia.reduce((s, v) => s + v, 0)) + ' mm' : 'n.d.'}.`
    : 'Questo mese non ha report.';
}

const indice = await caricaIndiceArchivio();
const select = document.querySelector('#mese-scelto');
const mesi = indice.giornalieri?.mesi || [];
const tuttiGiorni = await caricaGiornalieri();
const tuttoSole = await caricaAlbaTramonto();
if (!mesi.length) {
  document.querySelector('#grafici-archivio').textContent = 'L’archivio non ha ancora un mese.';
} else {
  select.innerHTML = mesi.map((m) => `<option value="${testoSicuro(m)}">${testoSicuro(m)}</option>`).join('');
  select.value = mesi[mesi.length - 1];
  const carica = async () => {
    const [anno, mese] = select.value.split('/');
    const pref = `${anno}-${mese}`;
    const giorni = tuttiGiorni.filter((g) => g.data.startsWith(pref));
    const sole = tuttoSole.filter((r) => (r.t || '').startsWith(pref));
    const base = prefisso();
    document.querySelector('#csv').innerHTML = `<a href="${base}data/sigillo/giornalieri/${anno}/${mese}.csv">CSV dei report giornalieri</a>` +
      (sole.length ? ` · <a href="${base}data/sigillo/alba-tramonto/${anno}/${mese}.csv">CSV alba e tramonto</a>` : '');
    disegna(giorni, sole);
  };
  select.addEventListener('change', carica);
  await carica();
}

avviaCuriosita();
