// overnext.biz — home dinamica, vanilla, nessuna libreria.
// 1) pioggia Matrix: un solo canvas nell'hero, ~30 fps, in pausa se la scheda è nascosta o l'hero è fuori vista
// 2) mascotte che insegue il puntatore (mouse) o l'ultimo tocco (touch), solo transform
// 3) rivelazione delle sezioni allo scroll e contatore animato (una sola volta)
// Con "riduci movimento": pioggia statica, mascotte ferma, nessuna animazione.
(() => {
  const doc = document, root = doc.documentElement;
  const pref = (root.dataset.prefisso || '/').replace(/\/?$/, '/');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const touchPrimario = matchMedia('(pointer: coarse)').matches;
  const hero = doc.querySelector('.eroe');

  /* ---------- 1. pioggia Matrix ---------- */
  const canvas = doc.querySelector('canvas.pioggia');
  if (canvas && hero && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const GLIFI = '01234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ<>/{}[]=+*#%$&';
    const FPS = touchPrimario ? 24 : 30;
    const CELLA = 18;                               // px CSS per colonna/riga
    const MAX_COLONNE = 90;
    let dpr = 1, W = 0, H = 0, cw = 0, ch = 0, cwp = 0, chp = 0, righe = 0;
    let verde, testa;                               // atlanti dei glifi (canvas fuori schermo)
    let col = [], attivo = false, visibile = true, raf = 0, ultimo = 0, costo = 0, nCosto = 0, passo = 1000 / FPS;

    const atlante = colore => {                     // un glifo per cella, già alla risoluzione del canvas (niente sfocatura)
      const a = doc.createElement('canvas'); a.width = cwp * GLIFI.length; a.height = chp;
      const c = a.getContext('2d');
      c.font = `700 ${Math.round(chp * 0.82)}px "JetBrains Mono",ui-monospace,Consolas,Menlo,monospace`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = colore;
      for (let i = 0; i < GLIFI.length; i++) c.fillText(GLIFI[i], cwp * i + cwp / 2, chp / 2 + 1);
      return a;
    };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const nuovaColonna = (x, iniziale) => ({ x, y: iniziale ? -rnd(0, righe) : -rnd(2, righe * 0.6), v: rnd(5, 13) });
    const disegna = (img, x, r) => {
      const g = (Math.random() * GLIFI.length) | 0;
      ctx.clearRect(x * cw, r * ch, cw, ch);
      ctx.drawImage(img, g * cwp, 0, cwp, chp, x * cw, r * ch, cw, ch);
    };

    const misura = () => {
      W = hero.clientWidth; H = hero.clientHeight;
      dpr = touchPrimario ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      cw = Math.max(CELLA, Math.ceil(W / MAX_COLONNE)); ch = CELLA;           // celle intere in px CSS
      cwp = Math.round(cw * dpr); chp = Math.round(ch * dpr);
      righe = Math.ceil(H / ch);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      verde = atlante('#00FF41'); testa = atlante('#d8ffe3');
      col = Array.from({ length: Math.ceil(W / cw) }, (_, i) => nuovaColonna(i, true));
      ctx.clearRect(0, 0, W, H);
    };

    const passoPioggia = dt => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.085)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < col.length; i++) {
        const c = col[i], prima = Math.floor(c.y);
        c.y += c.v * dt;
        const ora = Math.floor(c.y);
        if (ora === prima) continue;
        if (prima >= 0 && prima < righe) disegna(verde, i, prima);
        if (ora >= 0 && ora < righe) disegna(testa, i, ora);
        if (ora > righe + 6 && Math.random() > 0.97) col[i] = nuovaColonna(i, false);
      }
    };

    const quadroStatico = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      for (let i = 0; i < col.length; i++) {
        const lung = 3 + ((Math.random() * righe * 0.5) | 0), r0 = (Math.random() * righe) | 0;
        for (let k = 0; k < lung; k++) {
          const r = r0 - k; if (r < 0) break;
          ctx.globalAlpha = Math.max(0.08, 1 - k / lung);
          disegna(k === 0 ? testa : verde, i, r);
        }
      }
      ctx.globalAlpha = 1;
    };

    const ciclo = t => {
      raf = 0;
      if (!attivo || !visibile || doc.hidden) return;
      raf = requestAnimationFrame(ciclo);
      const dtms = t - ultimo;
      if (dtms < passo - 2) return;
      ultimo = t;
      const t0 = performance.now();
      passoPioggia(Math.min(dtms, 100) / 1000);
      // se il disegno costa troppo (telefoni lenti) scende a ~15 fps
      costo += performance.now() - t0; nCosto++;
      if (nCosto === 45) { if (costo / nCosto > 7) passo = 1000 / 15; costo = 0; nCosto = 0; }
    };
    const avvia = () => { if (!raf && attivo && visibile && !doc.hidden) { ultimo = performance.now(); raf = requestAnimationFrame(ciclo); } };

    const imposta = () => {
      misura();
      if (reduce.matches) { attivo = false; quadroStatico(); } else { attivo = true; avvia(); }
    };
    const pronto = (doc.fonts && doc.fonts.load) ? Promise.race([doc.fonts.load('700 16px "JetBrains Mono"'), new Promise(r => setTimeout(r, 1200))]) : Promise.resolve();
    pronto.catch(() => {}).then(() => {
      imposta();
      // l'altezza dell'hero può cambiare con la barra del browser mobile: si rimisura solo se cambia la larghezza o l'altezza di molto
      let w0 = W, h0 = H, tm = 0;
      new ResizeObserver(() => {
        clearTimeout(tm);
        tm = setTimeout(() => { if (Math.abs(hero.clientWidth - w0) > 1 || Math.abs(hero.clientHeight - h0) > 90) { w0 = hero.clientWidth; h0 = hero.clientHeight; imposta(); } }, 200);
      }).observe(hero);
      new IntersectionObserver(es => { visibile = es[0].isIntersecting; if (visibile) avvia(); }).observe(hero);
      doc.addEventListener('visibilitychange', () => { if (!doc.hidden) avvia(); });
      reduce.addEventListener('change', imposta);
    });
  }

  /* ---------- 2. mascotte che segue ---------- */
  const mascotte = doc.createElement('div');
  mascotte.className = 'mascotte-segue'; mascotte.setAttribute('aria-hidden', 'true');
  const img = new Image(); img.alt = ''; img.decoding = 'async';
  img.src = pref + 'img/brand/cyberdoc-64.webp'; img.srcset = pref + 'img/brand/cyberdoc-64.webp 1x, ' + pref + 'img/brand/cyberdoc-128.webp 2x';
  mascotte.append(img); doc.body.append(mascotte);

  let mx = 0, my = 0, tx = 0, ty = 0, vx = 0, mRaf = 0, mUlt = 0, riposo = 0, modo = 'riposo';
  const meta = () => (mascotte.offsetWidth || 56) / 2;
  const posRiposo = () => { const m = meta(); return [innerWidth - m - 16, innerHeight - m - (innerWidth <= 760 ? 74 : 24)]; };
  const limita = (x, y) => { const m = meta(); return [Math.max(m, Math.min(innerWidth - m, x)), Math.max(m + 60, Math.min(innerHeight - m, y))]; };
  const applica = () => { mascotte.style.transform = `translate3d(${(mx - meta()).toFixed(1)}px,${(my - meta()).toFixed(1)}px,0) rotate(${Math.max(-14, Math.min(14, vx * 0.5)).toFixed(1)}deg)`; };
  const anima = t => {
    mRaf = 0;
    const dt = Math.min((t - mUlt) / 1000, 0.05) || 0.016; mUlt = t;
    const k = 1 - Math.exp(-dt * 7);                 // easing esponenziale indipendente dal frame rate
    const px = mx; mx += (tx - mx) * k; my += (ty - my) * k; vx += ((mx - px) - vx) * 0.25;
    applica();
    if (Math.abs(tx - mx) > 0.4 || Math.abs(ty - my) > 0.4 || Math.abs(vx) > 0.05) mRaf = requestAnimationFrame(anima);
    else { vx = 0; applica(); }
  };
  const muovi = (x, y, subito) => { [tx, ty] = limita(x, y); if (subito) { mx = tx; my = ty; applica(); } if (!mRaf) { mUlt = performance.now(); mRaf = requestAnimationFrame(anima); } };
  const vaiRiposo = subito => { const [x, y] = posRiposo(); modo = 'riposo'; mascotte.classList.add('riposo'); muovi(x, y, subito); };

  if (reduce.matches) {
    mascotte.classList.add('ferma', 'visibile'); vaiRiposo(true);
    addEventListener('resize', () => vaiRiposo(true), { passive: true });
  } else {
    if (touchPrimario) { mascotte.classList.add('visibile'); vaiRiposo(true); }
    doc.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      if (modo !== 'segue') { modo = 'segue'; mascotte.classList.remove('riposo'); }
      if (!mascotte.classList.contains('visibile')) { mascotte.classList.add('visibile'); muovi(e.clientX + 26, e.clientY + 26, true); return; }
      muovi(e.clientX + 26, e.clientY + 26);
    }, { passive: true });
    doc.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      modo = 'tocco'; mascotte.classList.remove('riposo'); mascotte.classList.add('visibile');
      muovi(e.clientX + 6, e.clientY - 44);
      clearTimeout(riposo); riposo = setTimeout(() => vaiRiposo(false), 3500);
    }, { passive: true });
    doc.documentElement.addEventListener('mouseleave', () => { if (modo === 'segue') mascotte.classList.remove('visibile'); });
    doc.documentElement.addEventListener('mouseenter', () => { if (modo === 'segue') mascotte.classList.add('visibile'); });
    addEventListener('resize', () => { if (modo === 'riposo') vaiRiposo(true); }, { passive: true });
    doc.addEventListener('visibilitychange', () => { if (doc.hidden && mRaf) { cancelAnimationFrame(mRaf); mRaf = 0; mx = tx; my = ty; applica(); } });
  }

  /* ---------- 3. scroll: rivelazione e contatore ---------- */
  if (!reduce.matches && 'IntersectionObserver' in window) {
    root.classList.add('js');
    const bersagli = doc.querySelectorAll('main .sez .titolo, main .scheda, main .pilastro, main .giochi .col, main .prove .live');
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const el = en.target; el.classList.add('rv-on'); io.unobserve(el); setTimeout(() => { el.style.transitionDelay = ''; }, 1000); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    bersagli.forEach((el, i) => { el.classList.add('rv'); el.style.transitionDelay = (i % 3) * 70 + 'ms'; io.observe(el); });

    const conta = doc.querySelectorAll('[data-conta]');
    const ioc = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return; ioc.unobserve(en.target);
      const el = en.target, n = Number(el.dataset.conta) || 0, t0 = performance.now(), D = 900;
      const f = t => { const p = Math.min(1, (t - t0) / D); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); else el.textContent = n; };
      el.textContent = '0'; requestAnimationFrame(f);
    }), { threshold: 0.6 });
    conta.forEach(el => ioc.observe(el));
  }
})();
