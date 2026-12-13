// overnext.biz — genera le infografiche SVG originali (palette iSINAPSi) e il catalogo src/_data/infoCatalogo.json.
// Uso: node strumenti/genera-infografiche.mjs   (scrive in src/assets/infografiche/)
// Solo schemi concettuali con etichette brevi: nessun marchio di terzi, nessun numero inventato.
import { mkdirSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../src/assets/infografiche/', import.meta.url));
const CAT = fileURLToPath(new URL('../src/_data/infoCatalogo.json', import.meta.url));

// Palette iSINAPSi (dal sito software: Matrix, PCXX1, mailx, networKING + ausiliari del terminale)
const M = '#B0FF00', MM = '#D6FF7A', ML = '#6B9A00', Y = '#FFD400', B = '#82AAFF', V = '#A78BFA', L = '#4ADE80', C = '#38BDF8', A = '#F59E0B', R = '#F87171', TX = '#e6e9f2', DIM = '#4b5266';
const COLORI = { M, Y, B, V, L, C, A, R };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ids = Object.fromEntries(Object.entries(COLORI).map(([k, v]) => [v, 'a' + k]));

const T = (x, y, s, c = TX, sz = 12, a = 'middle', b = false) => `<text x="${x}" y="${y}" fill="${c}" font-size="${sz}" text-anchor="${a}"${b ? ' font-weight="700"' : ''}>${esc(s)}</text>`;
const Rc = (x, y, w, h, c, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 4}" fill="${o.fill ?? 'none'}" stroke="${c}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}/>`;
const Ci = (x, y, r, c, o = {}) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.fill ?? 'none'}" stroke="${c}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}/>`;
const Ln = (x1, y1, x2, y2, c, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${o.sw ?? 2}"${o.flow ? ' stroke-dasharray="5 4" class="f"' : o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.arrow ? ` marker-end="url(#${ids[c] || 'aM'})"` : ''}${o.op ? ` opacity="${o.op}"` : ''}/>`;
const Pa = (d, c, o = {}) => `<path d="${d}" fill="${o.fill ?? 'none'}" stroke="${c}" stroke-width="${o.sw ?? 1.5}" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}/>`;
// riquadro con etichetta centrata (cx, cy = centro)
const Bx = (cx, cy, w, h, label, c, o = {}) => Rc(cx - w / 2, cy - h / 2, w, h, c, { fill: o.fill ?? '#0d0f17', r: o.r ?? 4, dash: o.dash }) + T(cx, cy + 4, label, o.tc ?? c, o.sz ?? 12, 'middle', o.b);
// icone semplici (disegnate da zero, generiche)
const pc = (x, y, c = M, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Rc(-17, -13, 34, 22, c, { fill: '#0d0f17', r: 2 })}${Ln(0, 9, 0, 15, c, { sw: 1.5 })}${Ln(-9, 15, 9, 15, c, { sw: 1.5 })}</g>`;
const sat = (x, y, c = C, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Rc(-6, -6, 12, 12, c, { fill: '#0d0f17', r: 2 })}${Rc(-26, -4, 16, 8, c, { r: 1 })}${Rc(10, -4, 16, 8, c, { r: 1 })}${Ln(-18, -4, -18, 4, c, { sw: 1 })}${Ln(18, -4, 18, 4, c, { sw: 1 })}${Ln(0, 6, 0, 11, c, { sw: 1.5 })}</g>`;
const dish = (x, y, c = C, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Pa('M-16 -8 Q0 14 16 -8 Z', c, { fill: '#0d0f17' })}${Ln(0, 2, 0, 14, c, { sw: 1.5 })}${Ln(-8, 14, 8, 14, c, { sw: 1.5 })}${Ln(0, -2, 6, -12, c, { sw: 1.2 })}</g>`;
const cloud = (x, y, c = B, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Pa('M-22 8 Q-30 8 -28 0 Q-26 -8 -17 -6 Q-14 -17 -2 -15 Q8 -22 15 -12 Q27 -12 26 0 Q28 8 20 8 Z', c, { fill: '#0d0f17' })}</g>`;
const sole = (x, y, c = Y, s = 1) => { let r = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r += Ln((Math.cos(a) * 12).toFixed(1), (Math.sin(a) * 12).toFixed(1), (Math.cos(a) * 19).toFixed(1), (Math.sin(a) * 19).toFixed(1), c, { sw: 2 }); } return `<g transform="translate(${x},${y}) scale(${s})">${Ci(0, 0, 8, c, { fill: c, op: 0.9, sw: 1 })}${r}</g>`; };
const luna = (x, y, c = B, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Pa('M6 -16 A15 15 0 1 0 14 8 A12 12 0 0 1 6 -16 Z', c, { fill: '#0d0f17' })}</g>`;
const lucchetto = (x, y, c = M, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Rc(-9, -3, 18, 14, c, { fill: '#0d0f17', r: 2 })}${Pa('M-5 -3 V-8 A5 5 0 0 1 5 -8 V-3', c)}${Ci(0, 4, 1.8, c, { fill: c })}</g>`;
const cilindro = (x, y, c = B, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Pa('M-14 -12 V12 A14 5 0 0 0 14 12 V-12', c, { fill: '#0d0f17' })}${`<ellipse cx="0" cy="-12" rx="14" ry="5" fill="#0d0f17" stroke="${c}" stroke-width="1.5"/>`}${Pa('M-14 0 A14 5 0 0 0 14 0', c, { op: 0.7 })}</g>`;
const telefono = (x, y, c = Y, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Rc(-8, -13, 16, 26, c, { fill: '#0d0f17', r: 3 })}${Ci(0, 8, 1.6, c, { fill: c })}${Ln(-4, -9, 4, -9, c, { sw: 1 })}</g>`;
const batteria = (x, y, livello, c = A, s = 1) => { let b = ''; for (let i = 0; i < livello; i++) b += Rc(-15 + i * 10, -8, 8, 16, c, { fill: c, r: 1, sw: 0 }); return `<g transform="translate(${x},${y}) scale(${s})">${Rc(-18, -12, 36, 24, c, { fill: '#0d0f17', r: 3 })}${Rc(18, -5, 4, 10, c, { fill: c, r: 1, sw: 0 })}${b}</g>`; };
const auto = (x, y, c = L, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Pa('M-24 6 V-2 Q-22 -4 -14 -5 L-8 -13 H10 L18 -5 Q24 -4 24 0 V6 Z', c, { fill: '#0d0f17' })}${Ci(-13, 7, 4, c, { fill: '#0d0f17' })}${Ci(13, 7, 4, c, { fill: '#0d0f17' })}${Ln(-2, -12, -2, -5, c, { sw: 1 })}</g>`;
const telecamera = (x, y, c = R, s = 1) => `<g transform="translate(${x},${y}) scale(${s})">${Rc(-16, -8, 26, 16, c, { fill: '#0d0f17', r: 3 })}${Pa('M10 -3 L20 -8 V8 L10 3 Z', c, { fill: '#0d0f17' })}${Ci(-6, 0, 3.5, c)}${Ln(-4, 8, -4, 14, c, { sw: 1.5 })}${Ln(-12, 14, 4, 14, c, { sw: 1.5 })}</g>`;

const FRECCE = Object.entries(COLORI).map(([k, v]) => `<marker id="a${k}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="${v}"/></marker>`).join('');
const STILE = `<style>text{font-family:"JetBrains Mono",ui-monospace,Consolas,Menlo,"DejaVu Sans Mono",monospace}@media (prefers-reduced-motion:no-preference){.f{animation:d 1.1s linear infinite}.bl{animation:b 1.1s steps(1) infinite}}@keyframes d{to{stroke-dashoffset:-9}}@keyframes b{50%{opacity:0}}</style>`;

function svg(id, titolo, acc, corpo, alt) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 225" width="360" height="225" role="img" aria-label="${esc(alt)}"><title>${esc(titolo)}</title>${STILE}<defs>${FRECCE}</defs>` +
    `<rect x="0.75" y="0.75" width="358.5" height="223.5" rx="6" fill="#07080d" stroke="${acc}" stroke-opacity=".45" stroke-width="1.5"/>` +
    T(14, 25, '› ' + titolo, acc, 13, 'start', true) + Ln(14, 34, 346, 34, acc, { sw: 1, op: 0.35 }) + corpo + `</svg>\n`;
}

