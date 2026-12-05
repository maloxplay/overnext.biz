/* OVERBALZOLO — tennis da tavolo arcade, orizzontale o verticale — overnext */
(() => {
  const canvas = document.getElementById('overbalzolo-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const wrap = document.getElementById('overbalzolo');
  const statoEl = document.getElementById('overbalzolo-stato');
  const tastiEl = document.getElementById('overbalzolo-tasti');
  const orientBtn = document.getElementById('overbalzolo-orient');
  const modeBtns = document.querySelectorAll('[data-overbalzolo-mode]');

  const PADDLE_THICK = 14;
  const PADDLE_LEN = 86;
  const PADDLE_MARGIN = 28;
  const BALL_R = 24;
  const GOAL = 11;
  const CYAN = '#00E5FF';
  const MAGENTA = '#FF2BD6';
  const SPEED_PADDLE = 420;
  const SPEED_BALL = 340;
  const SPEED_MAX = 560;
  const CPU_SPEED = 280;
  const CPU_REACT = 0.11;
  const CPU_ERR = 18;

  const TASTI = {
    horizWide: '<b>W</b>/<b>S</b> racchetta sinistra · frecce racchetta destra (in solitario anche per te) · <b>Spazio</b> serve e pausa · mouse o dito',
    horizNarrow: 'Trascina la racchetta · tocca o <b>Spazio</b> per servire',
    vertWide: '<b>←</b>/<b>→</b> racchetta in basso (in solitario anche <b>A</b>/<b>D</b>) · <b>A</b>/<b>D</b> racchetta in alto · <b>Spazio</b> serve e pausa · mouse o dito',
    vertNarrow: 'Trascina la racchetta in basso · tocca o <b>Spazio</b> per servire',
  };
  const ORIENT_LABEL = { auto: 'Campo auto', horiz: 'Campo orizzontale', vert: 'Campo verticale' };

  let W = 800;
  let H = 450;
  let vertical = false;
  let forceLayout = null; // null | 'horiz' | 'vert'
  let layout = 'horiz';

  const you = { x: 0, y: 0, w: PADDLE_THICK, h: PADDLE_LEN, color: CYAN };
  const opp = { x: 0, y: 0, w: PADDLE_THICK, h: PADDLE_LEN, color: MAGENTA };
  const ball = { x: 400, y: 225, vx: 0, vy: 0, rot: 0, sx: 1, sy: 1 };

  let scoreYou = 0;
  let scoreOpp = 0;
  let mode = 'cpu';
  let launched = false;
  let paused = false;
  let ended = null; // 'you' | 'opp'
  let serveDir = 1; // +1 dal giocatore 1 verso l'avversario
  let keys = Object.create(null);
  let lastTime = 0;
  let audioContext = null;
  const pointers = new Map();
  let cpuTarget = 0;
  let cpuTimer = 0;
  let resizeTick = 0;
  let testDrive = false;

  const mascot = new Image();
  let mascotOk = false;
  mascot.onload = () => { mascotOk = true; };
  mascot.src = (document.documentElement.dataset.prefisso || '/') + 'img/giochi/overbalzolo-mascotte.png';

  function detectLayout() {
    if (forceLayout === 'vert' || forceLayout === 'horiz') return forceLayout;
    return window.innerHeight > window.innerWidth ? 'vert' : 'horiz';
  }

  function compactHelp() {
    return window.matchMedia('(max-width:760px), (max-height:520px)').matches;
  }

  function setIstruzioni() {
    if (!tastiEl) return;
    const compact = compactHelp();
    tastiEl.innerHTML = vertical
      ? (compact ? TASTI.vertNarrow : TASTI.vertWide)
      : (compact ? TASTI.horizNarrow : TASTI.horizWide);
  }

  function setOrientLabel() {
    if (!orientBtn) return;
    const key = forceLayout || 'auto';
    orientBtn.textContent = ORIENT_LABEL[key];
    orientBtn.classList.toggle('attivo', forceLayout !== null);
    orientBtn.setAttribute('aria-pressed', forceLayout !== null ? 'true' : 'false');
  }

  function updateAria() {
    canvas.setAttribute(
      'aria-label',
      vertical
        ? 'Schermo di gioco di OVERBALZOLO: campo verticale, racchette in alto e in basso, mascotte overnext come pallina'
        : 'Schermo di gioco di OVERBALZOLO: campo orizzontale, racchette a sinistra e a destra, mascotte overnext come pallina'
    );
  }

  function applyDims(next) {
    layout = next;
    vertical = next === 'vert';
    W = vertical ? 450 : 800;
    H = vertical ? 800 : 450;
    if (wrap) {
      wrap.classList.toggle('verticale', vertical);
      wrap.classList.toggle('orizzontale', !vertical);
      wrap.dataset.layout = layout;
    }
  }

  function snapshotState() {
    return {
      play: vertical ? (H - ball.y) : ball.x,
      trans: vertical ? ball.x : ball.y,
      vPlay: vertical ? -ball.vy : ball.vx,
      vTrans: vertical ? ball.vx : ball.vy,
      youT: vertical ? you.x + PADDLE_LEN / 2 : you.y + PADDLE_LEN / 2,
      oppT: vertical ? opp.x + PADDLE_LEN / 2 : opp.y + PADDLE_LEN / 2,
      rot: ball.rot,
      sx: ball.sx,
      sy: ball.sy,
    };
  }

  function restoreState(s) {
    if (vertical) {
      ball.x = s.trans;
      ball.y = H - s.play;
      ball.vx = s.vTrans;
      ball.vy = -s.vPlay;
    } else {
      ball.x = s.play;
      ball.y = s.trans;
      ball.vx = s.vPlay;
      ball.vy = s.vTrans;
    }
    ball.rot = s.rot;
    ball.sx = s.sx;
    ball.sy = s.sy;
    placePaddles(s.youT, s.oppT);
    clampPaddle(you);
    clampPaddle(opp);
    const minX = BALL_R;
    const maxX = W - BALL_R;
    const minY = BALL_R;
    const maxY = H - BALL_R;
    ball.x = Math.max(minX, Math.min(maxX, ball.x));
    ball.y = Math.max(minY, Math.min(maxY, ball.y));
  }

  function placePaddles(youT, oppT) {
    if (vertical) {
      you.w = PADDLE_LEN;
      you.h = PADDLE_THICK;
      opp.w = PADDLE_LEN;
      opp.h = PADDLE_THICK;
      you.y = H - PADDLE_MARGIN - PADDLE_THICK;
      opp.y = PADDLE_MARGIN;
      you.x = (youT != null ? youT : W / 2) - PADDLE_LEN / 2;
      opp.x = (oppT != null ? oppT : W / 2) - PADDLE_LEN / 2;
    } else {
      you.w = PADDLE_THICK;
      you.h = PADDLE_LEN;
      opp.w = PADDLE_THICK;
      opp.h = PADDLE_LEN;
      you.x = PADDLE_MARGIN;
      opp.x = W - PADDLE_MARGIN - PADDLE_THICK;
      you.y = (youT != null ? youT : H / 2) - PADDLE_LEN / 2;
      opp.y = (oppT != null ? oppT : H / 2) - PADDLE_LEN / 2;
    }
    clampPaddle(you);
    clampPaddle(opp);
  }

  function resetPaddles() {
    placePaddles(vertical ? W / 2 : H / 2, vertical ? W / 2 : H / 2);
  }

  function switchLayout(next) {
    const dest = next || detectLayout();
    if (dest === layout) {
      setIstruzioni();
      fitCanvas();
      return;
    }
    const snap = snapshotState();
    const wasLive = launched && !ended;
    applyDims(dest);
    restoreState(snap);
    if (wasLive) paused = true;
    else if (!ended) holdBall();
    cpuTarget = vertical ? ball.x : ball.y;
    cpuTimer = 0;
    lastTime = 0;
    setIstruzioni();
    setStato();
    updateAria();
    fitCanvas();
    draw();
  }

  function holdBall() {
    launched = false;
    const fromYou = serveDir > 0;
    const p = fromYou ? you : opp;
    if (vertical) {
      ball.x = p.x + p.w / 2;
      ball.y = fromYou ? p.y - BALL_R - 8 : p.y + p.h + BALL_R + 8;
    } else {
      ball.x = fromYou ? p.x + p.w + BALL_R + 8 : p.x - BALL_R - 8;
      ball.y = p.y + p.h / 2;
    }
    ball.vx = 0;
    ball.vy = 0;
    ball.rot = 0;
    ball.sx = 1;
    ball.sy = 1;
  }

  function serve() {
    if (ended || paused || launched) return;
    const speed = SPEED_BALL;
    const ang = (Math.random() * 0.6 - 0.3);
    const side = Math.sign(Math.sin(ang) || (Math.random() < 0.5 ? 1 : -1)) || 1;
    if (vertical) {
      ball.vy = -serveDir * speed * Math.cos(ang);
      ball.vx = speed * Math.sin(ang);
      if (Math.abs(ball.vx) < 80) ball.vx = 80 * side;
    } else {
      ball.vx = serveDir * speed * Math.cos(ang);
      ball.vy = speed * Math.sin(ang);
      if (Math.abs(ball.vy) < 80) ball.vy = 80 * side;
    }
    launched = true;
    beep(440, 'square', 0.08);
    setStato();
  }

  function restart() {
    scoreYou = 0;
    scoreOpp = 0;
    ended = null;
    paused = false;
    serveDir = Math.random() < 0.5 ? 1 : -1;
    resetPaddles();
    holdBall();
    setStato();
  }

  function togglePause() {
    if (ended) return;
    if (!launched) {
      serve();
      return;
    }
    paused = !paused;
    beep(440, 'square', 0.08);
    setStato();
  }

  function setStato() {
    if (!statoEl) return;
    if (ended) {
      const msg = ended === 'you'
        ? (mode === 'cpu' ? 'HAI VINTO' : 'GIOCATORE 1 VINCE')
        : (mode === 'cpu' ? 'LA CPU VINCE' : 'GIOCATORE 2 VINCE');
      statoEl.textContent = msg + ' — Spazio o tocca per ricominciare';
      return;
    }
    if (paused) {
      statoEl.textContent = 'IN PAUSA — Spazio per riprendere';
      return;
    }
    if (!launched) {
      statoEl.textContent = 'Spazio o clic per servire';
      return;
    }
    statoEl.textContent = mode === 'cpu' ? '1 giocatore contro la CPU' : '2 giocatori in locale';
  }

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    modeBtns.forEach((b) => b.classList.toggle('attivo', b.dataset.overbalzoloMode === mode));
    restart();
  }

  function cycleOrient() {
    forceLayout = forceLayout === null ? 'horiz' : forceLayout === 'horiz' ? 'vert' : null;
    setOrientLabel();
    switchLayout(detectLayout());
  }

  function initAudio() {
    try {
      if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();
    } catch { /* audio opzionale */ }
  }

  function beep(freq, type, dur) {
    try {
      initAudio();
      if (!audioContext) return;
      const o = audioContext.createOscillator();
      const g = audioContext.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, audioContext.currentTime);
      g.gain.setValueAtTime(0.07, audioContext.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + dur);
      o.connect(g);
      g.connect(audioContext.destination);
      o.start();
      o.stop(audioContext.currentTime + dur);
    } catch { /* audio opzionale */ }
  }

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    const pxW = Math.round(cssW * dpr);
    const pxH = Math.round(cssH * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
    ctx.setTransform(pxW / W, 0, 0, pxH / H, 0, 0);
  }

  function toLogical(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left) * (W / r.width),
      y: (clientY - r.top) * (H / r.height),
    };
  }

  function clampPaddle(p) {
    if (vertical) p.x = Math.max(8, Math.min(W - PADDLE_LEN - 8, p.x));
    else p.y = Math.max(8, Math.min(H - PADDLE_LEN - 8, p.y));
  }

  /* Intersezione ragggio-AABB in [0, 1]. Espandere il rettangolo di BALL_R. */
  function rayAabb(ox, oy, dx, dy, minX, minY, maxX, maxY) {
    let t0 = 0;
    let t1 = 1;
    const axes = [[dx, ox, minX, maxX], [dy, oy, minY, maxY]];
    for (let i = 0; i < axes.length; i++) {
      const d = axes[i][0];
      const o = axes[i][1];
      const mn = axes[i][2];
      const mx = axes[i][3];
      if (Math.abs(d) < 1e-12) {
        if (o < mn || o > mx) return null;
      } else {
        let u0 = (mn - o) / d;
        let u1 = (mx - o) / d;
        if (u0 > u1) { const tmp = u0; u0 = u1; u1 = tmp; }
        t0 = Math.max(t0, u0);
        t1 = Math.min(t1, u1);
        if (t0 > t1) return null;
      }
    }
    return t0;
  }

  /* towardOpp = questa è la racchetta del giocatore 1 (rimbalzo verso l'avversario).
     Ci si avvicina alla racchetta 1 se la palla scende (verticale) o va a sinistra (orizzontale).
     Il test opposto (invertito) faceva attraversare la racchetta 2/CPU. */
  function approachingPaddle(p, towardOpp, x0, y0) {
    if (vertical) {
      if (towardOpp) return ball.vy > 0 || (ball.y - y0) > 0;
      return ball.vy < 0 || (ball.y - y0) < 0;
    }
    if (towardOpp) return ball.vx < 0 || (ball.x - x0) < 0;
    return ball.vx > 0 || (ball.x - x0) > 0;
  }

  function alreadyPastPaddle(p, towardOpp, x0, y0) {
    if (vertical) {
      if (towardOpp) return y0 > p.y + p.h + BALL_R;
      return y0 < p.y - BALL_R;
    }
    if (towardOpp) return x0 < p.x - BALL_R;
    return x0 > p.x + p.w + BALL_R;
  }

  function hitsPaddleSweep(p, x0, y0, x1, y1) {
    const minX = p.x - BALL_R;
    const maxX = p.x + p.w + BALL_R;
    const minY = p.y - BALL_R;
    const maxY = p.y + p.h + BALL_R;
    const inside = (x, y) => x >= minX && x <= maxX && y >= minY && y <= maxY;
    if (inside(x0, y0) || inside(x1, y1)) return 0;
    return rayAabb(x0, y0, x1 - x0, y1 - y0, minX, minY, maxX, maxY);
  }

  function bouncePaddle(p, towardOpp, x0, y0) {
    if (!approachingPaddle(p, towardOpp, x0, y0)) return false;
    if (alreadyPastPaddle(p, towardOpp, x0, y0)) return false;
    const tHit = hitsPaddleSweep(p, x0, y0, ball.x, ball.y);
    if (tHit == null) return false;
    const speed = Math.min(SPEED_MAX, Math.hypot(ball.vx, ball.vy) * 1.06 + 12);
    if (vertical) {
      const hit = (ball.x - (p.x + p.w / 2)) / (p.w / 2);
      const clamped = Math.max(-0.85, Math.min(0.85, hit));
      const ang = clamped * 0.85;
      ball.vy = (towardOpp ? -1 : 1) * speed * Math.cos(ang);
      ball.vx = speed * Math.sin(ang);
      ball.y = towardOpp ? p.y - BALL_R : p.y + p.h + BALL_R;
      ball.sx = 1.28;
      ball.sy = 0.72;
    } else {
      const hit = (ball.y - (p.y + p.h / 2)) / (p.h / 2);
      const clamped = Math.max(-0.85, Math.min(0.85, hit));
      const ang = clamped * 0.85;
      ball.vx = (towardOpp ? 1 : -1) * speed * Math.cos(ang);
      ball.vy = speed * Math.sin(ang);
      ball.x = towardOpp ? p.x + p.w + BALL_R : p.x - BALL_R;
      ball.sx = 0.72;
      ball.sy = 1.28;
    }
    beep(towardOpp ? 330 : 280, 'square', 0.05);
    return true;
  }

  function point(toOpp) {
    if (toOpp) scoreOpp++; else scoreYou++;
    const lead = toOpp ? scoreOpp : scoreYou;
    const trail = toOpp ? scoreYou : scoreOpp;
    if (lead >= GOAL && lead - trail >= 2) {
      ended = toOpp ? 'opp' : 'you';
      launched = false;
      beep(ended === 'you' ? 523 : 196, 'square', 0.25);
      setStato();
      return;
    }
    serveDir = toOpp ? -1 : 1;
    holdBall();
    beep(180, 'square', 0.12);
    setStato();
  }

  function stepCpu(dt) {
    if (mode !== 'cpu') return;
    cpuTimer -= dt;
    const incoming = vertical ? ball.vy < 0 : ball.vx > 0;
    if (cpuTimer <= 0) {
      cpuTimer = CPU_REACT + Math.random() * 0.05;
      const axis = vertical ? ball.x : ball.y;
      const mid = vertical ? W / 2 : H / 2;
      cpuTarget = (incoming || !launched) ? axis + (Math.random() * 2 - 1) * CPU_ERR : mid + (Math.random() * 2 - 1) * 20;
    }
    const center = vertical ? opp.x + opp.w / 2 : opp.y + opp.h / 2;
    const diff = cpuTarget - center;
    const max = CPU_SPEED * dt;
    if (Math.abs(diff) > 4) {
      const delta = Math.max(-max, Math.min(max, diff));
      if (vertical) opp.x += delta;
      else opp.y += delta;
      clampPaddle(opp);
    }
  }

  function movePaddle(p, dir, dt) {
    const delta = SPEED_PADDLE * dt * dir;
    if (vertical) p.x += delta;
    else p.y += delta;
  }

  function stepMotion(dt) {
    if (vertical) {
      if (keys.ArrowLeft || (mode === 'cpu' && keys.KeyA)) movePaddle(you, -1, dt);
      if (keys.ArrowRight || (mode === 'cpu' && keys.KeyD)) movePaddle(you, 1, dt);
      if (mode === 'due') {
        if (keys.KeyA) movePaddle(opp, -1, dt);
        if (keys.KeyD) movePaddle(opp, 1, dt);
      }
    } else {
      if (keys.KeyW || (mode === 'cpu' && keys.ArrowUp)) movePaddle(you, -1, dt);
      if (keys.KeyS || (mode === 'cpu' && keys.ArrowDown)) movePaddle(you, 1, dt);
      if (mode === 'due') {
        if (keys.ArrowUp) movePaddle(opp, -1, dt);
        if (keys.ArrowDown) movePaddle(opp, 1, dt);
      }
    }
    clampPaddle(you);
    clampPaddle(opp);

    if (!launched && !ended) {
      holdBall();
      launched = false;
      return;
    }
    if (!launched || paused || ended) return;

    stepCpu(dt);

    const dist = Math.hypot(ball.vx, ball.vy) * dt;
    const steps = Math.max(1, Math.ceil(dist / 4));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (!launched || ended) break;
      const x0 = ball.x;
      const y0 = ball.y;
      ball.x += ball.vx * sdt;
      ball.y += ball.vy * sdt;
      const spin = Math.hypot(ball.vx, ball.vy) * Math.sign((vertical ? ball.vy : ball.vx) || (ball.vx || ball.vy) || 1);
      ball.rot += (spin / BALL_R) * sdt * 0.9;

      if (vertical) {
        if (ball.x - BALL_R < 0) {
          ball.x = BALL_R;
          ball.vx = Math.abs(ball.vx);
          ball.sx = 0.72;
          ball.sy = 1.28;
          beep(220, 'square', 0.04);
        } else if (ball.x + BALL_R > W) {
          ball.x = W - BALL_R;
          ball.vx = -Math.abs(ball.vx);
          ball.sx = 0.72;
          ball.sy = 1.28;
          beep(220, 'square', 0.04);
        }
        bouncePaddle(you, true, x0, y0);
        bouncePaddle(opp, false, x0, y0);
        if (ball.y + BALL_R < 0) {
          point(false);
          break;
        }
        if (ball.y - BALL_R > H) {
          point(true);
          break;
        }
      } else {
        if (ball.y - BALL_R < 0) {
          ball.y = BALL_R;
          ball.vy = Math.abs(ball.vy);
          ball.sx = 1.28;
          ball.sy = 0.72;
          beep(220, 'square', 0.04);
        } else if (ball.y + BALL_R > H) {
          ball.y = H - BALL_R;
          ball.vy = -Math.abs(ball.vy);
          ball.sx = 1.28;
          ball.sy = 0.72;
          beep(220, 'square', 0.04);
        }
        bouncePaddle(you, true, x0, y0);
        bouncePaddle(opp, false, x0, y0);
        if (ball.x + BALL_R < 0) {
          point(true);
          break;
        }
        if (ball.x - BALL_R > W) {
          point(false);
          break;
        }
      }
    }

    ball.sx += (1 - ball.sx) * Math.min(1, dt * 10);
    ball.sy += (1 - ball.sy) * Math.min(1, dt * 10);
  }

  function drawCourt() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(8, H / 2);
      ctx.lineTo(W - 8, H / 2);
    } else {
      ctx.moveTo(W / 2, 8);
      ctx.lineTo(W / 2, H - 8);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (vertical) {
      ctx.fillStyle = MAGENTA;
      ctx.fillRect(0, 0, W, 4);
      ctx.fillStyle = CYAN;
      ctx.fillRect(0, H - 4, W, 4);
    } else {
      ctx.fillStyle = CYAN;
      ctx.fillRect(0, 0, 4, H);
      ctx.fillStyle = MAGENTA;
      ctx.fillRect(W - 4, 0, 4, H);
    }
  }

  function drawScores() {
    ctx.font = '700 48px "Courier New", Courier, monospace';
    ctx.textBaseline = 'middle';
    if (vertical) {
      ctx.fillStyle = CYAN;
      ctx.textAlign = 'left';
      ctx.fillText(String(scoreYou), 18, H / 2);
      ctx.fillStyle = MAGENTA;
      ctx.textAlign = 'right';
      ctx.fillText(String(scoreOpp), W - 18, H / 2);
    } else {
      ctx.textBaseline = 'top';
      ctx.fillStyle = CYAN;
      ctx.textAlign = 'right';
      ctx.fillText(String(scoreYou), W / 2 - 28, 16);
      ctx.fillStyle = MAGENTA;
      ctx.textAlign = 'left';
      ctx.fillText(String(scoreOpp), W / 2 + 28, 16);
    }
  }

  function drawPaddle(p) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = p.color;
    if (vertical) {
      if (p === you) ctx.fillRect(p.x, p.y, p.w, 3);
      else ctx.fillRect(p.x, p.y + p.h - 3, p.w, 3);
    } else {
      if (p === you) ctx.fillRect(p.x + p.w - 3, p.y, 3, p.h);
      else ctx.fillRect(p.x, p.y, 3, p.h);
    }
  }

  function drawBall() {
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.rot);
    ctx.scale(ball.sx, ball.sy);
    const s = BALL_R * 2;
    if (mascotOk) {
      ctx.drawImage(mascot, -s / 2, -s / 2, s, s);
    } else {
      ctx.fillStyle = CYAN;
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOverlay() {
    let title = '';
    let sub = '';
    if (ended === 'you') {
      title = mode === 'cpu' ? 'HAI VINTO' : 'GIOCATORE 1 VINCE';
      sub = 'SPAZIO o tocca per ricominciare';
    } else if (ended === 'opp') {
      title = mode === 'cpu' ? 'LA CPU VINCE' : 'GIOCATORE 2 VINCE';
      sub = 'SPAZIO o tocca per ricominciare';
    } else if (paused) {
      title = 'IN PAUSA';
      sub = 'SPAZIO per riprendere';
    } else if (!launched) {
      sub = 'SPAZIO o clic per servire';
    } else return;
    if (title) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (title) {
      ctx.font = vertical ? 'bold 32px "Courier New", Courier, monospace' : 'bold 36px "Courier New", Courier, monospace';
      ctx.fillStyle = '#fff';
      ctx.shadowColor = ended === 'opp' ? MAGENTA : CYAN;
      ctx.shadowBlur = 12;
      ctx.fillText(title, W / 2, H / 2 - 10);
      ctx.shadowBlur = 0;
    }
    if (sub) {
      ctx.font = '14px "Courier New", Courier, monospace';
      ctx.fillStyle = '#ddd';
      const subY = title ? H / 2 + 28 : (vertical ? H / 2 + 36 : H - 36);
      ctx.fillText(sub, W / 2, subY);
    }
  }

  function draw() {
    fitCanvas();
    drawCourt();
    drawScores();
    drawPaddle(opp);
    drawPaddle(you);
    drawBall();
    drawOverlay();
  }

  function frame(now) {
    const tnow = now * 0.001;
    let dt = lastTime ? tnow - lastTime : 0;
    lastTime = tnow;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (!testDrive && !paused) stepMotion(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function isGameKey(e) {
    return (
      e.code === 'Space' ||
      e.key === ' ' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'KeyW' ||
      e.code === 'KeyS' ||
      e.code === 'KeyA' ||
      e.code === 'KeyD' ||
      e.key === 'p' ||
      e.key === 'P'
    );
  }

  function onKeyDown(e) {
    if (!isGameKey(e)) return;
    e.preventDefault();
    if (e.repeat && (e.code === 'Space' || e.key === ' ' || e.key === 'p' || e.key === 'P')) return;
    initAudio();
    keys[e.code] = true;
    if (e.code === 'Space' || e.key === ' ' || e.key === 'p' || e.key === 'P') {
      if (ended) restart();
      else togglePause();
    }
  }

  function onKeyUp(e) {
    if (!isGameKey(e)) return;
    e.preventDefault();
    keys[e.code] = false;
  }

  function pointerPaddle(x, y) {
    if (vertical) {
      if (mode === 'due' && y < H / 2) {
        opp.x = x - opp.w / 2;
        clampPaddle(opp);
      } else {
        you.x = x - you.w / 2;
        clampPaddle(you);
      }
    } else if (mode === 'due' && x >= W / 2) {
      opp.y = y - opp.h / 2;
      clampPaddle(opp);
    } else {
      you.y = y - you.h / 2;
      clampPaddle(you);
    }
  }

  function onPointerDown(e) {
    initAudio();
    canvas.setPointerCapture?.(e.pointerId);
    const p = toLogical(e.clientX, e.clientY);
    pointers.set(e.pointerId, p);
    pointerPaddle(p.x, p.y);
    if (ended) {
      restart();
      return;
    }
    if (!launched && !paused) serve();
  }

  function onPointerMove(e) {
    const p = toLogical(e.clientX, e.clientY);
    if (pointers.has(e.pointerId) || e.buttons) pointerPaddle(p.x, p.y);
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
  }

  function onBlur() {
    if (launched && !ended && !paused) {
      paused = true;
      setStato();
    }
    keys = Object.create(null);
  }

  function onResize() {
    if (resizeTick) return;
    resizeTick = requestAnimationFrame(() => {
      resizeTick = 0;
      switchLayout(detectLayout());
      fitCanvas();
      draw();
    });
  }

  modeBtns.forEach((b) => {
    b.addEventListener('click', () => setMode(b.dataset.overbalzoloMode));
  });
  orientBtn?.addEventListener('click', cycleOrient);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp, { passive: false });
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', () => { if (document.hidden) onBlur(); });
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  applyDims(detectLayout());
  setOrientLabel();
  setIstruzioni();
  updateAria();
  restart();
  fitCanvas();
  draw();
  requestAnimationFrame(frame);

  window.__OVERBALZOLO_TEST__ = {
    get() {
      return {
        layout, vertical, W, H, mode, launched, paused, ended, serveDir,
        scoreYou, scoreOpp,
        ball: { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy },
        you: { x: you.x, y: you.y, w: you.w, h: you.h },
        opp: { x: opp.x, y: opp.y, w: opp.w, h: opp.h },
      };
    },
    drive(on) {
      testDrive = !!on;
      lastTime = 0;
    },
    step(dt) {
      testDrive = true;
      if (!paused && launched && !ended) stepMotion(dt);
      else if (!launched && !ended) stepMotion(dt);
      draw();
    },
    setMode,
    restart,
    serve,
    pause(v) { paused = !!v; setStato(); },
    setLayout(name) {
      forceLayout = name === 'vert' || name === 'horiz' ? name : null;
      setOrientLabel();
      switchLayout(detectLayout());
    },
    setBall(x, y, vx, vy) {
      ball.x = x; ball.y = y; ball.vx = vx; ball.vy = vy;
      ball.sx = 1; ball.sy = 1;
      launched = true; paused = false; ended = null;
    },
    setPaddleT(who, center) {
      const p = who === 'opp' ? opp : you;
      if (vertical) p.x = center - PADDLE_LEN / 2;
      else p.y = center - PADDLE_LEN / 2;
      clampPaddle(p);
    },
    track(who) {
      const p = who === 'opp' ? opp : you;
      if (vertical) p.x = ball.x - PADDLE_LEN / 2;
      else p.y = ball.y - PADDLE_LEN / 2;
      clampPaddle(p);
    },
    setScores(a, b) { scoreYou = a; scoreOpp = b; setStato(); },
  };

})();
