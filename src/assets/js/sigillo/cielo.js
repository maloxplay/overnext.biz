import { airmass, altezzaAzimut, altezzaLunaTopocentrica, daOraRoma, finestraProfonda, nomeFase, puntoCardinale, soleDelGiorno } from './astro.js';
import { FONTI, LUOGO } from './luogo.js';
import { avviaCuriosita, fmt, leggiJson, oraIt, testoSicuro } from './comune.js';

function interferenza(dataMassimo) {
  const istanti = [0, 3, 6].map((h) => new Date(dataMassimo.getTime() + h * 3600000));
  // mezzanotte locale e le 3, se il massimo è a mezzogiorno usiamo la notte del massimo
  const notte = new Date(dataMassimo);
  notte.setUTCHours(22, 0, 0, 0);
  const campioni = [notte, new Date(notte.getTime() + 4 * 3600000)];
  void istanti;
  let peggio = { ill: 0, alta: false };
  for (const t of campioni) {
    const l = altezzaLunaTopocentrica(t, LUOGO);
    if (l.altezza > 0 && l.illuminazione > peggio.ill) peggio = { ill: l.illuminazione, alta: l.altezza > 20 };
  }
  if (!peggio.alta || peggio.ill < 0.25) return 'bassa: la Luna è bassa, assente, o poco illuminata nelle ore piccole';
  if (peggio.ill > 0.7) return 'alta: Luna grossa e sopra l’orizzonte';
  return 'media';
}

function dataMassimo(sciame, anno) {
  const [mm, gg] = sciame.massimo.split('-').map(Number);
  let annoUsato = anno;
  if (sciame.inizio.startsWith('12') && mm === 1) annoUsato = anno + 1;
  const [hh, mi] = (sciame.massimo_ora_ut || '00:00').split(':').map(Number);
  return new Date(Date.UTC(annoUsato, mm - 1, gg, hh, mi));
}

function prossimi(sciami, anno) {
  const adesso = Date.now();
  const tutti = [];
  for (const annoProva of [anno, anno + 1]) {
    for (const s of sciami) tutti.push({ s, quando: dataMassimo(s, annoProva === anno ? anno : anno) });
  }
  // ricalcolo con l'anno del massimo
  const lista = sciami.map((s) => {
    const y = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric' }).format(new Date()));
    let quando = dataMassimo(s, y);
    if (quando.getTime() < adesso - 20 * 86400000) quando = dataMassimo(s, y + 1);
    return { s, quando };
  });
  lista.sort((a, b) => a.quando - b.quando);
  return lista;
}

function bersagli(catalogo, finestra) {
  if (!finestra) return [];
  const trovati = [];
  for (const o of catalogo.oggetti) {
    let max = -90;
    let quando = finestra.inizio;
    for (let t = finestra.inizio.getTime(); t <= finestra.fine.getTime(); t += 20 * 60000) {
      const alt = altezzaAzimut(o.ra_h, o.dec, new Date(t), LUOGO).altezza;
      if (alt > max) { max = alt; quando = new Date(t); }
    }
    if (max >= 40) trovati.push({ ...o, max, quando, aria: airmass(max) });
  }
  trovati.sort((a, b) => (a.esteso - b.esteso) || ((a.mag ?? 99) - (b.mag ?? 99)) || (b.max - a.max));
  return trovati;
}

async function nubiFinestra(inizio, fine) {
  const url = new URL(FONTI.openMeteo);
  url.searchParams.set('latitude', String(LUOGO.lat));
  url.searchParams.set('longitude', String(LUOGO.lon));
  url.searchParams.set('hourly', 'cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high');
  url.searchParams.set('forecast_days', '3');
  url.searchParams.set('timezone', 'Europe/Rome');
  url.searchParams.set('models', 'ecmwf_ifs,icon_seamless');
  const res = await fetch(url);
  if (!res.ok) throw new Error('meteo');
  const json = await res.json();
  const ore = [];
  json.hourly.time.forEach((t, i) => {
    const ms = daOraRoma(t).getTime();
    if (ms >= inizio.getTime() - 3600000 && ms <= fine.getTime() + 3600000) {
      ore.push({
        ecmwf: json.hourly.cloud_cover_ecmwf_ifs?.[i],
        icon: json.hourly.cloud_cover_icon_seamless?.[i],
        basse: json.hourly.cloud_cover_low_icon_seamless?.[i],
      });
    }
  });
  const media = (k) => {
    const v = ore.map((o) => o[k]).filter((n) => typeof n === 'number');
    return v.length ? v.reduce((s, n) => s + n, 0) / v.length : null;
  };
  return { ecmwf: media('ecmwf'), icon: media('icon'), basse: media('basse') };
}

const adesso = new Date();
const sole = soleDelGiorno(adesso, LUOGO);
const luna = altezzaLunaTopocentrica(adesso, LUOGO);
const cielo = document.querySelector('#cielo-adesso');
if (cielo && sole.tipo === 'ok') {
  cielo.innerHTML = `<p>Adesso la Luna è ${nomeFase(luna.illuminazione, luna.crescente)}, ${fmt(luna.illuminazione * 100, 0)}% illuminata, a ${fmt(luna.altezza, 0)}° verso ${puntoCardinale(luna.azimut)}. Il giorno dura ${fmt(sole.durataOre, 2)} ore. Alba ${oraIt(sole.alba)}, tramonto ${oraIt(sole.tramonto)}.</p>
  <p class="nota">Polaris, da qui, sta a circa ${fmt(LUOGO.lat, 1)}° di altezza: è la latitudine. È il primo strumento, prima del telescopio.</p>`;
}

