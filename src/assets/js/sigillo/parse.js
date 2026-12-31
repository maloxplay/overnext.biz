// Legge il testo visibile di https://sigillometeo.it/completi.php.
// Tiene solo i numeri davvero presenti. Se la pagina dice che i sensori esterni
// non sono stati ricevuti, restano soltanto le pressioni.

const BUSSOLA = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
const INGLESE = { SSW: 'SSO', SW: 'SO', WSW: 'OSO', W: 'O', WNW: 'ONO', NW: 'NO', NNW: 'NNO' };

export function numeroIt(s) {
  if (s == null) return null;
  const t = String(s).replace(/\u00a0/g, ' ').trim();
  if (!t || t === '—' || t === '–' || /^n\.?\s*d\.?$/i.test(t) || /offline/i.test(t)) return null;
  const m = t.match(/([+-])?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/);
  if (!m) return null;
  const segno = m[1] === '-' ? -1 : 1;
  const n = segno * Number(m[2].replace(/\./g, '') + (m[3] ? '.' + m[3] : ''));
  return Number.isFinite(n) ? n : null;
}

function testoCella(s) {
  return String(s)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&deg;|&#176;/gi, '°')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function senzaScript(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
}

function tabelle(html) {
  const pulito = senzaScript(html);
  const out = [];
  const re = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let m;
  while ((m = re.exec(pulito))) {
    const body = m[1];
    let cap = (body.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i) || [])[1] || '';
    if (!testoCella(cap)) {
      // La pagina vera non usa <caption>: il titolo sta in <div class="card-header"> prima della tabella.
      const prima = pulito.slice(Math.max(0, m.index - 900), m.index);
      // La pagina vera mette il titolo in .card-header: nel 2026-12 è un <h2>, prima era un <div>.
      const teste = [...prima.matchAll(/<(div|h[1-6])[^>]*class="[^"]*card-header[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi)];
      if (teste.length) cap = teste[teste.length - 1][2];
    }
    const righe = [];
    const rr = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let r;
    while ((r = rr.exec(body))) {
      const celle = [];
      const cr = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi;
      let c;
      while ((c = cr.exec(r[1]))) celle.push(testoCella(c[1]));
      if (celle.some(Boolean)) righe.push(celle);
    }
    out.push({ titolo: testoCella(cap), righe });
  }
  return { piano: testoCella(pulito), tabelle: out };
}

function sezioneDa(titolo) {
  const c = titolo.toLowerCase();
  if (c.includes('temperatura')) return 'temperatura';
  if (c.includes('vento')) return 'vento';
  if (c.includes('pioggia') || c.includes('precip')) return 'pioggia';
  if (c.includes('sole') || c.includes('evapo') || c.includes('radiazione')) return 'sole';
  if (c.includes('umid') || c.includes('pression')) return 'aria';
  return '';
}

function colonnaOggi(righe) {
  const head = righe[0] || [];
  const i = head.findIndex((c) => /^oggi$/i.test(c) || /\boggi\b/i.test(c));
  return i >= 0 ? i : 1;
}

function direzione(s) {
  // La cella dice «NO Prevalente: SSE»: conta solo la prima sigla, quella di adesso.
  const prima = String(s || '').trim().split(/\s+/)[0].toUpperCase();
  if (BUSSOLA.includes(prima)) return prima;
  return INGLESE[prima] || null;
}

function tendenza(s) {
  const t = String(s || '').toLowerCase();
  if (t.includes('aument')) return 'in_aumento';
  if (t.includes('dimin') || t.includes('calo')) return 'in_calo';
  if (t.includes('stab')) return 'stabile';
  return null;
}

function metti(out, chiave, valore) {
  if (valore == null || valore === '') return;
  if (typeof valore === 'number' && !Number.isFinite(valore)) return;
  out[chiave] = valore;
}

