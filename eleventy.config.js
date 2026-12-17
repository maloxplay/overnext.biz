import markdownIt from 'markdown-it';
import { HtmlBasePlugin } from '@11ty/eleventy';
import { existsSync, readFileSync } from 'node:fs';
import { pubblicazione } from './pubblicazione.mjs';

const grotta360 = JSON.parse(readFileSync(new URL('./src/_data/grotta360.json', import.meta.url)));

const mdi = markdownIt({ html: true, linkify: false });
// overnext.biz — Eleventy 3. Build: npx @11ty/eleventy  (output in ../bozza in locale, _site in GitHub Actions)
// Prefisso e URL canonico: unica variabile in pubblicazione.mjs (usaDominioPersonalizzato).
export default function (cfg) {
  cfg.addPlugin(HtmlBasePlugin);
  cfg.addGlobalData('pubblicazione', pubblicazione);
  const copies = { 'src/assets': 'assets', 'src/img': 'img', 'src/giochi': 'giochi', 'src/_data/downloads.json': 'data/downloads.json', 'data/sigillo': 'data/sigillo', 'src/favicon.ico': 'favicon.ico', 'src/favicon.svg': 'favicon.svg', 'src/site.webmanifest': 'site.webmanifest' };
  if (existsSync(new URL('./sigillo/dati', import.meta.url))) copies['sigillo/dati'] = 'sigillo/dati';
  cfg.addPassthroughCopy(copies);
  // Strumento privato (bozza locale): copia identica, senza layout né trasformazioni.
  cfg.addPassthroughCopy({ 'src/strumenti/amazon-post/index.html': 'strumenti/amazon-post/index.html' });
  if (pubblicazione.cname) cfg.addPassthroughCopy({ 'src/CNAME': 'CNAME' });
  // Pagina networKING: grafica proposta (sito-1611), copiata identica senza layout ne trasformazioni.
  cfg.addPassthroughCopy({ 'src/networking': 'networking' });
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  cfg.addShortcode('youtube', (id, titolo) => `
<div class="clic" data-tipo="yt" data-id="${esc(id)}" data-titolo="${esc(titolo)}"><button type="button" aria-label="Riproduci il video: ${esc(titolo)}"><img src="/img/youtube/${esc(id)}.webp" alt="" loading="lazy"><span class="play">▶</span><span class="nota">${esc(titolo) || 'Video YouTube'} · si carica da YouTube solo dopo il clic</span></button><noscript><a href="https://www.youtube.com/watch?v=${esc(id)}">Guarda su YouTube</a></noscript></div>
`);
  const allow360 = 'xr-spatial-tracking; gyroscope; accelerometer; fullscreen';
  const clic360 = (src, titolo, thumb) => `
<div class="clic sferica" data-tipo="iframe" data-src="${esc(src)}" data-ratio="16/9" data-allow="${esc(allow360)}" data-titolo="${esc(titolo)}"><button type="button" aria-label="Apri: ${esc(titolo)}"><img src="${esc(thumb)}" alt="" width="640" height="360" loading="lazy"><span class="play">360°</span><span class="nota">${esc(titolo)} · si carica da kuula.co solo dopo il clic</span></button><noscript><a href="${esc(src)}">${esc(titolo)} su Kuula</a></noscript></div>
`;
  cfg.addShortcode('esterno', (url, titolo, h) => `
<div class="clic esterno" data-tipo="iframe" data-src="${esc(url)}" data-h="${Number(h) || 600}" data-titolo="${esc(titolo)}"><button type="button">▶ ${esc(titolo)} <span class="nota">si carica da ${esc(new URL(url).host)} solo dopo il clic</span></button><noscript><a href="${esc(url)}">Apri ${esc(titolo)}</a></noscript></div>
`);
  const prefissoPagine = (pubblicazione.pathPrefix || '/').replace(/\/?$/, '/');
  cfg.addShortcode('gioco', (nome, titolo) => `
<div class="clic esterno gioco" data-tipo="iframe" data-src="${esc(prefissoPagine + 'giochi/' + nome + '.html')}" data-ratio="16/9" data-titolo="${esc(titolo)}"><button type="button">▶ ${esc(titolo)} <span class="nota">si carica solo dopo il clic</span></button><noscript><a href="${esc(prefissoPagine + 'giochi/' + nome + '.html')}">Apri ${esc(titolo)}</a></noscript></div>
`);
  cfg.addShortcode('tour360', () => clic360(grotta360.tour.url, 'Grotta di Monte Cucco a 360° — tour VR', '/img/grotta360/tour.webp'));
  cfg.addShortcode('foto360', (id, n) => {
    const num = Number(n);
    const kuula = grotta360.foto[String(num)];
    const titolo = `foto 360° n. ${num}`;
    if (kuula) {
      const src = `https://kuula.co/share/${kuula}?logo=-1&info=0&fs=1&vr=1&sd=1&initload=0&thumbs=1`;
      return clic360(src, titolo, `/img/grotta360/${num}.webp`);
    }
    // Fonte originale (Google Sites): widget Ricoh Theta. theta360.com/s/ID oggi reindirizza a una pagina informativa Ricoh, senza la foto.
    return `<p class="foto360-manca mono">foto 360° n. ${num} — l'embed originale Ricoh Theta non è più disponibile e questa foto non è nella <a href="${esc(grotta360.tour.url)}" target="_blank" rel="noopener">raccolta Kuula già linkata nella pagina originale</a>.</p>`;
  });
  cfg.addFilter('dataIt', (d, stile = 'long') => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: stile, year: 'numeric', timeZone: 'Europe/Rome' }));
  cfg.addFilter('dataOraIt', d => new Date(d).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Rome' }));
  cfg.addFilter('mdInline', s => mdi.renderInline(String(s || '')));
  cfg.addFilter('piano', s => String(s || '').replace(/\*\*|\\/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim().toLowerCase());
  // parti di data per il quadrante a 7 segmenti (ora di Roma)
  cfg.addFilter('tc', d => {
    const f = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(d));
    const g = t => (f.find(x => x.type === t) || {}).value || '';
    return { mese: g('month').replace('.', '').toUpperCase().slice(0, 3), giorno: g('day'), anno: g('year'), ora: g('hour'), min: g('minute'), iso: new Date(d).toISOString() };
  });
  // Infografiche iSINAPSi: pool pertinente alla pagina (tag in comune con "argomenti"), ordinato per punteggio e,
  // a parità, in modo deterministico per pagina (seme = URL). Il client (sito.js) ripesca a caso 4-5 elementi dallo stesso pool.
  cfg.addFilter('infoPool', (argomenti, catalogo, seme = '') => {
    const arg = new Set(argomenti || []);
    let h = 2166136261; for (const ch of String(seme)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
    const tutte = (catalogo || []).map(c => ({ i: c.id, a: c.alt, g: c.tag.includes('generale'), s: c.tag.filter(x => arg.has(x)).length, r: rnd() }));
    const rel = tutte.filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.r - b.r);
    const gen = tutte.filter(x => x.s === 0 && x.g).sort((a, b) => a.r - b.r).slice(0, 6);
    return [...rel, ...gen].map(({ i, a, s }) => ({ i, a, s }));
  });
  cfg.addFilter('pad', (n, l = 4) => String(n ?? '').padStart(l, '0'));
  cfg.addFilter('numIt', n => Number(n).toLocaleString('it-IT'));
  cfg.addFilter('limita', (a, n) => (a || []).slice(0, n));
  cfg.addCollection('pagine', api => api.getFilteredByGlob('src/pagine/*.md'));
  // HtmlBasePlugin non riscrive url() negli attributi style: lo facciamo qui, senza raddoppiare il prefisso.
  const pref = pubblicazione.pathPrefix.replace(/\/$/, '');
  cfg.addTransform('prefisso-css-url', function (content) {
    if (!pref || !this.page?.outputPath?.endsWith('.html')) return content;
    return String(content).replace(/url\(\s*(['"]?)(\/[^)'"]+)\1\s*\)/g, (m, q, path) => {
      if (path.startsWith('//') || path.startsWith(pref + '/') || path === pref) return m;
      return `url(${q}${pref}${path}${q})`;
    });
  });
  // Tutti i link esterni (altro dominio): nuova scheda con rel="noopener noreferrer". mailto:, link interni e ancore restano invariati.
  // Lo stesso vale per i link aggiunti via JS (sito.js).
  const baseSito = pubblicazione.url.replace(/\/$/, '') + '/';
  cfg.addTransform('link-esterni', function (content) {
    if (!this.page?.outputPath?.endsWith('.html')) return content;
    return String(content).replace(/<a\b([^>]*?\bhref="((?:https?:)?\/\/[^"]*)"[^>]*)>/gi, (m, attrs, href) => {
      const assoluto = href.startsWith('//') ? 'https:' + href : href;
      if ((assoluto + '/').startsWith(baseSito)) return m;
      let a = attrs.replace(/\s+target="[^"]*"/i, '');
      const rel = /\brel="([^"]*)"/i.exec(a);
      const v = new Set(rel ? rel[1].split(/\s+/).filter(Boolean) : []); v.add('noopener'); v.add('noreferrer');
      a = rel ? a.replace(rel[0], `rel="${[...v].join(' ')}"`) : a + ` rel="${[...v].join(' ')}"`;
      return `<a${a} target="_blank">`;
    });
  });
  // Niente "-" a fine riga: le parole composte (end-to-end, Stratum-1, …) nel testo di <main> non vanno a capo sul trattino.
  cfg.addTransform('parole-composte-intere', function (content) {
    if (!this.page?.outputPath?.endsWith('.html')) return content;
    const s = String(content), a = s.indexOf('<main'), b = s.lastIndexOf('</main>');
    if (a < 0 || b < 0) return content;
    let dentro = null;
    const corpo = s.slice(a, b).replace(/(<[^>]+>)|([^<]+)/g, (m, tag, testo) => {
      if (tag) { const t = /^<(\/?)(script|style|pre|code|textarea)\b/i.exec(tag); if (t) dentro = t[1] ? null : t[2].toLowerCase(); return tag; }
      if (dentro) return testo;
      return testo.replace(/[\p{L}\p{N}]+(?:[-‑][\p{L}\p{N}]+)+:?/gu, w => `<span class="nobr">${w}</span>`);
    });
    return s.slice(0, a) + corpo + s.slice(b);
  });
  return { pathPrefix: pubblicazione.pathPrefix, dir: { input: 'src', includes: '_includes', data: '_data', output: '../bozza' }, markdownTemplateEngine: 'njk', htmlTemplateEngine: 'njk' };
}