const INFO = [];
function def(id, titolo, acc, tag, alt, corpo) { INFO.push({ id, titolo, acc, tag, alt, corpo }); }

// ---------- 1 reti ----------
def('rete-locale', 'rete locale', M, ['reti', 'sistemistica'], 'Schema di una rete locale: Internet, router, switch e i dispositivi collegati (computer, access point, NAS, telefono).',
  cloud(180, 58, B, 0.9) + T(228, 62, 'INTERNET', B, 11, 'start') + Ln(180, 70, 180, 84, M, { flow: 1 }) +
  Bx(180, 98, 100, 24, 'ROUTER', M) + Ln(180, 110, 180, 124, M, { flow: 1 }) + Bx(180, 138, 100, 24, 'SWITCH', MM) +
  [45, 125, 235, 315].map((x, i) => Ln(180, 150, x, 176, MM, { sw: 1.5 }) + Bx(x, 190, 64, 24, ['PC', 'WI-FI', 'NAS', 'TEL'][i], C, { sz: 11 })).join(''));

def('vlan', 'reti separate (VLAN)', V, ['reti', 'sicurezza'], 'Un solo switch con tre reti virtuali separate: ufficio, ospiti e dispositivi IoT, che non si vedono tra loro.',
  Bx(180, 56, 150, 26, 'SWITCH · VLAN', V) +
  [[M, 'UFFICIO', 70], [B, 'OSPITI', 180], [Y, 'IOT', 290]].map(([c, n, x]) => Ln(180, 69, x, 98, c, { sw: 1.5 }) + Rc(x - 52, 98, 104, 82, c, { dash: '4 3', fill: '#0d0f17' }) + T(x, 116, n, c, 12, 'middle', true) + [-24, 0, 24].map(d => Ci(x + d, 146, 6, c, { fill: c, op: 0.85, sw: 1 })).join('') + Ln(x - 24, 146, x + 24, 146, c, { sw: 1, op: 0.5 })).join('') +
  T(180, 205, 'stesso switch, reti isolate', TX, 12));

