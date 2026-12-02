// overnext.biz — JS minimo: contenuti esterni solo su clic, contatori iSINAPSi aggiornati dal file locale data/downloads.json
document.addEventListener('click', e => {
  const b = e.target.closest('.clic button'); if (!b) return;
  const box = b.parentElement, f = document.createElement('iframe');
  if (box.dataset.tipo === 'yt') { f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(box.dataset.id) + '?autoplay=1'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; }
  else {
    f.src = box.dataset.src;
    if (box.dataset.allow) f.allow = box.dataset.allow;
    if (box.dataset.ratio) { f.style.aspectRatio = box.dataset.ratio; f.style.width = '100%'; f.style.height = 'auto'; }
    else { f.style.aspectRatio = 'auto'; f.style.height = (box.dataset.h || 600) + 'px'; }
  }
  f.title = box.dataset.titolo || ''; f.loading = 'lazy'; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.allowFullscreen = true;
  b.replaceWith(f);
});
(() => {
  const schede = document.querySelectorAll('[data-prodotto]'); if (!schede.length) return;
  const pref = (document.documentElement.dataset.prefisso || '/').replace(/\/?$/, '/');
  fetch(pref + 'data/downloads.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j) return;
    schede.forEach(s => { const p = j.products && j.products[s.dataset.prodotto]; const n = s.querySelector('.n');
      if (p && p.status === 'available' && n) { n.textContent = n.classList.contains('seg7') ? String(p.total).padStart(4, '0') : Number(p.total).toLocaleString('it-IT'); const u = s.querySelector('.ult'); if (u && p.releases[0]) u.textContent = 'ultima: ' + p.releases[0].tag + ' (' + p.releases[0].download_count + ')'; } });
    const a = document.querySelector('.agg'); if (a && j.updated_at) a.textContent = new Date(j.updated_at).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Rome' });
  }).catch(() => {});
})();
// testata: sfondo pieno dopo lo scroll; contachilometri dell'eroe (una sola volta, rispetta "riduci movimento")
(() => {
  const t = document.querySelector('.testata'); const f = () => t && t.classList.toggle('scorsa', scrollY > 40);
  addEventListener('scroll', f, { passive: true }); f();
  const v = document.querySelector('.hud .vel');
  if (v && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let n = 0; v.textContent = '00';
    const id = setInterval(() => { n = Math.min(88, n + 4); v.textContent = String(n).padStart(2, '0'); if (n >= 88) clearInterval(id); }, 45);
  }
})();

// Lightbox locale per le gallerie del museo (nessun tracker, nessuna libreria esterna)
(() => {
  const links = [...document.querySelectorAll('.galleria a.zoom')];
  if (!links.length) return;
  const d = document.createElement('dialog');
  d.className = 'lbox';
  d.setAttribute('aria-label', 'Foto ingrandita');
  d.innerHTML = '<button type="button" class="lbox-chiudi" aria-label="Chiudi">×</button><button type="button" class="lbox-prev" aria-label="Foto precedente">‹</button><img class="lbox-foto" alt=""><button type="button" class="lbox-next" aria-label="Foto successiva">›</button><p class="lbox-didascalia"></p>';
  document.body.append(d);
  const img = d.querySelector('.lbox-foto');
  const cap = d.querySelector('.lbox-didascalia');
  let i = 0;
  const apri = n => {
    i = (n + links.length) % links.length;
    const a = links[i];
    img.src = a.href;
    const c = a.parentElement.querySelector('figcaption');
    cap.textContent = c ? c.textContent : '';
    cap.hidden = !cap.textContent;
    if (!d.open) d.showModal();
  };
  links.forEach((a, n) => a.addEventListener('click', e => { e.preventDefault(); apri(n); }));
  d.querySelector('.lbox-chiudi').addEventListener('click', () => d.close());
  d.querySelector('.lbox-prev').addEventListener('click', () => apri(i - 1));
  d.querySelector('.lbox-next').addEventListener('click', () => apri(i + 1));
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  addEventListener('keydown', e => {
    if (!d.open) return;
    if (e.key === 'ArrowLeft') apri(i - 1);
    if (e.key === 'ArrowRight') apri(i + 1);
  });
  d.addEventListener('close', () => { img.removeAttribute('src'); });
})();

