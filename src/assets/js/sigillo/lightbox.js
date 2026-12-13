// Ingrandimento a schermo intero per le immagini con <a data-zoom href="file-originale">.
// Senza JavaScript resta il link all'originale. Con JavaScript: apre l'immagine alla risoluzione nativa,
// zoom con rotella o pizzico, trascinamento per spostarsi, pulsanti +, −, 100%, Adatta, chiusura con Esc o con il pulsante.
const MIN = 0.1;
const MAX = 6;

function crea() {
  const d = document.createElement('dialog');
  d.className = 'zoom-dialogo';
  d.setAttribute('aria-label', 'Immagine ingrandita');
  d.innerHTML = '<div class="zoom-barra"><span class="zoom-titolo" id="zoom-titolo"></span><div class="zoom-comandi" role="group" aria-label="Comandi dello zoom">' +
    '<button type="button" data-az="meno" aria-label="Riduci">−</button><output class="zoom-livello" aria-live="polite">100%</output><button type="button" data-az="piu" aria-label="Ingrandisci">+</button>' +
    '<button type="button" data-az="nativa">100%</button><button type="button" data-az="adatta">Adatta</button>' +
    '<a class="zoom-apri" data-az="apri" target="_blank" rel="noopener">Apri il file</a>' +
    '<button type="button" data-az="chiudi" class="zoom-chiudi" aria-label="Chiudi">Chiudi ✕</button></div></div>' +
    '<div class="zoom-scena" tabindex="0" role="group" aria-label="Immagine: trascina per spostarla, rotella o pizzico per lo zoom, frecce per scorrere"><div class="zoom-tela"><img alt="" draggable="false"></div></div>' +
    '<p class="zoom-aiuto">Rotella o pizzico per lo zoom · trascina per spostarti · tasti + − 0 1 · Esc per chiudere</p>';
  document.body.appendChild(d);
  return d;
}

export function avviaZoom() {
  const link = document.querySelectorAll('a[data-zoom]');
  if (!link.length || typeof HTMLDialogElement === 'undefined') return;
  let dlg = null;
  let scena; let img; let livello; let titolo; let apri;
  let scala = 1; let nat = { w: 0, h: 0 }; let ultimo = null;
  const puntatori = new Map();
  let pizzico = null; let trascina = null;

  function applica(nuova, px, py) {
    const s = Math.min(MAX, Math.max(MIN, nuova));
    const x = px ?? scena.clientWidth / 2; const y = py ?? scena.clientHeight / 2;
    const cx = (scena.scrollLeft + x) / scala; const cy = (scena.scrollTop + y) / scala;
    scala = s;
    img.style.width = Math.round(nat.w * scala) + 'px';
    img.style.height = Math.round(nat.h * scala) + 'px';
    scena.scrollLeft = cx * scala - x; scena.scrollTop = cy * scala - y;
    livello.textContent = Math.round(scala * 100) + '%';
  }
  const adatta = () => applica(Math.min(scena.clientWidth / nat.w, scena.clientHeight / nat.h, 1));
  function chiudi() { if (dlg?.open) dlg.close(); }

  function apriZoom(a) {
    if (!dlg) {
      dlg = crea();
      scena = dlg.querySelector('.zoom-scena'); img = dlg.querySelector('img'); livello = dlg.querySelector('.zoom-livello');
      titolo = dlg.querySelector('.zoom-titolo'); apri = dlg.querySelector('[data-az=apri]');
      dlg.addEventListener('click', (e) => {
        const az = e.target.closest?.('[data-az]')?.dataset.az;
        if (az === 'chiudi' || e.target === dlg) chiudi();
        else if (az === 'piu') applica(scala * 1.25);
        else if (az === 'meno') applica(scala / 1.25);
        else if (az === 'nativa') applica(1);
        else if (az === 'adatta') adatta();
      });
      dlg.addEventListener('close', () => { document.documentElement.classList.remove('zoom-aperto'); ultimo?.focus?.(); });
      dlg.addEventListener('keydown', (e) => {
        if (e.key === '+' || e.key === '=') { applica(scala * 1.25); e.preventDefault(); }
        else if (e.key === '-' || e.key === '_') { applica(scala / 1.25); e.preventDefault(); }
        else if (e.key === '0') { adatta(); e.preventDefault(); }
        else if (e.key === '1') { applica(1); e.preventDefault(); }
      });
      scena.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = scena.getBoundingClientRect();
        applica(scala * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      }, { passive: false });
      scena.addEventListener('pointerdown', (e) => {
        scena.setPointerCapture(e.pointerId);
        puntatori.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (puntatori.size === 2) {
          const [p, q] = [...puntatori.values()];
          pizzico = { d: Math.hypot(p.x - q.x, p.y - q.y), s: scala };
          trascina = null;
        } else trascina = { x: e.clientX, y: e.clientY, sl: scena.scrollLeft, st: scena.scrollTop };
      });
      scena.addEventListener('pointermove', (e) => {
        if (!puntatori.has(e.pointerId)) return;
        puntatori.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (puntatori.size === 2 && pizzico) {
          const [p, q] = [...puntatori.values()];
          const r = scena.getBoundingClientRect();
          applica(pizzico.s * (Math.hypot(p.x - q.x, p.y - q.y) / pizzico.d), (p.x + q.x) / 2 - r.left, (p.y + q.y) / 2 - r.top);
        } else if (trascina) {
          scena.scrollLeft = trascina.sl - (e.clientX - trascina.x);
          scena.scrollTop = trascina.st - (e.clientY - trascina.y);
        }
      });
      const fine = (e) => { puntatori.delete(e.pointerId); pizzico = null; trascina = null; if (puntatori.size === 1) { const [p] = [...puntatori.values()]; trascina = { x: p.x, y: p.y, sl: scena.scrollLeft, st: scena.scrollTop }; } };
      scena.addEventListener('pointerup', fine);
      scena.addEventListener('pointercancel', fine);
    }
    ultimo = a;
    const miniatura = a.querySelector('img');
    titolo.textContent = miniatura?.dataset.titolo || 'Locandina del giorno';
    apri.href = a.href;
    img.alt = miniatura?.alt || '';
    nat = { w: Number(a.dataset.larghezza) || 0, h: Number(a.dataset.altezza) || 0 };
    document.documentElement.classList.add('zoom-aperto');
    dlg.showModal();
    const pronta = () => {
      nat = { w: img.naturalWidth || nat.w, h: img.naturalHeight || nat.h };
      applica(1, 0, 0);
      scena.scrollLeft = 0; scena.scrollTop = 0;
      scena.focus({ preventScroll: true });
    };
    if (img.getAttribute('src') !== a.href) { img.onload = pronta; img.src = a.href; } else pronta();
  }

  for (const a of link) {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // l'utente vuole il link normale
      e.preventDefault();
      apriZoom(a);
    });
  }
}
