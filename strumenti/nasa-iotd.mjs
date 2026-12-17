// Immagine del giorno della NASA per la pagina /sigillo/. Gira durante la build (src/_data/nasa.js).
// Fonte: feed ufficiale RSS "NASA Image of the Day" https://www.nasa.gov/feeds/iotd-feed/
// Si prende la voce più recente il cui credito è della NASA e che non porta un copyright di terzi.
// L'immagine viene ridotta (lato lungo al massimo 960 px) e salvata in WebP dentro la cartella di build: il repository resta piccolo.
// Se qualcosa non va si riusa l'ultima voce buona salvata in data/sigillo/nasa/ultima.json (+ ultima.webp); se non c'è, il blocco non compare.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const esegui = promisify(execFile);
export const FEED = 'https://www.nasa.gov/feeds/iotd-feed/';
const UA = { 'user-agent': 'overnext-site-build (+https://maloxplay.github.io/overnext.biz/)' };
const RADICE = new URL('../', import.meta.url);
const USCITA = new URL('_site/sigillo/dati/', RADICE);
const RISERVA = new URL('data/sigillo/nasa/', RADICE);

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Attesa prima di riprovare: rispetta Retry-After (secondi o data HTTP), altrimenti attesa esponenziale 2 s, 4 s, 8 s… (massimo 60 s).
export function attesaRiprova(retryAfter, tentativo) {
  const base = Math.min(60000, 2000 * 2 ** tentativo);
  if (retryAfter) {
    const sec = Number(retryAfter);
    const ms = Number.isFinite(sec) ? sec * 1000 : Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(ms) && ms > 0) return Math.min(60000, Math.max(ms, 1000));
  }
  return base;
}
const RIPROVE = 3;
// Scarica con garbo: su 429 (troppe richieste) o 5xx riprova fino a 3 volte con attesa crescente, invece di arrendersi subito.
async function scarica(url, tipo = 'text') {
  for (let tentativo = 0; ; tentativo++) {
    let motivo;
    let ritentabile = true;
    let retryAfter = '';
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) });
      if (r.ok) return tipo === 'buffer' ? Buffer.from(await r.arrayBuffer()) : r.text();
      motivo = url + ' ' + r.status;
      ritentabile = r.status === 429 || r.status >= 500;
      retryAfter = r.headers.get('retry-after') || '';
    } catch (e) { motivo = e.message; } // errore di rete o timeout: si riprova
    if (!ritentabile || tentativo >= RIPROVE) throw new Error(motivo);
    const ms = attesaRiprova(retryAfter, tentativo);
    console.warn('[nasa] ' + motivo + ': riprovo tra ' + Math.round(ms / 1000) + ' s');
    await pausa(ms);
  }
}

const entita = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&hellip;/g, '…').replace(/&[a-z]+;/gi, ' ');
const pulisci = (s) => entita(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export function leggiFeed(xml) {
  const voci = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const b = m[1];
    const campo = (n) => { const x = b.match(new RegExp('<' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + n + '>')); return x ? pulisci(x[1]) : ''; };
    const enc = b.match(/<enclosure[^>]*\burl="([^"]+)"[^>]*>/);
    const tipo = b.match(/<enclosure[^>]*\btype="([^"]+)"/);
    voci.push({ titolo: campo('title'), descrizione: campo('description'), link: campo('link'), data: campo('pubDate'), immagine: enc ? entita(enc[1]) : '', tipo: tipo ? tipo[1] : '' });
  }
  return voci;
}

// Dalla pagina della voce: credito, eventuale copyright, data di scatto.
export function leggiPagina(html) {
  const t = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '');
  const righe = entita(t.replace(/<[^>]+>/g, '\n')).split('\n').map((l) => l.trim()).filter(Boolean);
  let credito = '';
  for (let i = 0; i < righe.length; i++) {
    if (righe[i] === 'Image Credit' && righe[i + 1]) { credito = righe[i + 1]; break; }
    if (righe[i].startsWith('Image Credit:')) { credito = righe[i].slice(13).trim() || righe[i + 1] || ''; break; }
  }
  const copyright = righe.some((l) => /©|\(c\)\s*\d{4}|copyright\s*(©|\d{4}|:)/i.test(l) && !/nasa/i.test(l));
  return { credito, copyright };
}

// Solo immagini della NASA: il credito deve cominciare per "NASA". ESA, CSA e terzi restano fuori.
export function creditoNasa(credito) {
  return /^nasa\b/i.test(String(credito || '').trim());
}

async function traduci(testo) {
  if (!testo) return '';
  const u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=it&dt=t&q=' + encodeURIComponent(testo);
  const j = JSON.parse(await scarica(u));
  const out = (j[0] || []).map((p) => p[0]).join('').trim();
  if (!out) throw new Error('traduzione vuota');
  return out;
}

