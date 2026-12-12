import { LUOGO } from './luogo.js';

export { LUOGO };

export function prefisso() {
  let p = document.documentElement.dataset.prefisso || '/';
  if (!p.endsWith('/')) p += '/';
  return p;
}

export function urlDati(file) {
  return `${prefisso()}data/sigillo/${file}`;
}

export async function leggiJson(file) {
  const res = await fetch(urlDati(file));
  if (!res.ok) throw new Error(file);
  return res.json();
}

export function fmt(n, dec = 1) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  return Number(n).toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

export function oraIt(data) {
  return new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(data);
}

export function dataOraIt(data) {
  return new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(data);
}

export function giornoChiave(data = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(data);
}

export function seme(testo) {
  let h = 2166136261;
  for (const ch of String(testo)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function scelta(lista, testo) {
  if (!lista?.length) return null;
  return lista[seme(testo) % lista.length];
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content;
}

export function testoSicuro(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export async function avviaCuriosita(selettore = '#curiosita') {
  const nodo = document.querySelector(selettore);
  if (!nodo) return;
  try {
    const dati = await leggiJson('curiosita.json');
    const c = scelta(dati.curiosita, giornoChiave());
    if (!c) return;
    nodo.innerHTML = `<p class="occhiello mono">Curiosità nerd del giorno</p><h2>${testoSicuro(c.titolo)}</h2><p>${testoSicuro(c.testo)}</p><p class="fonte"><a href="${testoSicuro(c.fonte)}">${testoSicuro(c.fonte_nome || 'fonte')}</a></p>`;
  } catch {
    nodo.innerHTML = '<p>La curiosità del giorno non si è caricata. Il file è <span class="mono">data/sigillo/curiosita.json</span>.</p>';
  }
}

export function commentoPer(dati, tags, chiave) {
  const pool = (dati?.commenti || []).filter((c) => (c.tag || []).some((t) => tags.includes(t)));
  const base = pool.length ? pool : (dati?.commenti || []);
  return scelta(base, chiave);
}

export function rugiadaMagnus(t, ur) {
  const a = 17.625;
  const b = 243.04;
  const g = Math.log(ur / 100) + (a * t) / (b + t);
  return (b * g) / (a - g);
}
