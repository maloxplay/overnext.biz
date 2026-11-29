// overnext.biz — JS minimo: contenuti esterni solo su clic, contatori iSINAPSi aggiornati dal file locale data/downloads.json
document.addEventListener('click', e => {
  const b = e.target.closest('.clic button'); if (!b) return;
  const box = b.parentElement, f = document.createElement('iframe');
  if (box.dataset.tipo === 'yt') { f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(box.dataset.id) + '?autoplay=1'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; }
  else { f.src = box.dataset.src; f.style.aspectRatio = 'auto'; f.style.height = (box.dataset.h || 600) + 'px'; }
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