function dataItaliana(s) {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

async function dimensioni(file) {
  try {
    const { stdout } = await esegui('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]);
    const [w, h] = stdout.trim().split(',').map(Number);
    return { w, h };
  } catch { return null; }
}

async function riduci(origine, destinazione) {
  // lato lungo al massimo 960 px, senza ingrandire
  await esegui('ffmpeg', ['-y', '-loglevel', 'error', '-i', origine, '-vf', "scale='min(960,iw)':'min(960,ih)':force_original_aspect_ratio=decrease", '-frames:v', '1', '-c:v', 'libwebp', '-quality', '80', destinazione]);
}

async function prepara(voce) {
  const pagina = await scarica(voce.link);
  const { credito, copyright } = leggiPagina(pagina);
  if (copyright || !creditoNasa(credito)) return null;
  await mkdir(USCITA, { recursive: true });
  const grezzo = new URL('nasa-originale.tmp', USCITA);
  await writeFile(grezzo, await scarica(voce.immagine, 'buffer'));
  const webp = new URL('nasa.webp', USCITA);
  try { await riduci(grezzo.pathname, webp.pathname); } finally { await (await import('node:fs/promises')).rm(grezzo, { force: true }); }
  const dim = await dimensioni(webp.pathname);
  let titoloIt = '';
  let testoIt = '';
  try { titoloIt = await traduci(voce.titolo); testoIt = await traduci(voce.descrizione); } catch { /* senza traduzione si mostra l'originale inglese */ }
  return {
    titolo_en: voce.titolo, titolo: titoloIt || voce.titolo, tradotto: !!titoloIt,
    descrizione_en: voce.descrizione, descrizione: testoIt || voce.descrizione,
    data: voce.data, data_it: dataItaliana(voce.data), credito, link: voce.link,
    immagine: '/sigillo/dati/nasa.webp', larghezza: dim?.w || null, altezza: dim?.h || null,
  };
}

const PAUSA_VOCI = 2000; // breve pausa tra una voce e l'altra, per non tempestare nasa.gov

export default async function nasa() {
  if (process.env.NASA_DISATTIVA === '1') return riserva();
  try {
    const voci = leggiFeed(await scarica(FEED)).filter((v) => v.immagine && v.link && (!v.tipo || v.tipo.startsWith('image/')));
    const salvata = await leggiRiserva();
    // Se la riserva nel repository è già la voce più recente del feed, non serve altro da nasa.gov.
    if (salvata && voci[0] && salvata.meta.link === voci[0].link) return riserva();
    let primo = true;
    for (const v of voci.slice(0, 6)) {
      // Voce già salvata e verificata in precedenza: si riusa senza riscaricare pagina e immagine.
      if (salvata && salvata.meta.link === v.link) return riserva();
      if (!primo) await pausa(PAUSA_VOCI);
      primo = false;
      try {
        const voce = await prepara(v);
        if (!voce) continue;
        // ultima voce buona: aggiornata solo nella cartella di build; quella nel repository resta la riserva
        return voce;
      } catch (e) { console.warn('[nasa] voce saltata:', v.titolo, e.message); }
    }
  } catch (e) { console.warn('[nasa] feed non disponibile:', e.message); }
  return riserva();
}

async function leggiRiserva() {
  try {
    const meta = JSON.parse(await readFile(new URL('ultima.json', RISERVA), 'utf8'));
    const img = new URL('ultima.webp', RISERVA);
    if (!meta?.link || !existsSync(img)) return null;
    return { meta, img };
  } catch { return null; }
}

async function riserva() {
  const salvata = await leggiRiserva();
  if (!salvata) return null;
  try {
    await mkdir(USCITA, { recursive: true });
    await copyFile(salvata.img, new URL('nasa.webp', USCITA));
    return { ...salvata.meta, immagine: '/sigillo/dati/nasa.webp', riserva: true };
  } catch { return null; }
}

// Uso manuale (per esempio dalla Zima): node strumenti/nasa-iotd.mjs --aggiorna-riserva
// Scarica la voce valida più recente e aggiorna data/sigillo/nasa/ultima.json + ultima.webp (la riserva nel repository).
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url && process.argv.includes('--aggiorna-riserva')) {
  const voce = await nasa();
  if (!voce || voce.riserva) {
    console.log(voce ? 'RISERVA INVARIATA: ' + voce.titolo + ' (' + voce.data_it + ')' : 'ERRORE: nessuna voce');
  } else {
    await mkdir(RISERVA, { recursive: true });
    await copyFile(new URL('nasa.webp', USCITA), new URL('ultima.webp', RISERVA));
    const { riserva: _, ...meta } = voce;
    await writeFile(new URL('ultima.json', RISERVA), JSON.stringify(meta, null, 1) + '\n');
    console.log('OK: ' + voce.titolo + ' (' + voce.data_it + ')');
  }
}