def('bonding', 'bonding', Y, ['reti', 'bonding', 'starlink'], 'Schema del bonding: due link di rete vengono combinati dal router in un’unica connessione.',
  Bx(52, 80, 80, 26, 'LINK A', C) + Bx(52, 150, 80, 26, 'LINK B', B) +
  Ln(92, 80, 138, 112, C, { flow: 1 }) + Ln(92, 150, 138, 118, B, { flow: 1 }) +
  Bx(180, 115, 82, 48, 'ROUTER', Y, { b: 1 }) + T(180, 130, 'bonding', Y, 11) +
  Ln(221, 115, 262, 115, Y, { sw: 4, flow: 1 }) + Bx(306, 115, 80, 26, 'UNA RETE', M) +
  T(180, 205, 'più link, una connessione unica', TX, 12));

def('failover', 'failover', A, ['reti', 'bonding', 'starlink'], 'Failover: in condizioni normali lavora il link primario; se si guasta, subentra automaticamente il link di backup.',
  [[14, 'normale', false], [190, 'guasto', true]].map(([x0, n, g]) =>
    T(x0 + 78, 56, n, g ? R : M, 12, 'middle', true) +
    Bx(x0 + 34, 90, 62, 24, 'PRIMARIO', g ? R : M, { sz: 11, dash: g ? '3 3' : '' }) + Bx(x0 + 34, 160, 62, 24, 'BACKUP', g ? Y : DIM, { sz: 11, tc: g ? Y : '#8b92a8', dash: g ? '' : '3 3' }) +
    (g ? Ln(x0 + 82, 98, x0 + 98, 114, R, { sw: 3 }) + Ln(x0 + 98, 98, x0 + 82, 114, R, { sw: 3 }) : '') +
    Ln(x0 + 66, 90, x0 + 118, 122, g ? R : M, { sw: g ? 1.5 : 2.5, dash: g ? '3 4' : '', flow: !g, op: g ? 0.5 : 1 }) +
    Ln(x0 + 66, 160, x0 + 118, 128, g ? Y : DIM, { sw: g ? 2.5 : 1.5, flow: g, dash: g ? '' : '3 4' }) +
    Ci(x0 + 134, 125, 17, g ? Y : M, { fill: '#0d0f17' }) + T(x0 + 134, 129, 'LAN', TX, 11)).join('') +
  Ln(180, 50, 180, 190, ML, { sw: 1, dash: '2 4', op: 0.6 }) + T(180, 212, 'se cade uno, l’altro subentra', TX, 12));

def('bilanciamento', 'bilanciamento del carico', C, ['reti', 'bonding'], 'Bilanciamento del carico: il traffico di più utenti viene distribuito su più link di uscita.',
  [70, 115, 160].map(y => Ci(36, y, 9, MM, { fill: MM, op: 0.8, sw: 1 }) + Ln(46, y, 112, 115, MM, { sw: 1.2, flow: 1 })).join('') + T(36, 190, 'CLIENTI', MM, 11) +
  Bx(150, 115, 98, 44, 'BILANCIATORE', C, { sz: 10, b: 1 }) +
  [[70, C], [115, B], [160, V]].map(([y, c], i) => Ln(199, 115, 258, y, c, { sw: 2, flow: 1 }) + Bx(300, y, 80, 26, 'LINK ' + (i + 1), c, { sz: 11 })).join('') +
  T(180, 210, 'il carico si distribuisce', TX, 12));

// ---------- Starlink / satellite ----------
def('starlink-satellite', 'rete via satellite', C, ['starlink', 'reti'], 'Connessione via satellite: il satellite comunica con un’antenna, che alimenta router e rete locale anche dove le reti tradizionali non arrivano.',
  sat(268, 62, C, 1.1) + T(268, 92, 'SATELLITE', C, 11) + dish(70, 130, C, 1.3) + T(70, 166, 'ANTENNA', C, 11) +
  Ln(250, 76, 90, 118, C, { dash: '4 4', flow: 1, sw: 1.5 }) +
  Ln(96, 138, 142, 138, M, { flow: 1 }) + Bx(176, 138, 66, 26, 'ROUTER', M) + Ln(209, 138, 252, 138, M, { flow: 1 }) + Bx(298, 138, 80, 26, 'RETE LOCALE', MM, { sz: 11 }) +
  T(180, 205, 'connettività anche dove la rete non arriva', TX, 11));

def('rete-gestione', 'rete di gestione out-of-band', A, ['starlink', 'reti', 'sicurezza'], 'Due reti separate: il traffico dei clienti passa sulla connessione principale, mentre una rete di gestione privata out-of-band consente l’intervento tecnico. Oltre 100 installazioni Starlink in tutta Italia.',
  Rc(14, 48, 82, 140, M, { dash: '4 3', fill: '#0d0f17' }) + T(55, 66, 'IMPIANTO', M, 11) + Bx(55, 118, 62, 26, 'ROUTER', M, { sz: 11 }) +
  Ln(86, 106, 262, 76, M, { flow: 1 }) + T(176, 78, 'traffico clienti', M, 11) + Bx(306, 72, 78, 26, 'INTERNET', M, { sz: 11 }) +
  Ln(86, 130, 262, 164, A, { flow: 1 }) + T(176, 166, 'rete di gestione', A, 11) + Bx(306, 168, 78, 26, 'GESTIONE', A, { sz: 11 }) +
  Ln(130, 100, 130, 148, ML, { sw: 1, dash: '2 3' }) + T(180, 207, 'oltre 100 installazioni Starlink', TX, 12));