// Link esterni anche quando sono aggiunti dinamicamente (es. articoli dal feed JSON del blog): nuova scheda + rel="noopener noreferrer".
(() => {
  const esterno = a => { try { const u = new URL(a.getAttribute('href'), location.href); const base = location.origin + (document.documentElement.dataset.prefisso || '/'); return /^https?:$/.test(u.protocol) && !(u.href + '/').startsWith(base); } catch { return false; } };
  const sistema = a => { if (!a.getAttribute('href') || !esterno(a)) return; a.target = '_blank'; const r = new Set((a.rel || '').split(/\s+/).filter(Boolean)); r.add('noopener'); r.add('noreferrer'); a.rel = [...r].join(' '); };
  const scan = n => { if (n.nodeType !== 1) return; if (n.matches('a[href]')) sistema(n); n.querySelectorAll('a[href]').forEach(sistema); };
  scan(document.body);
  new MutationObserver(ms => ms.forEach(m => { if (m.type === 'attributes') sistema(m.target); else m.addedNodes.forEach(scan); }))
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a) sistema(a); }, true);
})();

// Contatore visite visibile (GoatCounter JSON, path speciale TOTAL). Niente cookie, nessuna libreria.
// Il blocco resta hidden se l'endpoint non risponde (impostazione spenta, rete, adblocker).
(() => {
  const el = document.querySelector('[data-gc-visite]');
  if (!el) return;
  const n = el.querySelector('.visite-sito-n');
  const path = el.getAttribute('data-gc-visite') || 'TOTAL';
  const base = 10000; // valore di partenza scelto da Manuele il 2 dic 2026, sommato alle visite reali GoatCounter
  const opts = {};
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opts.signal = AbortSignal.timeout(8000);
  fetch('https://overnext.goatcounter.com/counter/' + encodeURIComponent(path) + '.json', opts)
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(j => {
      const raw = j && j.count;
      if (raw == null || raw === '') return;
      const digits = String(raw).replace(/[^\d]/g, '');
      if (n) n.textContent = digits ? (base + Number(digits)).toLocaleString('it-IT') : String(raw);
      el.removeAttribute('hidden');
    })
    .catch(() => {});
})();

// infografiche iSINAPSi: dal pool pertinente della pagina (JSON in #info-pool) si ripescano a caso 4 o 5 schemi a ogni visita.
// Senza JS resta il markup di base (i primi 4 pertinenti). I generici entrano solo se i pertinenti non bastano.
(() => {
  const box = document.querySelector('.infografiche'), el = document.getElementById('info-pool'); if (!box || !el) return;
  let pool; try { pool = JSON.parse(el.textContent); } catch (e) { return; }
  const ul = box.querySelector('ul'); if (!ul || !Array.isArray(pool) || !pool.length) return;
  const pref = (document.documentElement.dataset.prefisso || '/').replace(/\/?$/, '/');
  const n = Math.min(pool.length, Math.random() < 0.5 ? 4 : 5);
  const chiave = pool.map(x => [x.s > 0 ? Math.min(x.s, 2) + Math.random() * 1.5 : Math.random() - 10, x]);
  const scelte = chiave.sort((a, b) => b[0] - a[0]).slice(0, n).map(c => c[1]);
  ul.textContent = '';
  scelte.forEach(x => {
    const li = document.createElement('li'), fg = document.createElement('figure'), im = new Image();
    im.src = pref + 'assets/infografiche/' + encodeURIComponent(x.i) + '.svg'; im.width = 360; im.height = 225; im.alt = x.a; im.loading = 'lazy'; im.decoding = 'async';
    fg.append(im); li.append(fg); ul.append(li);
  });
})();
