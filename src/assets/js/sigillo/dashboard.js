import { altezzaLunaTopocentrica, nomeFase, puntoCardinale, soleDelGiorno } from './astro.js';
import { FONTI, LUOGO } from './luogo.js';
import { avviaCuriosita, dataOraIt, fmt, leggiJson, oraIt, rugiadaMagnus, testoSicuro } from './comune.js';

const ETICHETTE = [
  ['temperatura_c', 'Temperatura', '°C', 'aria'],
  ['punto_rugiada_c', 'Punto di rugiada', '°C', 'aria'],
  ['umidita_pct', 'Umidità', '%', 'aria', 0],
  ['pressione_stazione_hpa', 'Pressione in quota', 'hPa', 'pressione'],
  ['pressione_slm_hpa', 'Pressione al mare', 'hPa', 'pressione'],
  ['vento_kmh', 'Vento', 'km/h', 'vento'],
  ['vento_media_10min_kmh', 'Media 10 minuti', 'km/h', 'vento'],
  ['raffica_max_giorno_kmh', 'Raffica massima di oggi', 'km/h', 'vento'],
  ['pioggia_giorno_mm', 'Pioggia di oggi', 'mm', 'pioggia'],
  ['pioggia_intensita_mmh', 'Intensità pioggia', 'mm/h', 'pioggia'],
  ['radiazione_wm2', 'Radiazione solare', 'W/m²', 'sole', 0],
  ['evapotraspirazione_giorno_mm', 'Evapotraspirazione di oggi', 'mm', 'sole'],
  ['wind_chill_c', 'Wind chill', '°C', 'aria'],
  ['indice_calore_c', 'Indice di calore', '°C', 'aria'],
];

function scheda(titolo, valore, unita, nota) {
  return `<article class="dato"><p class="ql">${testoSicuro(titolo)}</p><p class="valore">${testoSicuro(valore)} <span>${testoSicuro(unita)}</span></p>${nota ? `<p class="sotto">${nota}</p>` : ''}</article>`;
}

function rendi(lettura) {
  const box = document.querySelector('#cruscotto');
  const stato = document.querySelector('#stato-stazione');
  if (!lettura) {
    if (stato) stato.textContent = 'Nessuna lettura valida in archivio.';
    return;
  }
  if (stato) stato.innerHTML = `Ultimo campione con valori diversi: <time datetime="${testoSicuro(lettura.t)}">${testoSicuro(dataOraIt(new Date(lettura.t)))}</time>. Il raccoglitore controlla ogni 30 minuti e scrive solo se un numero cambia.`;
  if (box && box.querySelector('.coppie')) return;
  const pezzi = [];
  for (const [k, titolo, unita, , dec] of ETICHETTE) {
    if (lettura[k] == null) continue;
    let nota = '';
    if (k === 'vento_kmh' && lettura.vento_direzione) {
      nota = `da ${lettura.vento_direzione}, cioè il vento arriva da quella direzione. Sono ${fmt(lettura.vento_kmh / 3.6, 1)} m/s.`;
    }
    if (k === 'raffica_max_giorno_kmh') nota = 'Massimo di oggi sulla consolle, non la raffica di questo minuto.';
    if (k === 'pressione_slm_hpa') nota = 'Ricalcolo al livello del mare, non un secondo barometro.';
    if (k === 'pioggia_giorno_mm') nota = 'Totale da mezzanotte, non un incremento.';
    pezzi.push(scheda(titolo, fmt(lettura[k], dec ?? 1), unita, nota));
  }
  if (lettura.pressione_tendenza_3h_hpa != null) {
    const parole = { in_aumento: 'in aumento', in_calo: 'in calo', stabile: 'stabile' };
    pezzi.push(scheda('Pressione, ultime 3 ore', `${lettura.pressione_tendenza_3h_hpa > 0 ? '+' : ''}${fmt(lettura.pressione_tendenza_3h_hpa)}`, 'hPa', parole[lettura.pressione_tendenza] || ''));
  }
  if (lettura.consolle_temperatura_max_c != null) {
    pezzi.push(scheda('Estremi di oggi, consolle', `${fmt(lettura.consolle_temperatura_min_c)} … ${fmt(lettura.consolle_temperatura_max_c)}`, '°C', 'Minima e massima lette sulla Davis, non calcolate dal nostro archivio.'));
  }
  if (lettura.sensori_esterni === false) {
    pezzi.unshift('<p class="avviso">La pagina della stazione dice che i sensori esterni non sono stati ricevuti. Qui c’è solo la pressione.</p>');
  }
  box.innerHTML = pezzi.join('');
  const extra = document.querySelector('#conto-aria');
  if (extra && lettura.pressione_stazione_hpa != null && lettura.pressione_slm_hpa != null) {
    const diff = lettura.pressione_slm_hpa - lettura.pressione_stazione_hpa;
    extra.textContent = `Oggi la riduzione al mare aggiunge ${fmt(diff)} hPa sui 490 m di quota: circa ${fmt(diff / 4.9)} hPa ogni 100 m. È l’ordine di grandezza dell’aria densa vicino al suolo. Più in alto il conto cambia, perché l’aria pesa meno.`;
  }
  const rug = document.querySelector('#conto-rugiada');
  if (rug && lettura.temperatura_c != null && lettura.umidita_pct != null) {
    const td = rugiadaMagnus(lettura.temperatura_c, lettura.umidita_pct);
    const stazione = lettura.punto_rugiada_c;
    rug.textContent = stazione == null
      ? `Con Magnus–Tetens (a = 17,625, b = 243,04) il punto di rugiada viene ${fmt(td)} °C.`
      : `Magnus–Tetens dà ${fmt(td)} °C. La consolle dice ${fmt(stazione)} °C. Lo scarto è ${fmt(Math.abs(td - stazione))} °C: la formula è un’approssimazione, la consolle usa la sua.`;
  }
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
  <p class="nota">Alba e tramonto: formule NOAA, con rifrazione, semidiametro del Sole e la depressione dell’orizzonte a 490 m (circa 1,76′ × √h). Crepuscolo civile a −6°, nautico a −12°, astronomico a −18°. La Luna è di Paul Schlyter, con una parallasse semplificata. Fonte: <a href="${FONTI.noaaSole}">NOAA</a>, <a href="${FONTI.schlyter}">Schlyter</a>.</p>`;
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

const dati = await leggiJson('latest.json').catch(() => null);
rendi(dati?.lettura);
rendiCielo();
webcam();
avviaCuriosita();