def('reti-ibride', 'reti ibride', C, ['reti', 'starlink', 'bonding'], 'Reti ibride: rame, fibra, radio, rete mobile e satellite convergono in un unico router al servizio dell’azienda.',
  ['RAME', 'FIBRA', 'RADIO', '4G / 5G', 'SATELLITE'].map((n, i) => { const y = 54 + i * 34, c = [A, M, Y, B, C][i]; return Bx(56, y, 84, 24, n, c, { sz: 11 }) + Ln(98, y, 168, 124, c, { sw: 1.3, flow: 1 }); }).join('') +
  Bx(204, 124, 70, 56, 'ROUTER', M, { b: 1 }) + Ln(240, 124, 278, 124, M, { sw: 3, flow: 1 }) + Bx(318, 124, 56, 26, 'AZIENDA', MM, { sz: 10 }));

// ---------- telefonia ----------
def('centralino', 'telefonia: PBX e VoIP', Y, ['telefonia', 'reti'], 'Centralino PBX che collega i telefoni dell’azienda sia alle linee tradizionali sia alla telefonia VoIP via Internet.',
  [66, 118, 170].map(y => telefono(40, y, Y, 0.9) + Ln(58, y, 120, 118, Y, { sw: 1.3 })).join('') +
  Bx(156, 118, 70, 60, 'PBX', Y, { b: 1 }) +
  Ln(191, 100, 252, 80, Y, { flow: 1 }) + Bx(300, 78, 90, 26, 'TRADIZIONALE', A, { sz: 10 }) +
  Ln(191, 136, 252, 164, B, { flow: 1 }) + Bx(300, 164, 90, 26, 'VoIP · WEB', B, { sz: 11 }) + T(180, 210, 'tradizionale e VoIP', TX, 12));

def('cablaggio', 'cablaggio strutturato', L, ['reti', 'telefonia'], 'Cablaggio strutturato: dalle prese a muro al patch panel e allo switch, dentro un armadio rack.',
  Bx(50, 120, 66, 30, 'PRESE', L, { sz: 11 }) + Ln(83, 120, 118, 120, L, { sw: 1.5 }) + T(100, 110, 'cavi', L, 10) +
  Rc(118, 56, 222, 130, MM, { dash: '5 3', fill: '#0d0f17' }) + T(229, 74, 'ARMADIO RACK', MM, 11) +
  Bx(165, 120, 82, 34, 'PATCH', L, { sz: 11 }) + Ln(206, 120, 244, 120, L, { sw: 1.5, flow: 1 }) + Bx(288, 120, 70, 34, 'SWITCH', M, { sz: 11 }) +
  [0, 1, 2, 3].map(i => Ci(145 + i * 14, 142, 2.5, L, { fill: L, sw: 0 })).join('') + [0, 1, 2, 3].map(i => Rc(266 + i * 12, 138, 8, 8, M, { r: 1, sw: 1 })).join('') +
  T(180, 210, 'ordine, etichette, ripetibilità', TX, 11));

// ---------- sicurezza ----------
def('difesa-a-strati', 'sicurezza a strati', M, ['sicurezza', 'reti'], 'Sicurezza a strati: perimetro, rete, dispositivi e dati protetti da livelli concentrici.',
  [[84, B], [64, V], [44, C], [24, M]].map(([r, c]) => Ci(110, 126, r, c, { sw: 1.8, fill: '#0d0f17' })).join('') + lucchetto(110, 124, M, 1.3) +
  [['PERIMETRO', 66, B, 84], ['RETE', 92, V, 64], ['DISPOSITIVI', 122, C, 44], ['DATI', 142, M, 24]].map(([n, y, c, r]) => { const x = 110 + Math.sqrt(r * r - (y - 126) ** 2); return Ln(x.toFixed(1), y, 222, y, c, { sw: 1.2 }) + Ci(x.toFixed(1), y, 2.5, c, { fill: c, sw: 0 }) + T(228, y + 4, n, c, 12, 'start'); }).join(''));

def('backup', 'backup locale e cloud', B, ['sicurezza', 'sistemistica'], 'Backup: i dati vengono copiati sia in locale sia nel cloud, così da poter essere ripristinati.',
  cilindro(46, 112, M, 1.4) + T(46, 148, 'DATI', M, 11) +
  Ln(70, 106, 150, 78, M, { flow: 1 }) + Ln(70, 118, 150, 160, M, { flow: 1 }) +
  Bx(196, 78, 92, 28, 'COPIA LOCALE', Y, { sz: 10 }) + cloud(196, 162, B, 0.9) + T(196, 186, 'COPIA CLOUD', B, 10) +
  Ln(246, 78, 296, 112, Y, { sw: 1.5, dash: '3 3' }) + Ln(236, 160, 296, 122, B, { sw: 1.5, dash: '3 3' }) + Bx(318, 117, 50, 30, 'RIPR.', L, { sz: 11 }) +
  T(180, 212, 'se perdi un dato, lo recuperi', TX, 11));

