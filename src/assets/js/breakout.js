/* BREAKOUT — Steve Jobs retro style — overnext */
(() => {
  const canvas = document.getElementById('breakout-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const W = 400;
  const HUD = 32;
  const PLAY = 320;
  const H = HUD + PLAY;

  const BRICK_ROWS = 5;
  const BRICK_COLS = 6;
  const BRICK_W = 55;
  const BRICK_H = 15;
  const BRICK_PAD = 10;
  const BRICK_TOP = HUD + 30;
  const BRICK_LEFT = (W - (BRICK_COLS * (BRICK_W + BRICK_PAD) - BRICK_PAD)) / 2;

  const LEVEL_SPEEDS = [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5].map((v) => v * 60);
  const PADDLE_SPEED = 7 * 60;
  const MAX_LEVEL = LEVEL_SPEEDS.length;

  const ball = { x: W / 2, y: HUD + PLAY - 30, dx: 0, dy: 0, radius: 5 };
  const paddle = { width: 75, height: 10, x: (W - 75) / 2, y: HUD + PLAY - 10 };

  let score = 0;
  let lives = 3;
  let level = 1;
  let bricks = [];
  let launched = false;
  let paused = false;
  let ended = null;
  let rightPressed = false;
  let leftPressed = false;
  let audioContext = null;
  let lastTime = 0;
  let raf = 0;

  function createBricks() {
    bricks = [];
    for (let c = 0; c < BRICK_COLS; c++) {
      bricks[c] = [];
      for (let r = 0; r < BRICK_ROWS; r++) {
        bricks[c][r] = {
          x: c * (BRICK_W + BRICK_PAD) + BRICK_LEFT,
          y: r * (BRICK_H + BRICK_PAD) + BRICK_TOP,
          status: 1,
        };
      }
    }
  }

  function remainingBricks() {
    let n = 0;
    for (const col of bricks) for (const b of col) if (b.status === 1) n++;
    return n;
  }

  function resetBallAndPaddle() {
    paddle.x = (W - paddle.width) / 2;
    ball.x = paddle.x + paddle.width / 2;
    ball.y = HUD + PLAY - 30;
    ball.dx = 0;
    ball.dy = 0;
    launched = false;
  }

  function speedForLevel() {
    return LEVEL_SPEEDS[Math.min(level, MAX_LEVEL) - 1];
  }

  function launch() {
    if (ended || paused || launched) return;
    const speed = speedForLevel();
    ball.dx = speed * (Math.random() < 0.5 ? 1 : -1);
    ball.dy = -speed;
    launched = true;
    beep(440, 'square', 0.1);
  }

  function restart() {
    score = 0;
    lives = 3;
    level = 1;
    ended = null;
    paused = false;
    createBricks();
    resetBallAndPaddle();
  }

  function togglePause() {
    if (ended || !launched) return;
    paused = !paused;
    beep(440, 'square', 0.1);
  }

  function initAudio() {
    try {
      if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();
    } catch {
      /* audio opzionale */
    }
  }

  function beep(frequency, type, duration) {
    try {
      initAudio();
      if (!audioContext) return;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
      gain.gain.setValueAtTime(0.08, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch {
      /* audio opzionale */
    }
  }

  function playGameOverSound() {
    setTimeout(() => beep(200, 'square', 0.2), 0);
    setTimeout(() => beep(150, 'square', 0.2), 300);
    setTimeout(() => beep(100, 'square', 0.4), 600);
  }

  function playWinSound() {
    beep(523.25, 'square', 0.2);
    setTimeout(() => beep(659.25, 'square', 0.2), 200);
    setTimeout(() => beep(783.99, 'square', 0.4), 400);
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

  function toLogicalX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return W / 2;
    return (clientX - rect.left) * (W / rect.width);
  }

  function clampPaddle() {
    paddle.x = Math.max(0, Math.min(W - paddle.width, paddle.x));
  }

  function movePaddleTo(x) {
    paddle.x = x - paddle.width / 2;
    clampPaddle();
    if (!launched && !ended) {
      ball.x = paddle.x + paddle.width / 2;
      ball.y = HUD + PLAY - 30;
    }
  }

  function collideBricks() {
    for (let c = 0; c < BRICK_COLS; c++) {
      for (let r = 0; r < BRICK_ROWS; r++) {
        const b = bricks[c][r];
        if (b.status !== 1) continue;
        const closestX = Math.max(b.x, Math.min(ball.x, b.x + BRICK_W));
        const closestY = Math.max(b.y, Math.min(ball.y, b.y + BRICK_H));
        const distX = ball.x - closestX;
        const distY = ball.y - closestY;
        if (distX * distX + distY * distY > ball.radius * ball.radius) continue;
        const overlapX = ball.radius - Math.abs(ball.x - (b.x + BRICK_W / 2)) + BRICK_W / 2;
        const overlapY = ball.radius - Math.abs(ball.y - (b.y + BRICK_H / 2)) + BRICK_H / 2;
        if (overlapX < overlapY) {
          ball.dx = -ball.dx;
          ball.x += ball.dx > 0 ? 0.5 : -0.5;
        } else {
          ball.dy = -ball.dy;
          ball.y += ball.dy > 0 ? 0.5 : -0.5;
        }
        b.status = 0;
        score++;
        beep(440, 'square', 0.1);
        if (remainingBricks() === 0) nextLevel();
        return;
      }
    }
  }

  function nextLevel() {
    if (level < MAX_LEVEL) {
      level++;
      createBricks();
      resetBallAndPaddle();
    } else {
      ended = 'win';
      launched = false;
      playWinSound();
    }
  }

  function loseLife() {
    lives--;
    if (lives <= 0) {
      lives = 0;
      ended = 'over';
      launched = false;
      playGameOverSound();
    } else {
      resetBallAndPaddle();
    }
  }

  function stepMotion(dt) {
    if (!launched || paused || ended) {
      if (!launched && !ended) {
        ball.x = paddle.x + paddle.width / 2;
        ball.y = HUD + PLAY - 30;
      }
      return;
    }

    const dir = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
    if (dir) {
      paddle.x += dir * PADDLE_SPEED * dt;
      clampPaddle();
    }

    const dist = Math.hypot(ball.dx, ball.dy) * dt;
    const steps = Math.max(1, Math.ceil(dist / 3));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (ended || !launched) break;
      ball.x += ball.dx * sdt;
      ball.y += ball.dy * sdt;

      if (ball.x - ball.radius < 0) {
        ball.x = ball.radius;
        ball.dx = Math.abs(ball.dx);
        beep(220, 'square', 0.05);
      } else if (ball.x + ball.radius > W) {
        ball.x = W - ball.radius;
        ball.dx = -Math.abs(ball.dx);
        beep(220, 'square', 0.05);
      }
      if (ball.y - ball.radius < HUD) {
        ball.y = HUD + ball.radius;
        ball.dy = Math.abs(ball.dy);
        beep(220, 'square', 0.05);
      }

      collideBricks();
      if (ended || !launched) break;

      if (ball.dy > 0 && ball.y + ball.radius >= paddle.y && ball.y - ball.radius <= paddle.y + paddle.height) {
        if (ball.x + ball.radius >= paddle.x && ball.x - ball.radius <= paddle.x + paddle.width) {
          const speed = speedForLevel();
          const hit = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
          const clamped = Math.max(-0.95, Math.min(0.95, hit));
          ball.dx = speed * clamped * 0.85;
          ball.dy = -Math.abs(Math.sqrt(Math.max(speed * speed - ball.dx * ball.dx, speed * speed * 0.25)));
          ball.y = paddle.y - ball.radius;
          beep(330, 'square', 0.05);
        }
      }

      if (ball.y - ball.radius > H) {
        loseLife();
        break;
      }
    }
  }

  function drawHud() {
    ctx.fillStyle = '#fff';
    ctx.font = '16px "Courier New", Courier, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(`Score: ${score}`, 10, HUD / 2);
    ctx.textAlign = 'center';
    ctx.fillText(`Lives: ${lives}`, W / 2, HUD / 2);
    ctx.textAlign = 'right';
    ctx.fillText(`Level: ${level}`, W - 10, HUD / 2);
    ctx.fillRect(0, HUD - 1, W, 1);
  }

  function drawBricks() {
    for (let c = 0; c < BRICK_COLS; c++) {
      for (let r = 0; r < BRICK_ROWS; r++) {
        const b = bricks[c][r];
        if (b.status !== 1) continue;
        ctx.fillStyle = `hsl(${c * 30 + r * 20}, 100%, 50%)`;
        ctx.fillRect(b.x, b.y, BRICK_W, BRICK_H);
      }
    }
  }

  function drawBall() {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }

  function drawPaddle() {
    ctx.fillStyle = '#fff';
    ctx.fillRect(paddle.x, paddle.y, paddle.width, paddle.height);
  }

  function drawOverlay() {
    let title = '';
    let sub = '';
    if (ended === 'over') {
      title = 'GAME OVER';
      sub = 'SPAZIO o tocca per ricominciare';
    } else if (ended === 'win') {
      title = 'YOU WIN!!!';
      sub = 'SPAZIO o tocca per ricominciare';
    } else if (paused) {
      title = 'PAUSED';
      sub = 'SPAZIO per riprendere';
    } else if (!launched) {
      title = '';
      sub = 'SPAZIO o clic per lanciare';
    } else {
      return;
    }
    if (title) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, HUD, W, PLAY);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (title) {
      ctx.font = 'bold 36px "Courier New", Courier, monospace';
      ctx.fillStyle = ended || title === 'YOU WIN!!!' ? '#ff0' : '#fff';
      ctx.shadowColor = ended ? '#f00' : '#000';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
      ctx.fillText(title, W / 2, HUD + PLAY / 2 - 12);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }
    if (sub) {
      ctx.font = '13px "Courier New", Courier, monospace';
      ctx.fillStyle = '#ddd';
      ctx.fillText(sub, W / 2, title ? HUD + PLAY / 2 + 22 : BRICK_TOP + BRICK_ROWS * (BRICK_H + BRICK_PAD) + 28);
    }
  }

  function draw() {
    fitCanvas();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    drawHud();
    drawBricks();
    drawBall();
    drawPaddle();
    drawOverlay();
  }

  function frame(now) {
    const t = now * 0.001;
    let dt = lastTime ? t - lastTime : 0;
    lastTime = t;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (!paused) stepMotion(dt);
    else {
      const dir = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
      if (dir) {
        /* la racchetta resta ferma in pausa */
      }
    }
    draw();
    raf = requestAnimationFrame(frame);
  }

  function isGameKey(e) {
    return (
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === ' ' ||
      e.code === 'Space' ||
      e.key === 'a' ||
      e.key === 'A' ||
      e.key === 'd' ||
      e.key === 'D' ||
      e.key === 'p' ||
      e.key === 'P'
    );
  }

  function onKeyDown(e) {
    if (!isGameKey(e)) return;
    e.preventDefault();
    if (e.repeat && (e.key === ' ' || e.code === 'Space' || e.key === 'p' || e.key === 'P')) return;
    initAudio();
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') rightPressed = true;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') leftPressed = true;
    if (e.key === 'p' || e.key === 'P') {
      if (ended) restart();
      else if (!launched) launch();
      else togglePause();
      return;
    }
    if (e.key === ' ' || e.code === 'Space') {
      if (ended) restart();
      else if (!launched) launch();
      else togglePause();
    }
  }

  function onKeyUp(e) {
    if (!isGameKey(e)) return;
    e.preventDefault();
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') rightPressed = false;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') leftPressed = false;
  }

  function onPointerMove(e) {
    movePaddleTo(toLogicalX(e.clientX));
  }

  function onPointerDown(e) {
    initAudio();
    canvas.setPointerCapture?.(e.pointerId);
    movePaddleTo(toLogicalX(e.clientX));
    if (ended) {
      restart();
      return;
    }
    if (!launched && !paused) launch();
  }

  function onBlur() {
    if (launched && !ended && !paused) {
      paused = true;
    }
    leftPressed = false;
    rightPressed = false;
  }

  function onVisibility() {
    if (document.hidden) onBlur();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp, { passive: false });
  window.addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', () => {
    fitCanvas();
    draw();
  });

  createBricks();
  resetBallAndPaddle();
  fitCanvas();
  draw();
  raf = requestAnimationFrame(frame);
})();
