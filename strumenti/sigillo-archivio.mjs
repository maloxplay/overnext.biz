// Raccoglie una lettura da sigillometeo.it e, con meno fretta, il bollettino AM e il TLE della ISS.
// Esce 0 anche se la rete non risponde: un fallimento non deve rompere il deploy di GitHub Pages.
// Scrive solo sotto data/sigillo/ e solo se un valore è cambiato.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { aggiungiLettura, csvGiorni, csvLetture, nuovoMese, stazione } from '../src/assets/js/sigillo/archivio-dati.js';
import { analizzaPagina, isoRoma } from '../src/assets/js/sigillo/parse.js';
import { scaricaBollettini } from './sigillo/am.mjs';

const UA = 'overnext-sigillo-archivio/1.0 (+https://www.overnext.biz; manuele@overnext.biz)';
const URL_STAZIONE = 'https://sigillometeo.it/completi.php';
const URL_TLE = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle';

function arg(nome) {
  const i = process.argv.indexOf(nome);
  return i >= 0 ? process.argv[i + 1] : null;
}
function ha(nome) {
  return process.argv.includes(nome);
}

const radice = arg('--radice') || process.cwd();
const dirDati = join(radice, 'data', 'sigillo');

function leggiJson(percorso, seManca) {
  if (!existsSync(percorso)) return seManca;
  return JSON.parse(readFileSync(percorso, 'utf8'));
}
function scriviJson(percorso, valore) {
  mkdirSync(dirname(percorso), { recursive: true });
  const testo = JSON.stringify(valore, null, 2) + '\n';
  const prima = existsSync(percorso) ? readFileSync(percorso, 'utf8') : '';
  if (prima === testo) return false;
  writeFileSync(percorso, testo);
  return true;
}