export function analizzaPagina(html) {
  const src = String(html || '');
  const { piano, tabelle: tabs } = tabelle(src);
  const sfida = /just a moment|cf-challenge|enable javascript and cookies|challenges\.cloudflare/i.test(src);
  if (sfida && !/pressione/i.test(piano)) {
    return { ok: false, errore: 'cloudflare' };
  }
  if (/<title>[^<]*attention required/i.test(src) || /cloudflare/i.test(src) && /sorry, you have been blocked/i.test(piano)) {
    return { ok: false, errore: 'cloudflare' };
  }

  const out = {};
  const quando = piano.match(/(\d{1,2}):(\d{2})\s+del\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (quando) {
    out._orologio = {
      ora: +quando[1],
      minuto: +quando[2],
      giorno: +quando[3],
      mese: +quando[4],
      anno: +quando[5],
    };
  }

  for (const tab of tabs) {
    let sezione = sezioneDa(tab.titolo);
    const col = colonnaOggi(tab.righe);
    for (const riga of tab.righe) {
      const et = (riga[0] || '').toLowerCase();
      if (!et || /^oggi$/.test(et)) continue;
      if (!sezione) sezione = sezioneDa(et);
      const cella = riga[col] ?? riga[1] ?? '';
      const n = numeroIt(cella);
      if (sezione === 'temperatura' || /temperatura/.test(tab.titolo.toLowerCase())) {
        if (et.startsWith('attuale')) metti(out, 'temperatura_c', n);
        else if (et.startsWith('massima')) metti(out, 'consolle_temperatura_max_c', n);
        else if (et.startsWith('minima')) metti(out, 'consolle_temperatura_min_c', n);
        else if (et.includes('rugiada')) metti(out, 'punto_rugiada_c', n);
        else if (et.includes('calore')) metti(out, 'indice_calore_c', n);
        else if (et.includes('wind') || et.includes('chill')) metti(out, 'wind_chill_c', n);
      }
      if (et.includes('umidità attuale') || et.includes('umidita attuale')) metti(out, 'umidita_pct', n);
      if (et.includes('pressione alla stazione')) metti(out, 'pressione_stazione_hpa', n);
      if (et.includes('livello del mare')) metti(out, 'pressione_slm_hpa', n);
      if (et.startsWith('velocità attuale') || et.startsWith('velocita attuale')) metti(out, 'vento_kmh', n);
      if (et.startsWith('direzione')) {
        const d = direzione(cella);
        if (d) out.vento_direzione = d;
      }
      if (et.includes('10 minuti') || et.includes('10 min')) metti(out, 'vento_media_10min_kmh', n);
      if (et.includes('raffica')) metti(out, 'raffica_max_giorno_kmh', n);
      if (sezione === 'pioggia' && et.startsWith('intensità attuale') || (et.startsWith('intensità attuale') && /mm\/h/i.test(cella))) {
        metti(out, 'pioggia_intensita_mmh', n);
      }
      if ((sezione === 'pioggia' || /pioggia/.test(tab.titolo.toLowerCase())) && et.startsWith('totale')) {
        metti(out, 'pioggia_giorno_mm', n);
      }
      if (et.includes('radiazione attuale')) metti(out, 'radiazione_wm2', n);
      if (et.includes('evapotraspirazione')) metti(out, 'evapotraspirazione_giorno_mm', n);
    }
  }

  const trend = piano.match(/pressione nelle ultime 3 ore[^0-9+-]{0,40}([+-]?\s*\d+(?:[.,]\d+)?)\s*hPa(?:\s*,\s*([^.<]{3,40}))?/i);
  if (trend) {
    metti(out, 'pressione_tendenza_3h_hpa', numeroIt(trend[1]));
    const nome = tendenza(trend[2] || '');
    if (nome) out.pressione_tendenza = nome;
  }

  // Se le tabelle mancano, prova le etichette in fila nel testo.
  const fallback = [
    [/temperatura attuale\s+([+-]?\s*\d[\d.,]*)/i, 'temperatura_c'],
    [/punto di rugiada\s+([+-]?\s*\d[\d.,]*)/i, 'punto_rugiada_c'],
    [/umidit[àa] attuale\s+(\d[\d.,]*)/i, 'umidita_pct'],
    [/pressione alla stazione\s+(\d[\d.,]*)/i, 'pressione_stazione_hpa'],
    [/pressione al livello del mare\s+(\d[\d.,]*)/i, 'pressione_slm_hpa'],
    [/velocit[àa] attuale\s+(\d[\d.,]*)/i, 'vento_kmh'],
    [/radiazione attuale\s+(\d[\d.,]*)/i, 'radiazione_wm2'],
  ];
  for (const [re, chiave] of fallback) {
    if (out[chiave] == null) {
      const m = piano.match(re);
      if (m) metti(out, chiave, numeroIt(m[1]));
    }
  }

  const esterniMuti = /sensori esterni non ricevuti/i.test(piano);
  if (esterniMuti) {
    for (const k of Object.keys(out)) {
      if (k.startsWith('pressione') || k === '_orologio') continue;
      delete out[k];
    }
    out.sensori_esterni = false;
  }

  const orologio = out._orologio;
  delete out._orologio;
  const haPressione = out.pressione_stazione_hpa != null || out.pressione_slm_hpa != null;
  const haAltro = Object.keys(out).some((k) => k !== 'sensori_esterni');
  if (!haPressione && !haAltro) {
    return { ok: false, errore: sfida ? 'cloudflare' : 'pagina_non_riconosciuta' };
  }
  return { ok: true, lettura: out, orologio, sensori_esterni: esterniMuti ? false : true };
}

export function isoRoma(orologio) {
  if (!orologio) return null;
  const { anno, mese, giorno, ora, minuto } = orologio;
  const pad = (n) => String(n).padStart(2, '0');
  for (const off of [1, 2]) {
    const t = new Date(Date.UTC(anno, mese - 1, giorno, ora, minuto) - off * 3600000);
    const f = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(t);
    const g = Object.fromEntries(f.filter((p) => p.type !== 'literal').map((p) => [p.type, p.value]));
    if (+g.year === anno && +g.month === mese && +g.day === giorno && +g.hour === ora && +g.minute === minuto) {
      return `${anno}-${pad(mese)}-${pad(giorno)}T${pad(ora)}:${pad(minuto)}:00+${pad(off)}:00`;
    }
  }
  return null;
}
