import { readFileSync } from 'node:fs';
import { airmass, altezzaAzimut, altezzaLunaTopocentrica, daOraRoma, eventiSole, finestraProfonda, nomeFase } from './astro.js';
import { LUOGO } from './luogo.js';

const meteore = JSON.parse(readFileSync(new URL('../../../../data/sigillo/meteore.json', import.meta.url), 'utf8'));
const catalogo = JSON.parse(readFileSync(new URL('../../../../data/sigillo/catalogo.json', import.meta.url), 'utf8'));

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

function giornoMese(md) {
  const [mese, giorno] = md.split('-').map(Number);
  return `${giorno} ${MESI[mese - 1]}`;
}

export function numIt(n, dec = 1) {
  if (n == null || !Number.isFinite(Number(n))) return null;
  return Number(n).toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

export function dataLunga(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('it-IT', {
    timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric',
  });
}

export function oraIt(data) {
  return new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(data);
}

function attivo(sciame, iso) {
  const md = iso.slice(5);
  const a = sciame.inizio;
  const b = sciame.fine;
  if (a <= b) return md >= a && md <= b;
  return md >= a || md <= b;
}

export function sciamiDelGiorno(iso) {
  return meteore.sciami.filter((s) => !s.diurno && attivo(s, iso));
}

export function schedaGiorno(iso, letture, riepilogo) {
  const sera = daOraRoma(`${iso}T21:00`);
  const luna = altezzaLunaTopocentrica(sera, LUOGO);
  const fase = nomeFase(luna.illuminazione, luna.crescente);
  const [y, m, d] = iso.split('-').map(Number);
  const sole = eventiSole(y, m, d, LUOGO);
  const ultima = letture[letture.length - 1] || {};
  const t = ultima.temperatura_c;
  const sciami = sciamiDelGiorno(iso);
  const nomiSciami = sciami.map((s) => s.nome);
  const brina = typeof t === 'number' && t <= 0;
  const parole = [];
  if (brina) parole.push('brina');
  if (nomiSciami.length) parole.push(nomiSciami[0]);
  parole.push(`Luna ${fase}`);
  const quando = dataLunga(iso);
  const tempTxt = numIt(t);
  const titolo = tempTxt
    ? `${quando} a Sigillo: ${tempTxt} °C${brina ? ', brina' : ''} e ${nomiSciami[0] || 'cielo'}`
    : `Meteo a Sigillo il ${quando}`;
  const descrizione = `Archivio meteo di Sigillo (PG), Umbria, Monte Cucco, ${quando}. ${tempTxt || 'n.d.'} °C, pressione ${numIt(ultima.pressione_stazione_hpa) || 'n.d.'} hPa, Luna ${fase}${nomiSciami[0] ? `, ${nomiSciami[0]}` : ''}.`;
  const coseMeteo = [];
  const cose = coseMeteo;
  if (brina) {
    cose.push(`Sotto zero (${tempTxt} °C alle ${oraIt(new Date(ultima.t))}): sulle superfici del campo può formarsi brina. Non è un bollettino stradale, è il termometro della Davis.`);
  }
  if (typeof ultima.vento_kmh === 'number') {
    const raffica = numIt(ultima.raffica_max_giorno_kmh);
    cose.push(ultima.vento_kmh < 5
      ? `Vento quasi fermo (${numIt(ultima.vento_kmh)} km/h). Per il deltaplano non basta: ${raffica ? `la raffica massima segnata in giornata è ${raffica} km/h. ` : ''}Contano la manica a vento e il regolamento del campo, non questa riga.`
      : `Vento ${numIt(ultima.vento_kmh)} km/h da ${ultima.vento_direzione || 'direzione non indicata'}. È un dato, non un via libera al volo.`);
  }
  if (typeof ultima.pioggia_giorno_mm === 'number' && ultima.pioggia_giorno_mm === 0) {
    cose.push('Pioggia di giornata: 0 mm nel campione. Il cumulato può ancora cambiare se la consolle ne registra dopo.');
  }
  const coseCielo = [];
  if (nomiSciami.length) {
    const s = sciami[0];
    coseCielo.push(`${s.nome}: in attività, massimo IMO il ${giornoMese(s.massimo)}${s.massimo_ora_ut ? ` alle ${s.massimo_ora_ut} UTC` : ''}. ZHR ${s.zhr == null ? 'variabile' : s.zhr}. Si esce se le nubi lo permettono, non per il solo calendario.`);
  }
  if (sole.tipo === 'ok') {
    coseCielo.push(`Alba ${oraIt(sole.alba)}, tramonto ${oraIt(sole.tramonto)}. Il buio astronomico, Sole sotto i −18°, comincia verso ${sole.buioAstronomicoSera ? oraIt(sole.buioAstronomicoSera) : 'n.d.'}.`);
  }
  return {
    data: iso,
    anno: iso.slice(0, 4),
    mese: iso.slice(5, 7),
    titolo,
    titoloSeo: `meteo Sigillo e Monte Cucco, ${quando}${brina ? ', brina' : ''}${nomiSciami[0] ? ', ' + nomiSciami[0] : ''}${tempTxt ? ', ' + tempTxt + ' °C' : ''}, webcam e cielo`,
    descrizione,
    aggancio: tempTxt
      ? `Il ${quando}, alle ${oraIt(new Date(ultima.t))}, la Davis di Sigillo segnava ${tempTxt} °C ${brina ? 'sotto zero' : ''}, con la Luna ${fase} e ${nomiSciami[0] ? `le ${nomiSciami[0]} in attività` : 'il cielo di stagione'}.`
      : `Il ${quando} l’archivio di Sigillo non ha una temperatura valida.`,
    letture,
    riepilogo,
    ultima,
    fase,
    illuminazione: Math.round(luna.illuminazione * 100),
    sole: sole.tipo === 'ok' ? {
      alba: oraIt(sole.alba),
      tramonto: oraIt(sole.tramonto),
      durata: `${Math.floor(sole.durataOre)} h ${String(Math.round((sole.durataOre % 1) * 60)).padStart(2, '0')} min`,
      buio: sole.buioAstronomicoSera ? `${oraIt(sole.buioAstronomicoSera)}–${oraIt(sole.buioAstronomicoMattina)}` : null,
    } : null,
    sciami: nomiSciami,
    cose: [...coseMeteo, ...coseCielo],
    coseMeteo,
    coseCielo,
    parole,
  };
}

export function bersagliDi(data) {
  const f = finestraProfonda(data, LUOGO);
  const utile = f.utile || f.buio;
  if (!utile) return { finestra: null, bersagli: [] };
  const trovati = [];
  for (const o of catalogo.oggetti) {
    let max = -90;
    let quando = utile.inizio;
    for (let t = utile.inizio.getTime(); t <= utile.fine.getTime(); t += 20 * 60000) {
      const alt = altezzaAzimut(o.ra_h, o.dec, new Date(t), LUOGO).altezza;
      if (alt > max) { max = alt; quando = new Date(t); }
    }
    if (max >= 40) trovati.push({ id: o.id, nome: o.nome, tipo: o.tipo, mag: o.mag, esteso: !!o.esteso, max: Math.round(max), quando: oraIt(quando), aria: airmass(max) == null ? null : Math.round(airmass(max) * 100) / 100 });
  }
  trovati.sort((a, b) => (a.esteso - b.esteso) || ((a.mag ?? 99) - (b.mag ?? 99)) || (b.max - a.max));
  return {
    finestra: {
      buio: f.buio ? `${oraIt(f.buio.inizio)}–${oraIt(f.buio.fine)}` : null,
      utile: f.utile ? `${oraIt(f.utile.inizio)}–${oraIt(f.utile.fine)}` : null,
      lunaInvadente: !!f.lunaInvadente,
    },
    bersagli: trovati.slice(0, 8),
  };
}

export { LUOGO, meteore, catalogo };