async function htmlStazione() {
  const fixture = arg('--fixture');
  if (fixture) return readFileSync(fixture, 'utf8');
  const res = await fetch(URL_STAZIONE, {
    headers: {
      accept: 'text/html',
      'user-agent': UA,
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function oreDa(iso, ore) {
  if (!iso) return true;
  return Date.now() - new Date(iso).getTime() > ore * 3600000;
}

async function aggiornaTle() {
  const percorso = join(dirDati, 'iss-tle.json');
  const prima = leggiJson(percorso, null);
  if (!ha('--forza-rete') && prima?.scaricato && !oreDa(prima.scaricato, 2)) return false;
  const res = await fetch(URL_TLE, {
    headers: { accept: 'text/plain', 'user-agent': UA, origin: 'https://www.overnext.biz' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`TLE HTTP ${res.status}`);
  const testo = await res.text();
  const righe = testo.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const l1 = righe.find((r) => r.startsWith('1 '));
  const l2 = righe.find((r) => r.startsWith('2 '));
  if (!l1 || !l2) throw new Error('TLE senza due righe');
  if (prima?.riga1 === l1 && prima?.riga2 === l2) {
    // stessi elementi: non riscrivere, così il commit non parte a vuoto
    return false;
  }
  return scriviJson(percorso, {
    schema: 1,
    fonte: URL_TLE,
    nome: righe[0].startsWith('1 ') ? 'ISS (ZARYA)' : righe[0],
    norad: 25544,
    riga1: l1,
    riga2: l2,
    scaricato: new Date().toISOString(),
  });
}

async function aggiornaAm() {
  const percorso = join(dirDati, 'am.json');
  const prima = leggiJson(percorso, null);
  if (!ha('--forza-rete') && prima?.disponibile && !oreDa(prima.aggiornato, 3)) return false;
  const bollettino = await scaricaBollettini(fetch, UA);
  const firma = (b) => (b?.messaggi || []).map((m) => m.testo).join('\n---\n');
  if (prima && firma(prima) === firma(bollettino)) return false;
  return scriviJson(percorso, bollettino);
}

// latest.json, schema 2. Tre cose distinte, ognuna con la sua ora:
// - esterni: ultimo campione con i sensori esterni davvero ricevuti (si porta avanti se ora mancano)
// - pressione: la pressione dell'ultima lettura della pagina, anche se i sensori esterni tacciono
// - lettura: ultimo campione archiviato (compatibilita' con le pagine che leggono il file da build)
// Il browser calcola l'eta' di ciascun gruppo contro l'ora attuale: qui non c'e' nessun "in diretta" scritto a mano.
function chiaviEsterne(l) {
  return Object.keys(l || {}).filter((k) => k !== 't' && k !== 'sensori_esterni' && !k.startsWith('pressione'));
}
function chiaviPressione(l) {
  return Object.keys(l || {}).filter((k) => k.startsWith('pressione'));
}
function scegli(l, chiavi) {
  const o = {};
  for (const k of chiavi) if (l[k] != null) o[k] = l[k];
  return o;
}
function scriviLive(ultima, analisi, iso) {
  const percorso = join(dirDati, 'latest.json');
  const previo = leggiJson(percorso, null);
  const lettura = { ...analisi.lettura, t: iso };
  const ext = chiaviEsterne(lettura);
  let esterni = null;
  if (analisi.sensori_esterni !== false && ext.length) {
    esterni = { t: iso, ...scegli(lettura, ext) };
  } else if (previo?.esterni?.t) {
    esterni = previo.esterni;
  } else if (previo?.lettura?.t && previo.lettura.temperatura_c != null) {
    // file schema 1: l'ultimo campione con temperatura e' l'ultimo con sensori esterni
    esterni = { t: previo.lettura.t, ...scegli(previo.lettura, chiaviEsterne(previo.lettura)) };
  }
  const pres = chiaviPressione(lettura);
  const pressione = pres.length ? { t: iso, ...scegli(lettura, pres) } : previo?.pressione || null;
  scriviJson(percorso, {
    schema: 2,
    stazione: stazione(),
    fonte: URL_STAZIONE,
    raccolto: new Date().toISOString(),
    pagina_t: iso,
    sensori_esterni: analisi.sensori_esterni !== false,
    esterni,
    pressione,
    lettura: ultima,
  });
}

// Se la stazione non si legge, il file resta com'e ma dice quando e perche' l'ultimo tentativo e' fallito.
function segnaFallimento(motivo) {
  const percorso = join(dirDati, 'latest.json');
  const previo = leggiJson(percorso, null);
  if (!previo) return;
  scriviJson(percorso, { ...previo, ultimo_tentativo: new Date().toISOString(), errore: motivo });
}

async function main() {
  mkdirSync(dirDati, { recursive: true });
  let cambiato = false;
  const rete = !ha('--senza-rete');

  try {
    const html = await htmlStazione();
    const analisi = analizzaPagina(html);
    if (!analisi.ok) {
      console.log(`stazione non archiviata: ${analisi.errore}`);
      segnaFallimento(analisi.errore);
    } else {
      const iso = isoRoma(analisi.orologio) || new Date().toISOString();
      const lettura = { ...analisi.lettura, t: iso };
      const data = new Date(iso);
      const parti = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit' }).formatToParts(data);
      const anno = +parti.find((p) => p.type === 'year').value;
      const mese = +parti.find((p) => p.type === 'month').value;
      const cartella = join(dirDati, String(anno));
      const percorso = join(cartella, `${String(mese).padStart(2, '0')}.json`);
      const archivio = existsSync(percorso) ? leggiJson(percorso) : nuovoMese(anno, mese);
      const esito = aggiungiLettura(archivio, lettura);
      if (esito.aggiunto) {
        const meseNome = `${anno}/${String(mese).padStart(2, '0')}`;
        scriviJson(percorso, esito.archivio);
        writeFileSync(join(cartella, `${String(mese).padStart(2, '0')}.csv`), csvLetture(esito.archivio));
        writeFileSync(join(cartella, `${String(mese).padStart(2, '0')}-giorni.csv`), csvGiorni(esito.archivio));
        const ultima = esito.archivio.letture[esito.archivio.letture.length - 1];
        const idx = leggiJson(join(dirDati, 'indice.json'), { schema: 1, mesi: [] });
        if (!idx.mesi.includes(meseNome)) idx.mesi.push(meseNome);
        idx.mesi.sort();
        idx.ultimo = ultima.t;
        scriviJson(join(dirDati, 'indice.json'), idx);
        cambiato = true;
        console.log(`lettura archiviata ${ultima.t}`);
      } else {
        console.log('stazione invariata, nessun nuovo campione');
      }
      scriviLive(esito.archivio.letture[esito.archivio.letture.length - 1], analisi, iso);
    }
  } catch (err) {
    console.log(`stazione non raggiungibile: ${err.message}`);
    segnaFallimento(err.message);
  }

  if (rete) {
    try {
      if (await aggiornaAm()) {
        cambiato = true;
        console.log('bollettino AM aggiornato');
      } else console.log('bollettino AM invariato');
    } catch (err) {
      console.log(`AM non archiviata: ${err.message}`);
    }
    try {
      if (await aggiornaTle()) {
        cambiato = true;
        console.log('TLE ISS aggiornato');
      } else console.log('TLE ISS invariato');
    } catch (err) {
      console.log(`TLE non archiviato: ${err.message}`);
    }
  }

  if (!existsSync(join(dirDati, 'am.json'))) {
    scriviJson(join(dirDati, 'am.json'), {
      schema: 1,
      disponibile: false,
      fonte: 'https://www.meteoam.it/it/previsioni-testuali',
      pagina_umbria: 'https://www.meteoam.it/it/umbria',
      nota: 'Nessun bollettino archiviato. Il raccoglitore prova a leggere i messaggi pubblici; se non ci riesce il sito mostra solo il link.',
      aggiornato: null,
      messaggi: [],
    });
  }

  console.log(cambiato ? 'CAMBIATO' : 'INVARIATO');
  if (ha('--scrivi-stato')) writeFileSync(join(dirDati, '.stato'), cambiato ? '1' : '0');
}

main().catch((err) => {
  console.log(`errore imprevisto: ${err.message}`);
  process.exitCode = 0;
});