def('videosorveglianza', 'videosorveglianza con AI', R, ['sicurezza', 'ai', 'automazione'], 'Videosorveglianza potenziata con intelligenza artificiale: la telecamera invia le immagini a un filtro AI che scarta i falsi allarmi e segnala solo gli eventi reali.',
  telecamera(44, 104, R, 1.3) + T(44, 138, 'TELECAMERA', R, 10) + Ln(74, 104, 120, 104, R, { flow: 1 }) +
  Bx(154, 104, 64, 50, 'AI', V, { b: 1, sz: 14 }) + T(154, 118, 'filtro', V, 10) +
  Ln(186, 90, 238, 72, M, { flow: 1 }) + Bx(290, 72, 100, 28, 'ALLARME REALE', M, { sz: 10 }) +
  Ln(186, 120, 238, 150, DIM, { dash: '3 3' }) + Bx(290, 152, 100, 28, 'FALSI ALLARMI', DIM, { sz: 10, tc: '#8b92a8', dash: '3 3' }) +
  T(180, 208, 'meno falsi allarmi', TX, 12));

// ---------- energia ----------
def('fotovoltaico', 'impianto fotovoltaico', Y, ['energia', 'automazione'], 'Impianto fotovoltaico: i pannelli producono energia, l’inverter la rende utilizzabile per le utenze, per la rete e per l’accumulo.',
  sole(40, 60, Y, 1) + [0, 1, 2].map(r => [0, 1, 2].map(c => { const x = 16 + c * 32 + (2 - r) * 7, y = 88 + r * 20; return `<polygon points="${x},${y + 17} ${x + 27},${y + 17} ${x + 34},${y} ${x + 7},${y}" fill="#0b1f4a" stroke="${B}" stroke-width="1.2"/>`; }).join('')).join('') +
  Ln(128, 120, 160, 120, Y, { flow: 1 }) + Bx(190, 120, 58, 36, 'INVERTER', Y, { sz: 10 }) +
  [[82, M, 'UTENZE'], [120, C, 'RETE'], [158, A, 'ACCUMULO']].map(([y, c, n]) => Ln(219, 120, 262, y, c, { flow: 1, sw: 1.6 }) + Bx(306, y, 84, 24, n, c, { sz: 10 })).join('') +
  T(180, 206, 'dal sole all’energia utile', TX, 12));

def('accumulo', 'accumulo di energia', A, ['energia'], 'Accumulo: di giorno l’impianto carica la batteria con l’energia in eccesso; la sera la batteria alimenta le utenze.',
  T(88, 56, 'GIORNO', Y, 12, 'middle', true) + sole(50, 94, Y, 0.9) + Ln(74, 100, 100, 118, Y, { flow: 1, arrow: 1 }) + batteria(120, 130, 2, A, 1.1) + T(88, 172, 'la batteria si carica', TX, 10) +
  Ln(180, 44, 180, 190, ML, { sw: 1, dash: '2 4', op: 0.6 }) +
  T(272, 56, 'SERA', B, 12, 'middle', true) + luna(226, 92, B, 0.9) + batteria(236, 134, 3, A, 1.1) + Ln(260, 134, 292, 134, A, { flow: 1, arrow: 1 }) + Bx(322, 134, 40, 26, 'CASA', M, { sz: 10 }) + T(272, 172, 'la batteria alimenta', TX, 10) +
  T(180, 208, 'produrre ora, usare dopo', TX, 12));

def('ricarica-ev', 'ricarica veicoli elettrici', L, ['ev', 'energia'], 'Ricarica di veicoli elettrici: dall’impianto elettrico, al quadro, alla colonnina, fino all’auto; potenze da 3 kW a 150 kW e oltre.',
  Bx(48, 100, 66, 30, 'RETE · FV', Y, { sz: 10 }) + Ln(82, 100, 112, 100, Y, { flow: 1 }) + Bx(138, 100, 48, 30, 'QUADRO', MM, { sz: 10 }) + Ln(163, 100, 192, 100, L, { flow: 1 }) +
  Rc(192, 74, 38, 52, L, { fill: '#0d0f17', r: 6 }) + Rc(200, 82, 22, 14, L, { r: 2 }) + Pa('M211 104 V112', L, { sw: 2 }) + T(211, 146, 'WALLBOX', L, 10) +
  Pa('M230 112 Q252 112 262 128', L, { sw: 2 }) + auto(300, 138, L, 1.5) +
  T(180, 190, 'da 3 kW a 150 kW e oltre', L, 12) + T(180, 208, 'dalla casa alla flotta', TX, 11));

// ---------- AI ----------
def('ai-processi', 'AI nei processi', V, ['ai', 'automazione'], 'Intelligenza artificiale nei processi aziendali: i dati entrano nell’AI, che supporta le persone a decidere meglio e più in fretta. L’AI non sostituisce le persone: le potenzia.',
  ['SENSORI', 'DOCUMENTI', 'RETE'].map((n, i) => { const y = 66 + i * 46; return Bx(52, y, 76, 24, n, [C, B, M][i], { sz: 10 }) + Ln(90, y, 146, 112, [C, B, M][i], { flow: 1, sw: 1.3 }); }).join('') +
  `<polygon points="180,78 208,94 208,128 180,144 152,128 152,94" fill="#0b0818" stroke="${V}" stroke-width="2"/>` + T(180, 117, 'AI', V, 18, 'middle', true) +
  Ln(208, 111, 258, 111, V, { sw: 3, flow: 1 }) + Bx(304, 111, 80, 30, 'PERSONE', M, { b: 1, sz: 11 }) +
  T(304, 140, 'decidono', M, 10) + T(180, 206, 'l’AI potenzia le persone', TX, 12));