const finestraNodo = document.querySelector('#finestra');
const finestra = finestraProfonda(adesso, LUOGO);
const catalogo = await leggiJson('catalogo.json').catch(() => null);
if (finestraNodo) {
  if (!finestra.buio) {
    finestraNodo.innerHTML = '<p>Questa notte non ha un intervallo di buio astronomico calcolabile.</p>';
  } else {
    const utile = finestra.utile || finestra.buio;
    let nubi = '';
    try {
      const m = await nubiFinestra(utile.inizio, utile.fine);
      nubi = `<p>Nubi previste in quella finestra: ECMWF ${m.ecmwf == null ? '—' : fmt(m.ecmwf, 0) + '%'}, ICON ${m.icon == null ? '—' : fmt(m.icon, 0) + '%'}${m.basse == null ? '' : `, nubi basse ICON ${fmt(m.basse, 0)}%`}.</p>`;
    } catch {
      nubi = '<p>Le nubi di Open-Meteo non sono arrivate. La geometria del buio resta valida.</p>';
    }
    const lunaTesto = finestra.lunaInvadente
      ? 'La Luna è alta e abbastanza illuminata per tutta la notte astronomica: non c’è una finestra senza il suo chiarore. I bersagli sotto sono comunque quelli alti, con il fondo cielo chiaro.'
      : `Finestra senza Luna fastidiosa (sotto l’orizzonte, oppure illuminata meno del 20%): ${oraIt(finestra.utile.inizio)}–${oraIt(finestra.utile.fine)}.`;
    let tabella = '';
    if (catalogo) {
      const lista = bersagli(catalogo, utile).slice(0, 8);
      tabella = lista.length ? `<div class="tabella-wrap"><table><caption>Bersagli con altezza massima almeno 40°</caption><thead><tr><th>Oggetto</th><th>Tipo</th><th>Mag</th><th>Altezza max</th><th>Quando</th><th>Airmass</th></tr></thead><tbody>${lista.map((o) => `<tr><td>${testoSicuro(o.id)} ${testoSicuro(o.nome)}${o.esteso ? ' (esteso)' : ''}</td><td>${testoSicuro(o.tipo)}</td><td>${o.mag == null ? '—' : fmt(o.mag, 1)}</td><td>${fmt(o.max, 0)}°</td><td>${oraIt(o.quando)}</td><td>${o.aria == null ? '—' : fmt(o.aria, 2)}</td></tr>`).join('')}</tbody></table></div>` : '<p>Nessun oggetto del catalogo supera i 40° in questa finestra.</p>';
    }
    finestraNodo.innerHTML = `<p>Buio astronomico: ${oraIt(finestra.buio.inizio)}–${oraIt(finestra.buio.fine)}.</p><p>${lunaTesto}</p>${nubi}${tabella}<p class="nota">Airmass ≈ 1/cos(z), con z distanza dallo zenit. A 40° di altezza vale circa 1,6. Gli oggetti segnati «esteso» sono grandi: un Dwarf 3 o un telescopio piccolo ne inquadra una parte. Coordinate da <a href="${testoSicuro(catalogo?.fonte || FONTI.schlyter)}">${testoSicuro(catalogo?.fonte_nome || 'catalogo')}</a>. Nubi: Open-Meteo, ECMWF IFS e ICON.</p>`;
  }
}

const meteore = await leggiJson('meteore.json').catch(() => null);
const tabM = document.querySelector('#sciami-live');
if (tabM && meteore) {
  const anno = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric' }).format(adesso));
  const righe = prossimi(meteore.sciami, anno).map(({ s, quando }) => {
    const lunaNota = s.diurno ? 'diurno, la Luna non è il problema' : interferenza(quando);
    return `<tr><td>${testoSicuro(s.nome)}</td><td>${testoSicuro(s.inizio)} → ${testoSicuro(s.fine)}</td><td>${testoSicuro(quando.toLocaleDateString('it-IT', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }))}${s.massimo_ora_ut ? `, ${testoSicuro(s.massimo_ora_ut)} UTC` : ''}</td><td>${s.zhr == null ? 'variabile' : s.zhr}</td><td>${s.vel_km_s}</td><td>${lunaNota}</td><td>${testoSicuro(s.nota || '')}</td></tr>`;
  }).join('');
  tabM.innerHTML = `<div class="tabella-wrap"><table><caption>Sciami dall’elenco di lavoro IMO, visibili o utili da 43° N</caption><thead><tr><th>Sciame</th><th>Attività</th><th>Massimo 2026 o il prossimo</th><th>ZHR</th><th>km/s</th><th>Luna</th><th>Nota</th></tr></thead><tbody>${righe}</tbody></table></div>
  <p class="fonte"><a href="${testoSicuro(meteore.fonte)}">${testoSicuro(meteore.fonte_nome)}</a>. Calendario 2027: <a href="${testoSicuro(meteore.fonte_2027)}">PDF</a>. ${testoSicuro(meteore.nota)}</p>`;
}

const eventi = await leggiJson('eventi.json').catch(() => null);
const tabE = document.querySelector('#eventi-live');
if (tabE && eventi) {
  tabE.innerHTML = `<ul class="eventi">${eventi.eventi.map((e) => `<li><time datetime="${testoSicuro(e.data)}">${testoSicuro(e.data)}</time> <b>${testoSicuro(e.titolo)}</b>. ${testoSicuro(e.testo)} <a href="${testoSicuro(e.fonte)}">${testoSicuro(e.fonte_nome)}</a></li>`).join('')}</ul><p class="nota">${testoSicuro(eventi.nota)}</p>`;
}

avviaCuriosita();
