/* OVERBALZOLO — tennis da tavolo arcade — overnext */
(() => {
  const canvas = document.getElementById('overbalzolo-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const statoEl = document.getElementById('overbalzolo-stato');
  const modeBtns = document.querySelectorAll('[data-overbalzolo-mode]');

  const W = 800;
  const H = 450;
  const PADDLE_W = 14;
  const PADDLE_H = 86;
  const PADDLE_X = 28;
  const BALL_R = 24;
  const GOAL = 11;
  const CYAN = '#00E5FF';
  const MAGENTA = '#FF2BD6';

  const left = { x: PADDLE_X, y: (H - PADDLE_H) / 2, dy: 0, color: CYAN };
  const right = { x: W - PADDLE_X - PADDLE_W, y: (H - PADDLE_H) / 2, dy: 0, color: MAGENTA };
  const ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, rot: 0, sx: 1, sy: 1 };

  let scoreL = 0;
  let scoreR = 0;
  let mode = 'cpu'; // 'cpu' | 'due'
  let launched = false;
  let paused = false;
  let ended = null; // 'left' | 'right'
  let serveTo = 1;
  let keys = Object.create(null);
  let lastTime = 0;
  let audioContext = null;
  const pointers = new Map();

  const SPEED_PADDLE = 420;
  const SPEED_BALL = 340;
  const SPEED_MAX = 560;
  const CPU_SPEED = 280;
  const CPU_REACT = 0.11;
  const CPU_ERR = 18;
  let cpuTarget = H / 2;
  let cpuTimer = 0;

  const mascot = new Image();
  let mascotOk = false;
  mascot.onload = () => { mascotOk = true; };
  mascot.src = (document.documentElement.dataset.prefisso || '/') + 'img/giochi/overbalzolo-mascotte.png';

  function resetPaddles() {
    left.y = (H - PADDLE_H) / 2;
    right.y = (H - PADDLE_H) / 2;
  }

  function holdBall() {
    launched = false;
    const side = serveTo;
    ball.x = side > 0 ? left.x + PADDLE_W + BALL_R + 8 : right.x - BALL_R - 8;
    ball.y = (side > 0 ? left.y : right.y) + PADDLE_H / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.rot = 0;
    ball.sx = 1;
    ball.sy = 1;
  }

  function serve() {
    if (ended || paused || launched) return;
    const speed = SPEED_BALL;
    const dir = serveTo;
    const ang = (Math.random() * 0.6 - 0.3);
    ball.vx = dir * speed * Math.cos(ang);
    ball.vy = speed * Math.sin(ang);
    if (Math.abs(ball.vy) < 80) ball.vy = 80 * Math.sign(ball.vy || (Math.random() < 0.5 ? 1 : -1));
    launched = true;
    beep(440, 'square', 0.08);
    setStato();
  }

  function restart() {
    scoreL = 0;
    scoreR = 0;
    ended = null;
    paused = false;
    serveTo = Math.random() < 0.5 ? 1 : -1;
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
      const msg = ended === 'left'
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
    p.y = Math.max(8, Math.min(H - PADDLE_H - 8, p.y));
  }

  function bouncePaddle(p, dir) {
    if (ball.vx * dir >= 0) return false;
    if (ball.x + BALL_R < p.x || ball.x - BALL_R > p.x + PADDLE_W) return false;
    if (ball.y + BALL_R < p.y || ball.y - BALL_R > p.y + PADDLE_H) return false;
    const hit = (ball.y - (p.y + PADDLE_H / 2)) / (PADDLE_H / 2);
    const clamped = Math.max(-0.85, Math.min(0.85, hit));
    const speed = Math.min(SPEED_MAX, Math.hypot(ball.vx, ball.vy) * 1.06 + 12);
    const ang = clamped * 0.85;
    ball.vx = dir * speed * Math.cos(ang);
    ball.vy = speed * Math.sin(ang);
    ball.x = dir > 0 ? p.x + PADDLE_W + BALL_R : p.x - BALL_R;
    ball.sx = 0.72;
    ball.sy = 1.28;
    beep(dir > 0 ? 330 : 280, 'square', 0.05);
    return true;
  }

  function point(toRight) {
    if (toRight) scoreR++; else scoreL++;
    const lead = toRight ? scoreR : scoreL;
    const trail = toRight ? scoreL : scoreR;
    if (lead >= GOAL && lead - trail >= 2) {
      ended = toRight ? 'right' : 'left';
      launched = false;
      beep(ended === 'left' ? 523 : 196, 'square', 0.25);
      setStato();
      return;
    }
    serveTo = toRight ? -1 : 1;
    holdBall();
    beep(180, 'square', 0.12);
    setStato();
  }

  function stepCpu(dt) {
    if (mode !== 'cpu') return;
    cpuTimer -= dt;
    if (cpuTimer <= 0) {
      cpuTimer = CPU_REACT + Math.random() * 0.05;
      if (ball.vx > 0 || !launched) {
        cpuTarget = ball.y + (Math.random() * 2 - 1) * CPU_ERR;
      } else {
        cpuTarget = H / 2 + (Math.random() * 2 - 1) * 20;
      }
    }
    const center = right.y + PADDLE_H / 2;
    const diff = cpuTarget - center;
    const max = CPU_SPEED * dt;
    if (Math.abs(diff) > 4) {
      right.y += Math.max(-max, Math.min(max, diff));
      clampPaddle(right);
    }
  }

  function stepMotion(dt) {
    const pSpeed = SPEED_PADDLE * dt;
    if (keys.KeyW || keys.KeyS || (mode === 'cpu' && (keys.ArrowUp || keys.ArrowDown))) {
      if (keys.KeyW || (mode === 'cpu' && keys.ArrowUp)) left.y -= pSpeed;
      if (keys.KeyS || (mode === 'cpu' && keys.ArrowDown)) left.y += pSpeed;
    }
    if (mode === 'due') {
      if (keys.ArrowUp) right.y -= pSpeed;
      if (keys.ArrowDown) right.y += pSpeed;
    }
    clampPaddle(left);
    clampPaddle(right);

    if (!launched && !ended) {
      const side = serveTo;
      const p = side > 0 ? left : right;
      ball.x = side > 0 ? p.x + PADDLE_W + BALL_R + 8 : p.x - BALL_R - 8;
      ball.y = p.y + PADDLE_H / 2;
      return;
    }
    if (!launched || paused || ended) return;

    stepCpu(dt);

    const dist = Math.hypot(ball.vx, ball.vy) * dt;
    const steps = Math.max(1, Math.ceil(dist / 4));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (!launched || ended) break;
      ball.x += ball.vx * sdt;
      ball.y += ball.vy * sdt;
      ball.rot += (ball.vx / BALL_R) * sdt * 0.9;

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

      bouncePaddle(left, 1);
      bouncePaddle(right, -1);

      if (ball.x + BALL_R < 0) {
        point(true);
        break;
      }
      if (ball.x - BALL_R > W) {
        point(false);
        break;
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
    ctx.moveTo(W / 2, 8);
    ctx.lineTo(W / 2, H - 8);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = CYAN;
    ctx.fillRect(0, 0, 4, H);
    ctx.fillStyle = MAGENTA;
    ctx.fillRect(W - 4, 0, 4, H);
  }

  function drawScores() {
    ctx.font = '700 48px "Courier New", Courier, monospace';
    ctx.textBaseline = 'top';
    ctx.fillStyle = CYAN;
    ctx.textAlign = 'right';
    ctx.fillText(String(scoreL), W / 2 - 28, 16);
    ctx.fillStyle = MAGENTA;
    ctx.textAlign = 'left';
    ctx.fillText(String(scoreR), W / 2 + 28, 16);
  }

  function drawPaddle(p) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(p.x, p.y, PADDLE_W, PADDLE_H);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 3, PADDLE_H);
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
    if (ended === 'left') {
      title = mode === 'cpu' ? 'HAI VINTO' : 'GIOCATORE 1 VINCE';
      sub = 'SPAZIO o tocca per ricominciare';
    } else if (ended === 'right') {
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
      ctx.font = 'bold 36px "Courier New", Courier, monospace';
      ctx.fillStyle = '#fff';
      ctx.shadowColor = ended === 'right' ? MAGENTA : CYAN;
      ctx.shadowBlur = 12;
      ctx.fillText(title, W / 2, H / 2 - 10);
      ctx.shadowBlur = 0;
    }
    if (sub) {
      ctx.font = '14px "Courier New", Courier, monospace';
      ctx.fillStyle = '#ddd';
      ctx.fillText(sub, W / 2, title ? H / 2 + 28 : H - 36);
    }
  }

  function draw() {
    fitCanvas();
    drawCourt();
    drawScores();
    drawPaddle(left);
    drawPaddle(right);
    drawBall();
    drawOverlay();
  }

  function frame(now) {
    const t = now * 0.001;
    let dt = lastTime ? t - lastTime : 0;
    lastTime = t;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (!paused) stepMotion(dt);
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
    if (mode === 'due' && x >= W / 2) {
      right.y = y - PADDLE_H / 2;
      clampPaddle(right);
    } else {
      left.y = y - PADDLE_H / 2;
      clampPaddle(left);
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

  modeBtns.forEach((b) => {
    b.addEventListener('click', () => setMode(b.dataset.overbalzoloMode));
  });
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp, { passive: false });
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', () => { if (document.hidden) onBlur(); });
  window.addEventListener('resize', () => { fitCanvas(); draw(); });

  restart();
  fitCanvas();
  draw();
  requestAnimationFrame(frame);
})();