def('ai-anomalie', 'AI e anomalie', R, ['ai', 'sicurezza', 'reti'], 'Intelligenza artificiale che sorveglia l’andamento del traffico di una rete e segnala un comportamento anomalo.',
  Rc(18, 74, 324, 74, ML, { dash: '3 3', fill: 'none', op: 0.5 }) + T(24, 70, 'comportamento normale', MM, 10, 'start') +
  Pa('M18 112 q10 -18 20 0 t20 0 t20 0 t20 0 t20 0 L168 112 L176 52 L184 150 L192 112 q10 -18 20 0 t20 0 t20 0 t20 0 t20 0 t20 0', M, { sw: 2 }) +
  Ci(180, 100, 30, R, { dash: '4 3', sw: 1.8 }) + T(180, 172, 'ANOMALIA', R, 12, 'middle', true) + Ln(180, 130, 180, 162, R, { arrow: 1, sw: 1.4 }) +
  Bx(300, 190, 90, 24, 'AI · ALERT', V, { sz: 11 }) + T(120, 192, 'segnalata subito', TX, 11));

// ---------- Apple / hardware ----------
def('diagnosi-hardware', 'diagnosi hardware', B, ['apple', 'hardware', 'sistemistica'], 'Diagnosi hardware: un computer viene sottoposto a controlli su alimentazione, memoria, disco e schermo, per individuare il componente da verificare.',
  pc(60, 118, B, 2.2) + T(60, 176, 'COMPUTER', B, 11) +
  [['ALIMENTAZIONE', M, '✓'], ['MEMORIA', M, '✓'], ['DISCO', A, '!'], ['SCHERMO', M, '✓']].map(([n, c, s], i) => { const y = 60 + i * 34; return Ln(110, 118, 134, y, c, { sw: 1, op: 0.6 }) + Rc(134, y - 12, 150, 24, c, { fill: '#0d0f17' }) + T(142, y + 4, n, c, 11, 'start') + T(270, y + 5, s, c, 14, 'middle', true); }).join('') +
  T(180, 206, 'si isola il componente da verificare', TX, 11));

def('recupero-dati', 'recupero dati', Y, ['hardware', 'sicurezza', 'apple'], 'Recupero dati da un supporto danneggiato: si crea una copia (immagine) del supporto e si lavora sulla copia, non sull’originale.',
  Bx(50, 112, 74, 40, 'SUPPORTO', R, { sz: 10 }) + Pa('M80 94 l-6 8 l8 6 l-6 8', R, { sw: 1.5 }) + T(50, 150, 'danneggiato', R, 10) +
  Ln(88, 112, 130, 112, Y, { flow: 1 }) + Bx(168, 112, 66, 40, 'COPIA', Y, { sz: 11 }) + T(168, 150, 'immagine', Y, 10) +
  Ln(203, 112, 244, 112, M, { flow: 1 }) + Bx(290, 112, 78, 40, 'FILE', M, { sz: 11 }) + T(290, 150, 'recuperati', M, 10) +
  T(180, 196, 'si lavora sulla copia, non sull’originale', TX, 11));

// ---------- MUSEXLAB ----------
def('musexlab-ciclo', 'MUSEXLAB: dal problema alla soluzione', M, ['musexlab', 'automazione', 'generale'], 'Nel laboratorio MUSEXLAB si replicano i problemi elettronici, meccatronici e informatici per offrire soluzioni ai clienti.',
  Bx(70, 82, 108, 34, 'PROBLEMA', R, { sz: 11 }) + T(70, 112, 'del cliente', R, 10) +
  Ln(126, 82, 232, 82, MM, { flow: 1, arrow: 1 }) +
  Bx(290, 82, 112, 34, 'MUSEXLAB', M, { sz: 11, b: 1 }) + T(290, 112, 'si replica in lab', M, 10) +
  Ln(290, 100, 290, 136, MM, { flow: 1, arrow: 1 }) +
  Bx(290, 154, 112, 34, 'SOLUZIONE', L, { sz: 11 }) + T(290, 184, 'verificata', L, 10) +
  Ln(232, 154, 126, 154, L, { flow: 1, arrow: 1 }) + Bx(70, 154, 108, 34, 'CLIENTE', Y, { sz: 11 }) + T(70, 184, 'risolto', Y, 10) +
  T(180, 208, 'elettronica · meccatronica · IT', TX, 11));

def('automazione', 'sensori e automazione', L, ['automazione', 'energia', 'musexlab'], 'Automazione: un sensore misura, un controllore decide, un attuatore agisce, e il risultato viene misurato di nuovo in un ciclo continuo.',
  Bx(50, 110, 70, 30, 'SENSORE', C, { sz: 10 }) + Ln(85, 110, 128, 110, C, { flow: 1, arrow: 1 }) + Bx(170, 110, 76, 30, 'CONTROLLO', L, { sz: 10 }) + Ln(208, 110, 250, 110, L, { flow: 1, arrow: 1 }) + Bx(300, 110, 76, 30, 'ATTUATORE', A, { sz: 10 }) +
  Pa('M300 126 V168 H50 V126', MM, { dash: '4 3', sw: 1.4 }) + T(175, 188, 'misura · decide · agisce', MM, 11) + T(175, 62, 'PLC · quadri · linee di produzione', TX, 10));

