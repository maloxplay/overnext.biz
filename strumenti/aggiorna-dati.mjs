// Aggiorna i dati esterni PRIMA della build: ultimi articoli del blog (feed Blogger) e contatori download iSINAPSi.
// I visitatori non contattano mai Blogger né GitHub: tutto viene salvato nel sito (src/_data, src/img/blog).
// Uso: node strumenti/aggiorna-dati.mjs   (in GitHub Actions gira ogni giorno)
import { writeFile, mkdir, readFile, access } from 'node:fs/promises';
const BLOG = 'https://overnextblog.blogspot.com/feeds/posts/default?alt=json&max-results=500';
const DL = 'https://maloxplay.github.io/iSINAPSi-PCXX1/data/downloads.json';
const D = new URL('../src/_data/', import.meta.url);
const IMG = new URL('../src/img/blog/', import.meta.url);
await mkdir(IMG, { recursive: true });

async function getJson(u) { const r = await fetch(u, { headers: { 'user-agent': 'overnext-site-build' } }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }
const brand = s => s.replace(/\bOvernext\b/g, 'overnext');
const strip = h => brand(h || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

async function blog() {
  const j = await getJson(BLOG);
  const posts = (j.feed.entry || []).map(e => {
    const url = (e.link.find(l => l.rel === 'alternate') || {}).href;
    const titolo = brand((e.title.$t || '').trim());
    const testo = strip(e.content?.$t || e.summary?.$t);
    return { url, titolo, senza_titolo: !titolo, data: e.published.$t, aggiornato: e.updated.$t,
      etichette: (e.category || []).map(c => c.term.trim()).filter(t => t && !t.startsWith('http') && t.length < 40),
      estratto: testo.slice(0, 220) + (testo.length > 220 ? '…' : ''), thumb: e.media$thumbnail?.url || null };
  });
  // miniature solo per gli ultimi 6, scaricate in locale (nessuna richiesta a Google dai visitatori)
  for (const [i, p] of posts.slice(0, 6).entries()) {
    if (!p.thumb) { p.img = null; continue; }
    const big = p.thumb.replace(/\/s72-[^/]*\//, '/w480/').replace(/=s72-[^=]*$/, '=w480');
    const name = new URL(p.url).pathname.split('/').pop().replace('.html', '') + '.jpg';
    const dest = new URL(name, IMG);
    try { await access(dest); } catch {
      const r = await fetch(big); if (r.ok) await writeFile(dest, Buffer.from(await r.arrayBuffer()));
    }
    p.img = '/img/blog/' + name;
  }
  posts.forEach(p => delete p.thumb);
  return { fonte: 'https://overnextblog.blogspot.com/', titolo: j.feed.title.$t, totale: posts.length, aggiornato: new Date().toISOString(), post: posts };
}

async function salva(nome, fn) {
  const file = new URL(nome, D);
  try { const d = await fn(); await writeFile(file, JSON.stringify(d, null, 1)); console.log('ok', nome); }
  catch (e) { // in caso di errore resta l'ultimo file valido: la build non si rompe
    try { await readFile(file); console.warn('ATTENZIONE', nome, 'non aggiornato:', e.message); } catch { throw e; }
  }
}
await salva('blog.json', blog);
await salva('downloads.json', () => getJson(DL));
