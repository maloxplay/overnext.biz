import markdownIt from 'markdown-it';
import { HtmlBasePlugin } from '@11ty/eleventy';
import { pubblicazione } from './pubblicazione.mjs';

const mdi = markdownIt({ html: true, linkify: false });
// overnext.biz — Eleventy 3. Build: npx @11ty/eleventy  (output in ../bozza in locale, _site in GitHub Actions)
// Prefisso e URL canonico: unica variabile in pubblicazione.mjs (usaDominioPersonalizzato).
export default function (cfg) {
  cfg.addPlugin(HtmlBasePlugin);
  cfg.addGlobalData('pubblicazione', pubblicazione);
  const copies = { 'src/assets': 'assets', 'src/img': 'img', 'src/giochi': 'giochi', 'src/_data/downloads.json': 'data/downloads.json' };
  cfg.addPassthroughCopy(copies);
  if (pubblicazione.cname) cfg.addPassthroughCopy({ 'src/CNAME': 'CNAME' });
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  cfg.addShortcode('youtube', (id, titolo) => `
<div class="clic" data-tipo="yt" data-id="${esc(id)}" data-titolo="${esc(titolo)}"><button type="button" aria-label="Riproduci il video: ${esc(titolo)}"><img src="/img/youtube/${esc(id)}.webp" alt="" loading="lazy"><span class="play">▶</span><span class="nota">${esc(titolo) || 'Video YouTube'} · si carica da YouTube solo dopo il clic</span></button><noscript><a href="https://www.youtube.com/watch?v=${esc(id)}">Guarda su YouTube</a></noscript></div>
`);
  cfg.addShortcode('esterno', (url, titolo, h) => `
<div class="clic esterno" data-tipo="iframe" data-src="${esc(url)}" data-h="${Number(h) || 600}" data-titolo="${esc(titolo)}"><button type="button"><span class="nota">Contenuto esterno: <strong>${esc(titolo)}</strong><br>Si carica da ${esc(new URL(url).host)} solo dopo il clic</span></button><a class="alt" href="${esc(url)}" target="_blank" rel="noopener">Apri in una nuova scheda ↗</a></div>
`);
  cfg.addShortcode('gioco', (nome, titolo) => `
<div class="gioco"><iframe src="/giochi/${esc(nome)}.html" title="${esc(titolo)}" loading="lazy"></iframe></div>
`);
  cfg.addShortcode('foto360', (id, n) => `
<div class="foto360"><span class="mono">foto 360° n. ${Number(n)}</span><p>Il visore originale (theta360.com) è stato chiuso da Ricoh e questa foto non è più visualizzabile qui. <a href="https://tinyurl.com/Grotta-di-Monte-Cucco-VR" target="_blank" rel="noopener">Apri il tour VR della grotta ↗</a></p></div>
`);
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
  return { pathPrefix: pubblicazione.pathPrefix, dir: { input: 'src', includes: '_includes', data: '_data', output: '../bozza' }, markdownTemplateEngine: 'njk', htmlTemplateEngine: 'njk' };
}