// ---------- help desk ----------
def('assistenza-remota', 'assistenza a distanza', B, ['helpdesk', 'sicurezza'], 'Assistenza remota in tre passi: scarica il programma, segui le indicazioni ricevute, collegamento sicuro con il tecnico.',
  pc(56, 80, B, 1.4) + T(56, 118, 'TU', B, 11) + pc(304, 80, M, 1.4) + T(304, 118, 'TECNICO', M, 11) +
  Ln(84, 80, 276, 80, B, { flow: 1 }) + lucchetto(180, 72, M, 1.2) + T(180, 104, 'collegamento sicuro', MM, 10) +
  [['1', 'scarica', 30], ['2', 'indicazioni', 128], ['3', 'ci colleghiamo', 236]].map(([n, t, x]) => Ci(x, 160, 10, Y, { fill: '#0d0f17' }) + T(x, 164, n, Y, 12, 'middle', true) + T(x + 16, 164, t, TX, 11, 'start')).join('') +
  T(180, 206, 'via email o WhatsApp/Telegram', MM, 10));

// ---------- retro ----------
def('retrocomputing', 'retrocomputing', M, ['retro', 'giochi', 'apple'], 'Schermo di un vecchio computer con il prompt di MS-DOS: il gioco SPAROLA, nato nel 1988, ricostruito per il web.',
  Rc(60, 46, 240, 140, M, { fill: '#0d0f17', r: 14, sw: 2.5 }) + Rc(72, 58, 216, 116, ML, { r: 6, sw: 1, op: 0.5 }) +
  T(84, 82, 'C:\\> SPAROLA', M, 13, 'start', true) + T(84, 104, 'MS-DOS · 1988', MM, 11, 'start') +
  [['mondo', 160, 122], ['rete', 214, 138], ['byte', 118, 150]].map(([w, x, y]) => T(x, y, w, Y, 11, 'start')).join('') +
  `<rect x="84" y="160" width="9" height="3" fill="${M}" class="bl"/>` + Ln(110, 196, 250, 196, ML, { sw: 3, op: 0.6 }) + T(180, 214, 'dal 1988 al browser', TX, 11));

const MORSE = { O: '---', V: '...-', E: '.', R: '.-.', N: '-.', X: '-..-', T: '-' };
def('morse', 'codice Morse: overnext', Y, ['retro', 'reti', 'generale'], 'La parola «overnext» scritta in codice Morse, lettera per lettera: O, V, E, R, N, E, X, T.',
  [['O', 'V', 'E', 'R'], ['N', 'E', 'X', 'T']].map((col, ci) => col.map((l, i) => {
    const x0 = 24 + ci * 170, y = 66 + i * 36; let g = ''; let x = x0 + 34;
    for (const s of MORSE[l]) { if (s === '.') { g += Ci(x + 4, y - 4, 4, Y, { fill: Y, sw: 0 }); x += 16; } else { g += Rc(x, y - 8, 22, 8, Y, { fill: Y, r: 2, sw: 0 }); x += 30; } }
    return T(x0 + 8, y, l, M, 18, 'middle', true) + g;
  }).join('')).join('') + T(180, 214, 'logica, Morse, radio a galena', TX, 11));

// ---------- spazio / tempo ----------
function rumore(x, y, s, n, seed) { let r = '', k = seed; for (let i = 0; i < n; i++) { k = (k * 1103515245 + 12345) & 0x7fffffff; const px = x + 3 + (k % (s - 6)); k = (k * 1103515245 + 12345) & 0x7fffffff; const py = y + 3 + (k % (s - 6)); r += `<circle cx="${px}" cy="${py}" r="1" fill="${TX}" opacity="0.55"/>`; } return r; }
def('astrofotografia', 'astrofotografia: somma delle pose', V, ['spazio', 'musexlab'], 'Astrofotografia: più pose dello stesso cielo, ciascuna con rumore diverso, vengono sommate in un’unica immagine più pulita.',
  [0, 1, 2, 3].map(i => { const x = 22 + (i % 2) * 54, y = 56 + Math.floor(i / 2) * 54; return Rc(x, y, 48, 48, DIM, { fill: '#04030b', r: 2, sw: 1 }) + rumore(x, y, 48, 14, 7 + i * 31) + Ci(x + 24, y + 24, 2.2, TX, { fill: TX, sw: 0 }); }).join('') + T(76, 176, 'POSE', TX, 10) +
  Ln(138, 106, 200, 106, V, { sw: 3, flow: 1, arrow: 1 }) + T(170, 96, 'somma', V, 10) +
  Rc(214, 56, 110, 108, V, { fill: '#04030b', r: 3 }) + [[246, 90, 3], [290, 78, 2], [270, 126, 3.2], [306, 140, 2], [236, 142, 1.6], [296, 108, 1.6]].map(([x, y, r]) => Ci(x, y, r, '#fff', { fill: '#fff', sw: 0 }) + Ci(x, y, r + 3, V, { sw: 0.8, op: 0.5 })).join('') + T(269, 180, 'IMMAGINE FINALE', V, 10) +
  T(180, 208, 'segnale in più, rumore in meno', TX, 11));

