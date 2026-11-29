/* SPAROLA — ricostruzione web fedele di "SPAROLE - (c) 1988 by Ultimobyte" (MS-DOS).
   Testi, parole, punteggi, tempi e animazioni ricavati dall'eseguibile originale SPAROLA.EXE
   (Turbo C 1987) pubblicato su https://archive.org/details/SPAROLA
   Nessun cookie, nessun tracker. */
(() => {
  'use strict';
  const root = document.getElementById('sparole');
  const F = window.SPAROLE_FONT;
  if (!root || !F) return;

  /* ---------- schermo testo 80x25 (VGA 640x400, celle 8x16) ---------- */
  const W = 80, H = 25, CW = 8, CH = 16;
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = W * CW; canvas.height = H * CH;
  const PAL = ['#000000', '#0000AA', '#00AA00', '#00AAAA', '#AA0000', '#AA00AA', '#AA5500', '#AAAAAA',
    '#555555', '#5555FF', '#55FF55', '#55FFFF', '#FF5555', '#FF55FF', '#FFFF55', '#FFFFFF'];
  const RGB = PAL.map(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));
  const raw = atob(F.b64);
  const cpChars = Array.from(F.cp);
  const toCP = new Map();
  for (let i = 255; i >= 0; i--) toCP.set(cpChars[i], i);
  for (let i = 32; i < 127; i++) toCP.set(String.fromCharCode(i), i);
  const atlas = RGB.map(([r, g, b]) => {
    const c = document.createElement('canvas');
    c.width = 256 * CW; c.height = CH;
    const cx = c.getContext('2d');
    const img = cx.createImageData(c.width, CH);
    for (let ch = 0; ch < 256; ch++) for (let y = 0; y < CH; y++) {
      const bits = raw.charCodeAt(ch * 16 + y);
      for (let x = 0; x < 8; x++) if (bits & (0x80 >> x)) {
        const p = (y * c.width + ch * CW + x) * 4;
        img.data[p] = r; img.data[p + 1] = g; img.data[p + 2] = b; img.data[p + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);
    return c;
  });
  const sCh = new Uint8Array(W * H).fill(32), sAt = new Uint8Array(W * H).fill(7), dirty = new Uint8Array(W * H).fill(1);
  const cur = { r: 1, c: 1, on: false };
  function put(r, c, code, at) {
    if (r < 1 || r > H || c < 1 || c > W) return;
    const i = (r - 1) * W + (c - 1);
    if (sCh[i] !== code || sAt[i] !== at) { sCh[i] = code; sAt[i] = at; dirty[i] = 1; }
  }
  // locate(riga, colonna) + stampa con attributo, come le routine del programma originale
  function print(r, c, s, at) {
    at &= 0xff;
    for (const ch of s) { put(r, c, toCP.has(ch) ? toCP.get(ch) : 63, at); c++; }
    cur.r = r; cur.c = c;
  }
  function clearWin(r1, c1, r2, c2, at) { // INT 10h AH=06h AL=0
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) put(r, c, 32, at);
  }
  let blinkPrev = null;
  function render(now) {
    for (let i = 0; i < W * H; i++) if (dirty[i]) {
      dirty[i] = 0;
      const x = (i % W) * CW, y = ((i / W) | 0) * CH, at = sAt[i];
      ctx.fillStyle = PAL[(at >> 4) & 7]; ctx.fillRect(x, y, CW, CH);
      ctx.drawImage(atlas[at & 15], sCh[i] * CW, 0, CW, CH, x, y, CW, CH);
    }
    const show = cur.on && Math.floor(now / 267) % 2 === 0;
    const key = show ? cur.r + ',' + cur.c : null;
    if (blinkPrev && blinkPrev !== key) { const [r, c] = blinkPrev.split(',').map(Number); if (r >= 1 && r <= H && c >= 1 && c <= W) dirty[(r - 1) * W + c - 1] = 1; }
    if (show && cur.r <= H && cur.c <= W) {
      ctx.fillStyle = PAL[sAt[(cur.r - 1) * W + cur.c - 1] & 15];
      ctx.fillRect((cur.c - 1) * CW, (cur.r - 1) * CH + 14, CW, 2);
    }
    blinkPrev = key;
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  /* ---------- tempo: delay(ms), sleep(s), tick BIOS 18,2 Hz ---------- */
  const TICK = 65536 / 1193182 * 1000;
  const delay = ms => new Promise(r => setTimeout(r, ms));
  const tick = () => Math.floor(performance.now() / TICK);
  async function waitTickChange(t0) { while (tick() === t0) await delay(Math.max(1, (t0 + 1) * TICK - performance.now())); }
  const random = n => Math.floor(Math.random() * n);

  /* ---------- altoparlante del PC: sound(Hz) / nosound() ---------- */
  let actx = null, osc = null, gate = null, snd = true;
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC(); osc = actx.createOscillator(); gate = actx.createGain(); const vol = actx.createGain();
      osc.type = 'square'; gate.gain.value = 0; vol.gain.value = 0.05;
      osc.connect(gate); gate.connect(vol); vol.connect(actx.destination); osc.start();
    }
    if (actx.state === 'suspended') actx.resume();
  }
  function sound(hz) { if (!actx || hz <= 18) return; osc.frequency.setValueAtTime(hz, actx.currentTime); gate.gain.setValueAtTime(1, actx.currentTime); }
  function nosound() { if (actx) gate.gain.setValueAtTime(0, actx.currentTime); }

  /* ---------- tastiera (buffer BIOS da 15 tasti) ---------- */
  const F2 = 360, F8 = 366, ALT_C = 346; // getch() esteso + 300, come nell'originale
  const keyq = []; let waiter = null, caps = false, stato = 'avvio';
  const eco = root.querySelector('.sparole-eco');
  function pushKey(k) {
    audio();
    if (keyq.length < 15) keyq.push(k);
    if (waiter) { const w = waiter; waiter = null; w(); }
  }
  async function getch() { while (!keyq.length) await new Promise(r => { waiter = r; }); return keyq.shift(); }
  const flush = () => { keyq.length = 0; };

  const inp = root.querySelector('.sparole-input');
  let prevVal = '';
  inp.addEventListener('keydown', e => {
    if (e.getModifierState) caps = e.getModifierState('CapsLock');
    if (e.key === 'F2') { e.preventDefault(); pushKey(F2); }
    else if (e.key === 'F8') { e.preventDefault(); pushKey(F8); }
    else if (e.altKey && e.code === 'KeyC') { e.preventDefault(); pushKey(ALT_C); }
    else if (e.key === 'Enter') { e.preventDefault(); pushKey('\r'); }
    else if (e.key === 'Backspace' && !inp.value) { e.preventDefault(); pushKey('\b'); }
  });
  inp.addEventListener('keyup', e => { if (e.getModifierState) caps = e.getModifierState('CapsLock'); });
  inp.addEventListener('input', () => {
    const v = inp.value;
    let i = 0; while (i < v.length && i < prevVal.length && v[i] === prevVal[i]) i++;
    for (let k = i; k < prevVal.length; k++) pushKey('\b');
    for (const ch of v.slice(i)) pushKey(ch === '\n' ? '\r' : ch);
    prevVal = v;
    if (v.length > 40) { inp.value = ''; prevVal = ''; }
  });
  inp.addEventListener('compositionend', () => { setTimeout(() => { if (inp.value.length > 20) { inp.value = ''; prevVal = ''; } }, 0); });
  const avviso = root.querySelector('.sparole-focus');
  const aggiornaFocus = () => root.classList.toggle('attivo', document.activeElement === inp);
  inp.addEventListener('focus', aggiornaFocus); inp.addEventListener('blur', aggiornaFocus);
  inp.addEventListener('focus', () => { if (matchMedia('(pointer: coarse)').matches) setTimeout(() => root.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350); });
  inp.addEventListener('pointerdown', () => { audio(); if (stato === 'intro' || stato === 'dos') pushKey(' '); });
  if (avviso) avviso.addEventListener('click', () => inp.focus());
  root.querySelectorAll('[data-tasto]').forEach(b => b.addEventListener('click', () => {
    pushKey(b.dataset.tasto === 'F2' ? F2 : F8);
    inp.focus({ preventScroll: true });
  }));
  if (!matchMedia('(pointer: coarse)').matches) inp.focus({ preventScroll: true });

  /* ---------- dati dell'originale ---------- */
  const TITOLO = 'SPAROLE - (c) 1988 by Ultimobyte     ';
  const INTRO = ["Un network per la diffusione di notizie nell'etere", "ha mancato clamorosamente il bersaglio.  Ora le parole", "si rincorrono come impazzite per il cosmo, rimbalzano ", "su Giove e ricadono sulla Terra. Devi cercare di tenere", "lontani gli invasori il più a lungo possibile battendo ", "le parole sulla tastiera man mano che le vedi apparire:", "il tuo cannone le distruggerà automaticamente. Le ", "parole brevi sono più veloci; la lunghezza cresce con", "il procedere del gioco. Hai tre vite, lascito della tua", "quadrisnonna, che ne aveva sette. Quando una tua base", "viene colpita, tu perdi una vita. -- BUONA FORTUNA!", " ", "(Premi la BARRA per giocare.)"];
  // 10 gradi x 15 parole, nell'ordine in cui sono memorizzate nell'eseguibile
  const PAROLE = ["al", "su", "do", "by", "so", "we", "it", "am", "of", "hi", "be", "ax", "oz", "no", "pi", "per", "tre", "too", "big", "log", "rid", "wag", "dog", "jet", "van", "zen", "Bob", "Pat", "ale", "map", "zero", "cane", "armi", "ogni", "type", "naso", "gene", "esci", "sali", "yawn", "polo", "cola", "slam", "Bill", "Paul", "fogli", "viola", "treno", "quasi", "forza", "succo", "daino", "punto", "relax", "pesca", "Carla", "Xerox", "quark", "Wally", "gioco", "marina", "banana", "qwerty", "crosta", "compie", "risale", "riccio", "melone", "arrivi", "partir", "memory", "raggio", "chiusa", "blocco", "Barney", "misteri", "contesa", "strazio", "macchia", "porpora", "cascata", "frantoi", "perfido", "delirio", "Parioli", "utility", "scoglio", "prurito", "discolo", "sentire", "farfalla", "fasciame", "schianto", "sornione", "scenario", "assenzio", "illustre", "mariuolo", "composta", "toreador", "computer", "spectrum", "keyboard", "$1000000", "periglio", "miscuglio", "carattere", "ritorcere", "meritorio", "subbuglio", "partitura", "conoscere", "quartetto", "magazzino", "fragranza", "Letterato", "emulatore", "strategici", "quoziente", "challenge", "parsimonia", "mescolanza", "consonanti", "privilegio", "scatolette", "misteriosa", "hahahohohehe", "totalmente", "wheeeeeeee", "ingiurioso", "derubricare", "parapioggia", "programmare", "pescatrice", "domestico", "argomentazione", "Pescasseroli", "Fuscagno & F.lli", "Floppy-rivista", "Tic-Tac-Toe", "implicazioni", "CaPiTaLiZzaNdo", "(caspita!)", "all'europea", "1357924680", "3a+4b-c=d", "[(<>)]", "Quicksilver", "Albuquerque", "s p a g n o l a"];
  const ESPLOSIONE = [
    ['         ', '  ┼┼┼┼┼  ', '         '],
    ['  .....  ', ' ┼╬╬╬╬╬┼ ', '  ∙∙∙∙∙  '],
    ['\\ i | i /', '─╬░▓█▓░╬─', '/ ! | ! \\'],
    ['         ', '         ', '         ']];
  const ELICA = ['-', '\\', '|', '/'];
  const PAROLA_AT = 0x4e, BARRA = 0x1e, TASTO = 0x1f;
  const centro = s => 40 - Math.trunc(s.length / 2);

  /* ---------- stato di gioco ---------- */
  let vite, vel, grado, punti, colpite, fine, di;
  const riga = [0, 0, 0], parola = [0, 0, 0];
  const buf = new Array(30).fill('\0'); let idx = 0;
  const bufStr = () => { const j = buf.indexOf('\0'); return buf.slice(0, j < 0 ? 30 : j).join(''); };
  function aggiornaEco() { if (eco) eco.textContent = bufStr().replace(/\s+$/, '').slice(-24) || ' '; }
  function svuotaBuf() { for (let i = 0; i < 29; i++) buf[i] = ' '; buf[29] = '\0'; idx = 0; aggiornaEco(); }

  function intestazione() {
    clearWin(1, 1, 25, 80, 7);
    clearWin(1, 1, 1, 80, BARRA); print(1, centro(TITOLO), TITOLO, BARRA);
    clearWin(25, 1, 25, 80, BARRA);
    print(25, 53, 'F2', TASTO); print(cur.r, cur.c, '-suono SI/NO   ', BARRA);
    print(cur.r, cur.c, 'F8', TASTO); print(cur.r, cur.c, '-esci', BARRA);
  }
  function testoIntro() { INTRO.forEach((s, i) => print(i + 6, centro(s), s, 14)); }
  function base(c, col) { print(23, c * 30 + 8, '╔≡█≡╗', col); print(24, c * 30 + 8, '█████', col); }
  function scegli(c) {
    for (;;) {
      const s = grado >= 9 ? random(150) : random(15) + grado * 15;
      if (c === 0 && s === parola[2]) continue;
      if (c === 1 && (s === parola[0] || s === parola[2])) continue;
      if (c === 2 && (s === parola[0] || s === parola[1])) continue;
      return s;
    }
  }
  function disegnaParole() {
    for (let c = 0; c < 3; c++) if (riga[c]) {
      const p = PAROLE[parola[c]];
      print(riga[c], c * 30 + 10 - Math.trunc(p.length / 2), p, PAROLA_AT);
      if (riga[c] !== 3) print(riga[c] - 1, c * 26 + 1, ' '.repeat(26), 7);
    }
  }
  async function scritta(s, r, at) { // riga che si "srotola" con l'elica - \ | /
    const line = (' '.repeat(centro(s)) + s).padEnd(80, ' ').slice(0, 80);
    for (let i = 1; i < 80; i++) { print(r, 1, line.slice(0, i), at); print(cur.r, cur.c, ELICA[i % 4], at); await delay(10); }
    print(r, 1, line, at);
  }
  async function colpoBase(c) {
    fine = true;
    for (let d = 1; d < 7; d++) {
      base(c, (d % 2) * d);
      for (let k = 0; k < 10; k++) {
        if (snd) sound(random(200) + 40);
        await delay(random(15)); nosound(); await delay(random(15));
      }
      nosound();
    }
    await delay(1000);
  }
  async function scendi() {
    for (let c = 0; c < 3; c++) if (riga[c]) {
      riga[c]++;
      if (riga[c] > 21 && !fine) await colpoBase(c);
    }
    if (snd) sound(50);
    await delay(5); nosound();
  }
  async function sparo(c) {
    if (snd) sound(50);
    const x = c * 30 + 10;
    print(22, x, '⌂', 4); await delay(50);
    print(22, x, '⌂', 14); print(21, x, '|', 4); await delay(50);
    print(22, x, '⌂', 4);
    for (let r = 20; riga[c] < r; r--) {
      print(r, x, '|', 4); print(r + 1, x, ' ', 4);
      if (snd) sound(r * 20);
      await delay(10);
    }
    nosound();
    print(riga[c] + 1, x, ' ', 4); print(22, x, '⌂', 4); print(22, x, ' ', 4);
    // esplosione: fotogrammi 0,1,2 e ritorno 2,1,0, poi pulizia
    const fot = async f => { for (let l = 0; l < 3; l++) print(riga[c] + l - 1, c * 30 + 5, ESPLOSIONE[f][l], 14); await delay(20); };
    for (let f = 0; f < 3; f++) await fot(f);
    for (let f = 2; f >= 0; f--) await fot(f);
    for (let l = 0; l < 3; l++) print(riga[c] + l - 1, c * 30 + 5, ESPLOSIONE[3][l], 14);
    print(riga[c], c * 26 + 1, ' '.repeat(26), 7);
  }
  async function tasto(k) {
    if (k === ALT_C) grado++; // tasto nascosto dell'originale: sale di grado
    if (k === F8) { vite = 1; fine = true; }
    else if (k === F2) { snd = !snd; if (!snd) nosound(); }
    else {
      buf[idx] = typeof k === 'string' ? k : String.fromCharCode(k % 300);
      idx++;
      if (idx === 28) { for (let i = 1; i < 29; i++) buf[i - 1] = buf[i]; buf[28] = ' '; idx--; }
      aggiornaEco();
    }
    vel = Math.min(20, Math.max(1, vel));
    const testo = bufStr();
    for (let c = 0; c < 3; c++) {
      if (!riga[c] || !testo.includes(PAROLE[parola[c]])) continue;
      colpite++;
      await sparo(c);
      punti += (((grado + 1) * (grado + 1) * (20 - vel)) << 16) >> 16;
      print(25, 3, 'PUNTI=' + punti, BARRA);
      svuotaBuf();
      if (colpite < 15) { riga[c] = 3; parola[c] = scegli(c); }
      else {
        riga[c] = 0;
        if (!riga[0] && !riga[1] && !riga[2]) {
          colpite = 0; grado++;
          if (grado > 9) vel = Math.max(1, vel - 5);
          await scritta(' MI PORTO AL GRADO ' + (grado + 1), 12, 14);
          await delay(4000);
          clearWin(3, 1, 19, 80, 7);
          for (let j = 0; j < 3; j++) { riga[j] = 3; parola[j] = scegli(j); }
        }
      }
      break;
    }
  }
  async function attendiMaiuscole() {
    clearWin(2, 1, 24, 80, 7);
    print(6, 23, 'Togli il tasto delle MAIUSCOLE...', 14);
    while (caps) await delay(100);
    print(6, 23, '           Grazie mille!         ', 14);
    await delay(2000);
    clearWin(2, 1, 24, 80, 7);
  }

  async function sessione() {
    intestazione();
    testoIntro(); cur.on = true; stato = 'intro';
    flush();
    for (;;) { await getch(); if (caps) { cur.on = false; await attendiMaiuscole(); testoIntro(); cur.on = true; flush(); continue; } break; }
    cur.on = false;
    let risposta = 'Y';
    while (risposta === 'y' || risposta === 'Y') {
      stato = 'gioco';
      vite = 3; vel = 15; grado = 0; punti = 0; colpite = 0; di = 0;
      print(25, 3, 'PUNTI=0      ', BARRA);
      while (vite > 0) {
        clearWin(3, 1, 24, 80, 7);
        base(0, 2); base(1, 2); base(2, 2);
        idx = 0; fine = false; di = 0;
        print(25, 25, 'VITE UTILI=' + vite, BARRA);
        for (let c = 0; c < 3; c++) { riga[c] = 3; parola[c] = scegli(c); }
        while (!fine) {
          const t0 = tick();
          if (keyq.length) await tasto(keyq.shift());
          disegnaParole();
          di++;
          if (di % vel === 0) { di = 0; await scendi(); }
          await waitTickChange(t0);
        }
        vite--;
        print(25, 25, 'VITE UTILI=' + vite, BARRA);
      }
      stato = 'fine';
      await scritta('PUNTI=' + punti + '  GRADO=' + (grado + 1), 12, 15);
      await scritta("GIOCHI UN'ALTRA PARTITINA? (Y/N)", 14, 14);
      flush(); cur.on = true;
      const k = await getch();
      cur.on = false;
      if (k === F2) snd = !snd;
      risposta = typeof k === 'string' ? k : 'n';
    }
  }
  async function dos() { // uscita al DOS, come F8 o N nell'originale
    stato = 'dos';
    clearWin(1, 1, 25, 80, 7);
    print(1, 1, 'C:\\>', 7); cur.on = true;
    flush(); await getch(); cur.on = false;
  }
  (async () => { for (;;) { await sessione(); await dos(); } })();
})();
