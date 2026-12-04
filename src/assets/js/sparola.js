/* SPAROLA — ricostruzione web non ufficiale e fedele di "SPAROLE - (c) 1988 by Ultimobyte" (MS-DOS).
   Testi, parole, punteggi, tempi e animazioni ricavati dall'eseguibile originale SPAROLA.EXE
   (Turbo C 1987) pubblicato su https://archive.org/details/SPAROLA
   Versione web riscritta nel 2026 da overnext, a scopo divulgativo e senza fini commerciali.
   Tutti i diritti sull'opera originale appartengono ai rispettivi titolari.
   Nessun cookie, nessun localStorage. */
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
    if (renderAttivo) requestAnimationFrame(render);
  }
  let renderAttivo = true;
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
  const F2 = 360, F4 = 362, F8 = 366, ALT_C = 346; // getch() esteso + 300, come nell'originale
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
    else if (e.key === 'F4') { e.preventDefault(); pushKey(F4); }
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
    pushKey(b.dataset.tasto === 'F2' ? F2 : b.dataset.tasto === 'F4' ? F4 : F8);
    inp.focus({ preventScroll: true });
  }));
  if (!matchMedia('(pointer: coarse)').matches) inp.focus({ preventScroll: true });

  /* ---------- dati dell'originale ---------- */
  const TITOLO = 'SPAROLE - (c) 1988 by Ultimobyte     ';
  const INTRO = ["Un network per la diffusione di notizie nell'etere", "ha mancato clamorosamente il bersaglio.  Ora le parole", "si rincorrono come impazzite per il cosmo, rimbalzano ", "su Giove e ricadono sulla Terra. Devi cercare di tenere", "lontani gli invasori il più a lungo possibile battendo ", "le parole sulla tastiera man mano che le vedi apparire:", "il tuo cannone le distruggerà automaticamente. Le ", "parole brevi sono più veloci; la lunghezza cresce con", "il procedere del gioco. Hai tre vite, lascito della tua", "quadrisnonna, che ne aveva sette. Quando una tua base", "viene colpita, tu perdi una vita. -- BUONA FORTUNA!", " ", "(Premi la BARRA per il gioco classico.)", "(F4 per il livello NETWORKING.)"];
  // 10 gradi x 15 parole, nell'ordine in cui sono memorizzate nell'eseguibile
  const PAROLE = ["al", "su", "do", "by", "so", "we", "it", "am", "of", "hi", "be", "ax", "oz", "no", "pi", "per", "tre", "too", "big", "log", "rid", "wag", "dog", "jet", "van", "zen", "Bob", "Pat", "ale", "map", "zero", "cane", "armi", "ogni", "type", "naso", "gene", "esci", "sali", "yawn", "polo", "cola", "slam", "Bill", "Paul", "fogli", "viola", "treno", "quasi", "forza", "succo", "daino", "punto", "relax", "pesca", "Carla", "Xerox", "quark", "Wally", "gioco", "marina", "banana", "qwerty", "crosta", "compie", "risale", "riccio", "melone", "arrivi", "partir", "memory", "raggio", "chiusa", "blocco", "Barney", "misteri", "contesa", "strazio", "macchia", "porpora", "cascata", "frantoi", "perfido", "delirio", "Parioli", "utility", "scoglio", "prurito", "discolo", "sentire", "farfalla", "fasciame", "schianto", "sornione", "scenario", "assenzio", "illustre", "mariuolo", "composta", "toreador", "computer", "spectrum", "keyboard", "$1000000", "periglio", "miscuglio", "carattere", "ritorcere", "meritorio", "subbuglio", "partitura", "conoscere", "quartetto", "magazzino", "fragranza", "Letterato", "emulatore", "strategici", "quoziente", "challenge", "parsimonia", "mescolanza", "consonanti", "privilegio", "scatolette", "misteriosa", "hahahohohehe", "totalmente", "wheeeeeeee", "ingiurioso", "derubricare", "parapioggia", "programmare", "pescatrice", "domestico", "argomentazione", "Pescasseroli", "Fuscagno & F.lli", "Floppy-rivista", "Tic-Tac-Toe", "implicazioni", "CaPiTaLiZzaNdo", "(caspita!)", "all'europea", "1357924680", "3a+4b-c=d", "[(<>)]", "Quicksilver", "Albuquerque", "s p a g n o l a"];
  // Livello NETWORKING: 10 gradi x 15 termini (stessa struttura dell'originale).
  // Grafia mista come nell'originale (es. CaPiTaLiZzaNdo): va battuta esattamente.
  const PAROLE_RETE = ["IP", "AP", "PC", "5G", "IoT", "LAN", "WAN", "VPN", "DNS", "NAT", "TCP", "UDP", "MAC", "SSH", "FTP", "SSL", "TLS", "ARP", "MTU", "ISP", "NIC", "QoS", "SYN", "ACK", "RST", "PSK", "WEP", "WPA", "LTE", "PBX", "PING", "VLAN", "DHCP", "WIFI", "HTTP", "SMTP", "IMAP", "VoIP", "IPv4", "SSID", "WPA2", "ICMP", "SNMP", "PORT", "CAVO", "IPv6", "HOST", "MESH", "SFTP", "POP3", "LACP", "LLDP", "OSPF", "PORTA", "FIBRA", "MODEM", "PROXY", "HTTPS", "TRUNK", "FRAME", "RADIO", "CLOUD", "TOKEN", "EIGRP", "VXLAN", "PPPoE", "IPSEC", "EMAIL", "BRIDGE", "SUBNET", "SERVER", "CLIENT", "SOCKET", "PACKET", "TUNNEL", "ROUTER", "SWITCH", "TELNET", "RADIUS", "SYSLOG", "BACKUP", "REMOTE", "FILTER", "ACCESS", "GATEWAY", "BONDING", "NETMASK", "ROUTING", "SEGMENT", "Manuele", "UNICAST", "ANYCAST", "GIGABIT", "SESSION", "CHANNEL", "PEERING", "FORWARD", "NETFLOW", "FIREWALL", "FAILOVER", "STARLINK", "ETHERNET", "WIRELESS", "INTERNET", "LOOPBACK", "iSINAPSi", "OVERNEXT", "PROTOCOL", "PASSWORD", "PROVIDER", "BACKHAUL", "DOWNLINK", "TERMINAL", "HOSTNAME", "DATAGRAM", "CHECKSUM", "FRAGMENT", "SECURITY", "DECODING", "ENCODING", "BANDWIDTH", "MULTICAST", "BROADCAST", "SWITCHING", "KEEPALIVE", "HANDSHAKE", "STREAMING", "networKING", "TRACEROUTE", "THROUGHPUT", "SUBNETTING", "ENCRYPTION", "MONITORING", "RIDONDANZA", "FORWARDING", "CONNESSIONE", "DIAGNOSTICA", "out-of-band", "PORT-FORWARD", "LOAD-BALANCE", "DEFAULT-GW", "SUBNET-MASK", "FULL-DUPLEX", "ACCESS-POINT", "Spanning-Tree", "SITE-TO-SITE", "SPLIT-TUNNEL", "INSTRADAMENTO", "INTERFACCIA", "COMMUTATORE"];
  let dizionario = PAROLE, rete = false;
  const gradiDi = d => (d.length / 15) | 0;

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
    const titolo = rete ? 'SPAROLE - LIVELLO NETWORKING          ' : TITOLO;
    clearWin(1, 1, 25, 80, 7);
    clearWin(1, 1, 1, 80, BARRA); print(1, centro(titolo), titolo, BARRA);
    clearWin(25, 1, 25, 80, BARRA);
    print(25, 53, 'F2', TASTO); print(cur.r, cur.c, '-suono SI/NO   ', BARRA);
    print(cur.r, cur.c, 'F8', TASTO); print(cur.r, cur.c, '-esci', BARRA);
  }
  function testoIntro() { INTRO.forEach((s, i) => print(i + 6, centro(s), s, 14)); }
  function base(c, col) { print(23, c * 30 + 8, '╔≡█≡╗', col); print(24, c * 30 + 8, '█████', col); }
  function scegli(c) {
    const n = dizionario.length, gMax = gradiDi(dizionario) - 1;
    for (;;) {
      const s = grado >= gMax ? random(n) : random(15) + grado * 15;
      if (c === 0 && s === parola[2]) continue;
      if (c === 1 && (s === parola[0] || s === parola[2])) continue;
      if (c === 2 && (s === parola[0] || s === parola[1])) continue;
      return s;
    }
  }
  function disegnaParole() {
    for (let c = 0; c < 3; c++) if (riga[c]) {
      const p = dizionario[parola[c]];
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
    else if (k === F4) { /* solo in intro: avvia il livello NETWORKING */ }
    else {
      buf[idx] = typeof k === 'string' ? k : String.fromCharCode(k % 300);
      idx++;
      if (idx === 28) { for (let i = 1; i < 29; i++) buf[i - 1] = buf[i]; buf[28] = ' '; idx--; }
      aggiornaEco();
    }
    vel = Math.min(20, Math.max(1, vel));
    const testo = bufStr();
    for (let c = 0; c < 3; c++) {
      if (!riga[c] || !testo.includes(dizionario[parola[c]])) continue;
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
          if (grado > gradiDi(dizionario) - 1) vel = Math.max(1, vel - 5);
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
    rete = false; dizionario = PAROLE;
    intestazione();
    testoIntro(); cur.on = true; stato = 'intro';
    flush();
    for (;;) {
      const k = await getch();
      if (caps) { cur.on = false; await attendiMaiuscole(); testoIntro(); cur.on = true; flush(); continue; }
      if (k === F4) { rete = true; dizionario = PAROLE_RETE; }
      break;
    }
    cur.on = false;
    intestazione();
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
  const suLocale = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (suLocale) {
    Object.defineProperty(window, '__SPAROLA', {
      get: () => ({ stato, rete, grado, punti, vite, vel, parole: [0, 1, 2].map(c => riga[c] ? dizionario[parola[c]] : null), riga: riga.slice() })
    });
  }

  /* Scena panoramica per lo screenshot hero: solo su localhost con ?debug=rete (non ha effetto sul sito pubblicato). */
  function scenaDebugRete() {
    stato = 'debug';
    renderAttivo = false;
    dirty.fill(0);
    rete = true; dizionario = PAROLE_RETE;
    const DW = 120, DH = 25, SX = 2;
    canvas.width = DW * CW * SX; canvas.height = DH * CH * SX;
    const chs = new Uint8Array(DW * DH).fill(32), ats = new Uint8Array(DW * DH).fill(7);
    const dput = (r, c, code, at) => { if (r >= 1 && r <= DH && c >= 1 && c <= DW) { const i = (r - 1) * DW + (c - 1); chs[i] = code; ats[i] = at; } };
    const dprint = (r, c, s, at) => { for (const ch of s) { dput(r, c, toCP.has(ch) ? toCP.get(ch) : 63, at); c++; } };
    const dclear = (r1, c1, r2, c2, at) => { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) dput(r, c, 32, at); };
    const off = document.createElement('canvas'); off.width = DW * CW; off.height = DH * CH;
    const ox = off.getContext('2d');
    function fotogramma() {
      for (let i = 0; i < DW * DH; i++) {
        const x = (i % DW) * CW, y = ((i / DW) | 0) * CH, at = ats[i];
        ox.fillStyle = PAL[(at >> 4) & 7]; ox.fillRect(x, y, CW, CH);
        ox.drawImage(atlas[at & 15], chs[i] * CW, 0, CW, CH, x, y, CW, CH);
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    }

    dclear(1, 1, 25, 120, 7);
    dclear(1, 1, 1, 120, BARRA);
    const tit = 'SPAROLE - LIVELLO NETWORKING';
    dprint(1, 1 + ((DW - tit.length) >> 1), tit, BARRA);
    dclear(25, 1, 25, 120, BARRA);
    dprint(25, 3, 'PUNTI=1988', BARRA);
    dprint(25, 24, 'VITE UTILI=3', BARRA);
    dprint(25, 88, 'F2', TASTO); dprint(25, 90, '-suono SI/NO   ', BARRA);
    dprint(25, 107, 'F8', TASTO); dprint(25, 109, '-esci', BARRA);

    const basi = [6, 30, 54, 78, 102];
    for (const c of basi) { dprint(23, c, '╔≡█≡╗', 2); dprint(24, c, '█████', 2); }

    // Composizione fissa: le quattro firme in evidenza, altre parole in caduta, un colpo e un'esplosione in corso.
    const caduta = [
      { s: 'OVERNEXT', r: 5, c: 16 },
      { s: 'iSINAPSi', r: 8, c: 50 },
      { s: 'networKING', r: 6, c: 88 },
      { s: 'Manuele', r: 11, c: 24 },
      { s: 'SWITCH', r: 4, c: 6 },
      { s: 'VLAN', r: 3, c: 28 },
      { s: 'LAN', r: 3, c: 72 },
      { s: 'WAN', r: 3, c: 108 },
      { s: 'PING', r: 6, c: 4 },
      { s: 'TCP', r: 7, c: 32 },
      { s: 'UDP', r: 9, c: 8 },
      { s: 'DNS', r: 10, c: 70 },
      { s: 'DHCP', r: 5, c: 108 },
      { s: 'FIREWALL', r: 9, c: 92 },
      { s: 'SUBNET', r: 12, c: 6 },
      { s: 'BRIDGE', r: 13, c: 80 },
      { s: 'MODEM', r: 14, c: 6 },
      { s: 'FIBRA', r: 16, c: 18 },
      { s: 'WIFI', r: 12, c: 108 },
      { s: 'BONDING', r: 16, c: 40 },
      { s: 'FAILOVER', r: 15, c: 86 },
      { s: 'STARLINK', r: 18, c: 8 },
      { s: 'PBX', r: 19, c: 40 },
      { s: 'VoIP', r: 19, c: 70 },
      { s: 'NAT', r: 17, c: 108 },
      { s: 'VPN', r: 20, c: 22 },
      { s: 'ETHERNET', r: 4, c: 86 },
      { s: 'LOOPBACK', r: 14, c: 28 },
      { s: 'ROUTER', r: 4, c: 50 },
      { s: 'GATEWAY', r: 13, c: 53 }
    ];
    for (const w of caduta) dprint(w.r, w.c, w.s, PAROLA_AT);

    // raggio del cannone centrale verso GATEWAY (centrato sulla base a col 54, parola a col 53)
    const bx = 56;
    dprint(22, bx, '⌂', 14);
    for (let r = 21; r > 13; r--) dprint(r, bx, '|', 4);

    // esplosione su ROUTER (6 lettere a col 50): il fotogramma da 9 colonne parte a col 49 e lo copre interamente
    for (let l = 0; l < 3; l++) dprint(4 + l - 1, 49, ESPLOSIONE[2][l], 14);

    const fine = () => { fotogramma(); document.documentElement.dataset.sparolaFoto = 'ok'; };
    fine();
    requestAnimationFrame(fine);
  }

  if (suLocale && new URLSearchParams(location.search).get('debug') === 'rete') scenaDebugRete();
  else (async () => { for (;;) { await sessione(); await dos(); } })();
})();