def('tempo-ntp', 'tempo di rete (NTP)', C, ['reti', 'musexlab', 'spazio'], 'Server NTP Stratum-1 con GPS: un ricevitore GPS fornisce l’ora esatta al server, che la distribuisce ai dispositivi della rete.',
  sat(60, 66, C, 1) + T(60, 96, 'GPS', C, 11) + Ln(70, 82, 120, 120, C, { dash: '4 4', flow: 1 }) +
  Bx(150, 130, 84, 44, 'NTP', M, { b: 1 }) + T(150, 148, 'Stratum-1', M, 10) + 
  [62, 112, 162].map(y => Ln(192, 130, 262, y, MM, { flow: 1, sw: 1.3 }) + pc(292, y, MM, 0.8)).join('') + T(292, 200, 'ORA ESATTA', MM, 10) +
  T(120, 200, 'su Raspberry Pi', TX, 10));

def('stazione-meteo', 'stazione meteo', C, ['territorio', 'automazione'], 'Stazione meteorologica: i sensori misurano temperatura, vento e pioggia, la stazione raccoglie i dati e li pubblica su una pagina web.',
  ['TEMPERATURA', 'VENTO', 'PIOGGIA'].map((n, i) => { const y = 68 + i * 40; return Bx(60, y, 100, 24, n, [A, C, B][i], { sz: 10 }) + Ln(110, y, 144, 108, [A, C, B][i], { sw: 1.3, flow: 1 }); }).join('') +
  Bx(180, 108, 66, 50, 'STAZIONE', M, { sz: 10 }) + Ln(213, 108, 252, 108, M, { flow: 1 }) + Bx(300, 108, 76, 50, 'WEB', MM, { b: 1 }) + T(300, 140, 'dati online', MM, 10) +
  T(180, 206, 'dal sensore alla pagina web', TX, 11));

def('foto-360', 'foto a 360°', B, ['territorio', 'musexlab'], 'Fotografia sferica a 360 gradi: una fotocamera al centro cattura tutto l’ambiente circostante, per tour virtuali di luoghi come grotte e musei.',
  Ci(120, 122, 66, B, { sw: 1.8, fill: '#040712' }) + `<ellipse cx="120" cy="122" rx="66" ry="22" fill="none" stroke="${B}" stroke-width="1.2" opacity="0.7"/>` + `<ellipse cx="120" cy="122" rx="24" ry="66" fill="none" stroke="${B}" stroke-width="1.2" opacity="0.7"/>` +
  Ci(120, 122, 6, Y, { fill: Y, sw: 0 }) + T(120, 108, '', Y) +
  Ln(186, 122, 226, 122, B, { dash: '3 3' }) + T(278, 100, 'TOUR VIRTUALE', B, 11) + Rc(228, 108, 100, 52, B, { fill: '#0d0f17' }) + Pa('M236 150 l20 -22 l14 14 l12 -10 l32 18', MM, { sw: 1.5 }) + Ci(310, 120, 4, Y, { fill: Y, sw: 0 }) +
  T(180, 206, 'luoghi da esplorare a distanza', TX, 11));

// ---------- generali ----------
def('metodo', 'dal problema al risultato', M, ['generale'], 'Il metodo del Solution Architect: analisi, progetto, realizzazione e assistenza, fino al risultato.',
  ['ANALISI', 'PROGETTO', 'REALIZZ.', 'ASSIST.'].map((n, i) => { const x = 50 + i * 87, c = [C, Y, M, V][i]; return Ci(x, 108, 26, c, { fill: '#0d0f17', sw: 2 }) + T(x, 112, String(i + 1), c, 18, 'middle', true) + T(x, 160, n, c, 10) + (i < 3 ? Ln(x + 30, 108, x + 57, 108, c, { flow: 1, arrow: 1 }) : ''); }).join('') +
  T(180, 62, 'non solo consigliare', TX, 12) + T(180, 204, 'fino al risultato', TX, 12));

def('tre-ambiti', 'informatica · energia · sicurezza', M, ['generale', 'energia', 'sicurezza', 'reti'], 'I tre ambiti di lavoro, informatica, energia e sicurezza, si sovrappongono e si integrano.',
  Ci(138, 96, 44, C, { sw: 2, fill: C, op: 0.1 }) + Ci(138, 96, 44, C, { sw: 2 }) + Ci(222, 96, 44, Y, { sw: 2, fill: Y, op: 0.1 }) + Ci(222, 96, 44, Y, { sw: 2 }) + Ci(180, 156, 44, M, { sw: 2, fill: M, op: 0.1 }) + Ci(180, 156, 44, M, { sw: 2 }) +
  T(122, 90, 'INFORMATICA', C, 9, 'middle', true) + T(238, 90, 'ENERGIA', Y, 11, 'middle', true) + T(180, 186, 'SICUREZZA', M, 11, 'middle', true));

// ---------- scrittura ----------
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.svg')) unlinkSync(OUT + f);
const catalogo = [];
for (const i of INFO) {
  writeFileSync(OUT + i.id + '.svg', svg(i.id, i.titolo, i.acc, i.corpo, i.alt));
  catalogo.push({ id: i.id, titolo: i.titolo, tag: i.tag, alt: i.alt });
}
writeFileSync(CAT, JSON.stringify(catalogo, null, 1) + '\n');
console.log(catalogo.length + ' infografiche in ' + OUT);
