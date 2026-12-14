// Legge sigillo/dati/ se c'è. Un file assente o illeggibile non ferma il build.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function cartella(dir) {
  if (!dir) return path.join(process.cwd(), 'sigillo', 'dati');
  if (typeof dir === 'string') return dir;
  return fileURLToPath(dir);
}

const TELESCOPI = [
  ['Webb', /webb|jwst/i],
  ['Hubble', /hubble/i],
  ['Chandra', /chandra/i],
  ['Roman', /\broman\b/i],
  ['TESS', /\btess\b/i],
  ['SPHEREx', /spherex/i],
];

function lista(v) {
  return Array.isArray(v) ? v : [];
}

function testo(item) {
  return [item?.telescopio, item?.titolo, item?.sintesi, ...(item?.tel || [])].filter(Boolean).join(' ');
}

export function leggiSigilloDati(dir) {
  const base = cartella(dir);
  const png = path.join(base, 'locandina.png');
  const json = path.join(base, 'spazio.json');
  const out = { locandina: existsSync(png), larghezza: 1080, altezza: 1734, spazio: null, evidenza: [] };
  if (out.locandina) {
    // dimensioni vere del PNG (intestazione IHDR): l'altezza della locandina cambia con foto e righe
    try { const b = readFileSync(png); if (b.length > 24 && b.toString('ascii', 1, 4) === 'PNG') { out.larghezza = b.readUInt32BE(16); out.altezza = b.readUInt32BE(20); } } catch {}
  }
  if (!existsSync(json)) return out;
  let grezzo;
  try {
    grezzo = JSON.parse(readFileSync(json, 'utf8'));
  } catch {
    return out;
  }
  if (!grezzo || typeof grezzo !== 'object') return out;
  const spazio = {
    generato: grezzo.generato || '',
    telescopi: lista(grezzo.telescopi),
    telescopi_ultimi: lista(grezzo.telescopi_ultimi),
    nasa: lista(grezzo.nasa),
    asi: lista(grezzo.asi),
    spacex: {
      prossimi: lista(grezzo.spacex?.prossimi),
      ultimo: grezzo.spacex?.ultimo && typeof grezzo.spacex.ultimo === 'object' ? grezzo.spacex.ultimo : null,
      nerd: typeof grezzo.spacex?.nerd === 'string' ? grezzo.spacex.nerd : '',
    },
    eventi: lista(grezzo.eventi).slice().sort((a, b) => String(a.sort || '').localeCompare(String(b.sort || ''))),
    curiosita: grezzo.curiosita && typeof grezzo.curiosita === 'object' ? grezzo.curiosita : null,
    fonti: lista(grezzo.fonti),
    errori: lista(grezzo.errori).map(String),
  };
  out.spazio = spazio;
  out.schema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Sigillo Meteo Space — spazio',
    numberOfItems: spazio.eventi.length,
    itemListElement: spazio.eventi.slice(0, 20).map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: e.evento || '',
      url: e.link || undefined,
    })),
  };
  out.evidenza = TELESCOPI.map(([nome, re]) => ({
    nome,
    schede: spazio.telescopi.filter((s) => re.test(testo(s))),
    ultimi: spazio.telescopi_ultimi.filter((s) => re.test(testo(s))),
  }));
  return out;
}
