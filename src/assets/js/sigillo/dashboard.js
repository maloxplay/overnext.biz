import { altezzaLunaTopocentrica, nomeFase, puntoCardinale, soleDelGiorno } from './astro.js';
import { FONTI, LUOGO } from './luogo.js';
import { fmt, oraIt, testoSicuro } from './comune.js';
import { SOGLIA_MIN, leggiLive, stato } from './live.js';
import { htmlStazione } from './stazione.js';
import { riempiNerd } from './nerd.js';
import { aggiornaEsporta, avviaEsporta } from './esporta.js';
import { avviaZoom } from './lightbox.js';
import { avviaShare } from './share.js';

// Ogni voce: chiave, titolo, unità, decimali. I gruppi dicono da quale parte del file arrivano i numeri:
// "esterni" = sensori esterni della stazione (con la loro ora), "pressione" = barometro (con la sua ora).
const GRUPPI = [
  { id: 'aria', titolo: 'Aria', fonte: 'esterni', voci: [
    ['temperatura_c', 'Temperatura', '°C'],
    ['punto_rugiada_c', 'Punto di rugiada', '°C'],
    ['umidita_pct', 'Umidità', '%', 0],
    ['wind_chill_c', 'Wind chill', '°C'],
    ['indice_calore_c', 'Indice di calore', '°C'],
  ] },
  { id: 'pressione', titolo: 'Pressione', fonte: 'pressione', voci: [
    ['pressione_stazione_hpa', 'Pressione a 490 m', 'hPa'],
    ['pressione_slm_hpa', 'Pressione ridotta al mare', 'hPa'],
  ] },
  { id: 'vento', titolo: 'Vento', fonte: 'esterni', voci: [
    ['vento_kmh', 'Vento', 'km/h'],
    ['vento_media_10min_kmh', 'Media 10 minuti', 'km/h'],
    ['raffica_max_giorno_kmh', 'Raffica massima di oggi', 'km/h'],
  ] },
  { id: 'pioggia', titolo: 'Pioggia', fonte: 'esterni', voci: [
    ['pioggia_giorno_mm', 'Pioggia di oggi', 'mm'],
    ['pioggia_intensita_mmh', 'Intensità', 'mm/h'],
  ] },
  { id: 'sole', titolo: 'Sole', fonte: 'esterni', voci: [
    ['radiazione_wm2', 'Radiazione solare', 'W/m²', 0],
    ['evapotraspirazione_giorno_mm', 'Evapotraspirazione di oggi', 'mm'],
  ] },
];

function riga(titolo, valore, unita, nota) {
  return '<div class="riga-dato"><dt>' + testoSicuro(titolo) + '</dt><dd><span class="v">' + testoSicuro(valore) + '</span> <span class="u">' + testoSicuro(unita) + '</span></dd>' +
    (nota ? '<dd class="nota-riga">' + testoSicuro(nota) + '</dd>' : '') + '</div>';
}

function noteDi(chiave, d) {
  if (chiave === 'vento_kmh' && d.vento_direzione) return 'da ' + d.vento_direzione;
  return '';
}

function righeGruppo(g, d) {
  const out = [];
  for (const [k, titolo, unita, dec] of g.voci) {
    if (d[k] == null) continue;
    out.push(riga(titolo, fmt(d[k], dec ?? 1), unita, noteDi(k, d)));
  }
  if (g.id === 'aria' && d.consolle_temperatura_max_c != null) {
    out.push(riga('Estremi di oggi, consolle', fmt(d.consolle_temperatura_min_c) + ' … ' + fmt(d.consolle_temperatura_max_c), '°C'));
  }
  if (g.id === 'pressione' && d.pressione_tendenza_3h_hpa != null) {
    const parole = { in_aumento: 'in aumento', in_calo: 'in calo', stabile: 'stabile' };
    out.push(riga('Pressione, ultime 3 ore', (d.pressione_tendenza_3h_hpa > 0 ? '+' : '') + fmt(d.pressione_tendenza_3h_hpa), 'hPa', parole[d.pressione_tendenza] || ''));
  }
  return out;
}

function chipOra(s) {
  if (!s) return '<span class="chip chip-mancante">nessun dato valido</span>';
  if (s.fresco) return '<span class="chip chip-ok"><time datetime="' + testoSicuro(s.t) + '">alle ' + s.ora + '</time> · ' + testoSicuro(s.testo) + '</span>';
  return '<span class="chip chip-vecchio"><b>non aggiornato</b> · ultimo dato valido alle <time datetime="' + testoSicuro(s.t) + '">' + s.ora + ' del ' + s.giorno + '</time> · ' + testoSicuro(s.testo) + '</span>';
}

function pannelloGruppo(g, dati, st) {
  const parte = dati[g.fonte];
  if (!parte) return '';
  const righe = righeGruppo(g, parte);
  if (!righe.length) return '';
  const s = st[g.fonte];
  return '<section class="gruppo ' + (s?.fresco ? 'gruppo-fresco' : 'gruppo-vecchio') + '" data-gruppo="' + g.id + '"><header><h3>' + g.titolo + '</h3>' + chipOra(s) + '</header><dl class="righe">' + righe.join('') + '</dl></section>';
}

let ultimiDati = null;

function rendi(dati) {
  const box = document.querySelector('#cruscotto');
  const pill = document.querySelector('#stato-pill');
  const nota = document.querySelector('#stato-stazione');
  if (!dati) {
    if (pill) { pill.dataset.stato = 'spento'; pill.querySelector('.pill-testo').textContent = 'Stazione: nessun dato disponibile'; }
    if (nota) nota.textContent = 'Nessuna lettura valida in archivio. La stazione è sigillometeo.it: il link resta qui sotto.';
    const vuota = document.querySelector('#stazione');
    if (vuota) vuota.innerHTML = '<p class="avviso">Nessun dato disponibile: gli strumenti restano spenti invece di mostrare numeri inventati.</p>';
    rendiChecklist({}, { inDiretta: false, esterni: null });
    aggiornaEsporta(null);
    return;
  }
  const st = stato(dati);
  if (pill) {
    pill.dataset.stato = st.inDiretta ? 'diretta' : 'vecchio';
    pill.querySelector('.pill-testo').textContent = st.inDiretta
      ? 'In diretta · sensori esterni alle ' + st.esterni.ora + ' (' + st.esterni.testo + ')'
      : 'Stazione: sensori esterni non aggiornati';
  }
  if (nota) {
    const pezzi = [];
    if (!st.inDiretta) {
      pezzi.push(st.esterni
        ? 'Ultimo dato valido dei sensori esterni: alle ' + st.esterni.ora + ' del ' + st.esterni.giorno + ', ' + st.esterni.testo + '. Oltre ' + SOGLIA_MIN + ' minuti un dato non è più "adesso": i numeri qui sotto sono marcati come non aggiornati.'
        : 'Nessun dato valido dei sensori esterni in archivio.');
      if (dati.sensori_esterni === false) pezzi.push('La pagina della stazione dice «Sensori esterni non ricevuti».');
      if (st.pressione) pezzi.push(st.pressione.fresco ? 'La pressione invece arriva ancora: alle ' + st.pressione.ora + ' (' + st.pressione.testo + ').' : 'Anche la pressione è vecchia: alle ' + st.pressione.ora + ' del ' + st.pressione.giorno + ' (' + st.pressione.testo + ').');
    }
    if (dati.errore) pezzi.push('Ultimo tentativo di lettura non riuscito: ' + dati.errore + '.');
    nota.innerHTML = testoSicuro(pezzi.join(' '));
  }
  if (box) {
    const html = GRUPPI.map((g) => pannelloGruppo(g, dati, st)).join('');
    box.innerHTML = html || '<p class="avviso">Nessun valore valido in archivio.</p>';
  }
  const stazione = document.querySelector('#stazione');
  if (stazione) stazione.innerHTML = htmlStazione(dati, st);
  rendiChecklist(dati, st);
  riempiNerd(dati, st);
  aggiornaEsporta(dati);
}

// Indicazioni sul meteo di adesso: stesse frasi di prima, ma calcolate sulla lettura viva e solo se i sensori esterni sono freschi.
function coseMeteoLive(dati, st) {
  if (!st.inDiretta) {
    return [st.esterni
      ? 'I sensori esterni non sono aggiornati (ultimo dato valido alle ' + st.esterni.ora + ' del ' + st.esterni.giorno + '): non ti do indicazioni sul meteo di adesso. Restano quelle sul cielo, che sono calcolate.'
      : 'Non ho una lettura valida dei sensori esterni: non ti do indicazioni sul meteo di adesso. Restano quelle sul cielo, che sono calcolate.'];
  }
  const e = dati.esterni;
  const out = [];
  const t = e.temperatura_c;
  if (typeof t === 'number' && t <= 0) out.push('Sotto zero (' + fmt(t) + ' °C alle ' + st.esterni.ora + '): sulle superfici del campo può formarsi brina. Non è un bollettino stradale, è il termometro della Davis.');
  if (typeof e.vento_kmh === 'number') {
    const raffica = e.raffica_max_giorno_kmh;
    out.push(e.vento_kmh < 5
      ? 'Vento quasi fermo (' + fmt(e.vento_kmh) + ' km/h). Per il deltaplano non basta: ' + (typeof raffica === 'number' ? 'la raffica massima segnata in giornata è ' + fmt(raffica) + ' km/h. ' : '') + 'Contano la manica a vento e il regolamento del campo, non questa riga.'
      : 'Vento ' + fmt(e.vento_kmh) + ' km/h da ' + (e.vento_direzione || 'direzione non indicata') + '. È un dato, non un via libera al volo.');
  }
  if (typeof e.pioggia_giorno_mm === 'number') {
    out.push(e.pioggia_giorno_mm === 0
      ? 'Pioggia di giornata: 0 mm. Il cumulato può ancora cambiare se la consolle ne registra dopo.'
      : 'Pioggia di giornata: ' + fmt(e.pioggia_giorno_mm) + ' mm dalla mezzanotte' + (e.pioggia_intensita_mmh > 0 ? ', e adesso cade a ' + fmt(e.pioggia_intensita_mmh) + ' mm/h' : '') + '.');
  }
  return out;
}

function rendiChecklist(dati, st) {
  const ul = document.querySelector('#checklist');
  if (!ul) return;
  ul.querySelectorAll('li[data-live]').forEach((li) => li.remove());
  const righe = coseMeteoLive(dati, st);
  ul.insertAdjacentHTML('afterbegin', righe.map((r) => '<li data-live>' + testoSicuro(r) + '</li>').join(''));
}

function rendiCielo() {
  const nodo = document.querySelector('#cielo-ora');
  if (!nodo) return;
  const adesso = new Date();
  const sole = soleDelGiorno(adesso, LUOGO);
  const luna = altezzaLunaTopocentrica(adesso, LUOGO);
  const fase = nomeFase(luna.illuminazione, luna.crescente);
  if (sole.tipo !== 'ok') {
    nodo.innerHTML = '<p>In questa data il Sole non attraversa l’orizzonte: o non tramonta, o non sorge. A Sigillo non dovrebbe capitare.</p>';
    return;
  }
  const riga = (nome, data) => data ? `<div><dt>${nome}</dt><dd>${oraIt(data)}</dd></div>` : '';
  nodo.innerHTML = `<dl class="coppie">
    ${riga('Alba', sole.alba)}
    ${riga('Tramonto', sole.tramonto)}
    ${riga('Mezzogiorno solare', sole.mezzogiorno)}
    ${riga('Fine crepuscolo civile', sole.crepuscoloCivileSera)}
    ${riga('Inizio buio astronomico', sole.buioAstronomicoSera)}
    ${riga('Fine buio astronomico', sole.buioAstronomicoMattina)}
    <div><dt>Durata del giorno</dt><dd>${Math.floor(sole.durataOre)} h ${String(Math.round((sole.durataOre % 1) * 60)).padStart(2, '0')} min</dd></div>
    <div><dt>Luna</dt><dd>${fase}, illuminata al ${fmt(luna.illuminazione * 100, 0)}%, altezza ${fmt(luna.altezza, 0)}° verso ${puntoCardinale(luna.azimut)}</dd></div>
  </dl>
  `;
}

function webcam() {
  const img = document.querySelector('#webcam');
  if (!img) return;
  img.addEventListener('error', () => {
    img.hidden = true;
    const p = document.querySelector('#webcam-manca');
    if (p) p.hidden = false;
  }, { once: true });
  img.src = `${FONTI.webcam}?t=${Math.floor(Date.now() / 60000)}`;
}


async function carica() {
  const { dati } = await leggiLive();
  ultimiDati = dati;
  rendi(ultimiDati);
}

avviaEsporta();
avviaZoom();
avviaShare();
await carica();
rendiCielo();
webcam();
// L'età si ricalcola ogni 30 secondi sull'ora attuale; il file si rilegge ogni 2 minuti.
setInterval(() => rendi(ultimiDati), 30000);
setInterval(carica, 120000);
