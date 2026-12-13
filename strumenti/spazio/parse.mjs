// Parser puri per il cruscotto Spazio. Nessuna rete: gli indirizzi e il fallback stanno nel raccoglitore.

const PRECISIONE = {
  sec: 'second', second: 'second',
  min: 'minute', minute: 'minute',
  hr: 'hour', hour: 'hour',
  day: 'day',
  week: 'week', wk: 'week',
  mon: 'month', month: 'month',
  qtr: 'quarter', quarter: 'quarter',
  yr: 'year', year: 'year',
};

const STATO = {
  Go: 'Via libera',
  TBD: 'Orario da definire',
  TBC: 'Da confermare',
  'In Flight': 'In volo',
  Hold: 'Sospeso',
  Success: 'Riuscito',
  Failure: 'Non riuscito',
};

const NOMI_ITALIA = /IRIDE|COSMO|CSG-|PLATiNO|LARES|LICIA|PRISMA/i;

export function decodifica(s) {
  return String(s ?? '').replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (tutto, ent) => {
    if (ent[0] === '#') {
      const n = ent[1] === 'x' || ent[1] === 'X' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      if (!Number.isFinite(n) || n < 0 || n > 0x10ffff) return tutto;
      return String.fromCodePoint(n);
    }
    const nomi = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
    return nomi[ent] ?? tutto;
  });
}

export function testoPulito(s, max = 320) {
  let t = decodifica(String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
  t = t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/\s*The post .+ appeared first on NASA\.?\s*$/i, '').trim();
  if (t.length <= max) return t;
  const taglio = t.slice(0, max - 1).replace(/\s+\S*$/, '');
  return (taglio || t.slice(0, max - 1)) + '…';
}

export function linkHttps(url, base) {
  const grezzo = String(url ?? '').trim();
  if (!grezzo || /^javascript:/i.test(grezzo)) return '';
  try {
    const assoluto = new URL(grezzo, base || undefined);
    if (assoluto.protocol !== 'https:') return '';
    return assoluto.href;
  } catch {
    return '';
  }
}

function campoXml(blocco, tag) {
  const m = blocco.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'));
  if (!m) return '';
  return m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim();
}

export function estraiRss(xml, base, limite = 8) {
  const testo = String(xml ?? '');
  if (!/<item\b/i.test(testo)) {
    if (/<rss\b|<feed\b/i.test(testo)) return [];
    throw new Error('risposta non è un feed RSS');
  }
  const voci = [];
  for (const m of testo.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const titolo = testoPulito(campoXml(m[1], 'title'), 240);
    const link = linkHttps(campoXml(m[1], 'link'), base);
    if (!titolo || !link) continue;
    const data = new Date(campoXml(m[1], 'pubDate'));
    const iso = Number.isNaN(data.getTime()) ? null : data.toISOString();
    voci.push({
      titolo,
      link,
      iso,
      quando: iso ? quandoRoma(iso, 'minute').testo : '',
      sintesi: testoPulito(campoXml(m[1], 'description')),
    });
  }
  voci.sort((a, b) => String(b.iso).localeCompare(String(a.iso)));
  return voci.slice(0, limite);
}

export function estraiComunicatiNasa(payload, limite = 8) {
  if (!Array.isArray(payload)) throw new Error('NASA: elenco assente');
  const voci = [];
  for (const a of payload) {
    const titolo = testoPulito(a?.title?.rendered, 240);
    const link = linkHttps(a?.link, 'https://www.nasa.gov/');
    if (!titolo || !link) continue;
    const grezza = a?.date_gmt || a?.date;
    const data = grezza ? new Date(a?.date_gmt ? grezza + (String(grezza).endsWith('Z') ? '' : 'Z') : grezza) : null;
    const iso = data && !Number.isNaN(data.getTime()) ? data.toISOString() : null;
    voci.push({
      titolo,
      link,
      iso,
      quando: iso ? quandoRoma(iso, 'minute').testo : '',
      sintesi: testoPulito(a?.excerpt?.rendered),
    });
  }
  voci.sort((a, b) => String(b.iso).localeCompare(String(a.iso)));
  return voci.slice(0, limite);
}

export function precisioneDi(p) {
  if (!p) return 'minute';
  const abbrev = String(typeof p === 'string' ? p : (p.abbrev || '')).trim().toLowerCase();
  const nome = String(typeof p === 'object' && p ? (p.name || '') : '').trim().toLowerCase();
  if (PRECISIONE[abbrev]) return PRECISIONE[abbrev];
  if (nome.includes('second')) return 'second';
  if (nome.includes('minute')) return 'minute';
  if (nome.includes('hour')) return 'hour';
  if (nome.includes('day')) return 'day';
  if (nome.includes('week')) return 'week';
  if (nome.includes('month')) return 'month';
  if (nome.includes('quarter')) return 'quarter';
  if (nome.includes('year')) return 'year';
  return 'minute';
}

function partiRoma(iso, opzioni) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return null;
  const f = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hourCycle: 'h23', ...opzioni }).formatToParts(data);
  const g = (t) => (f.find((x) => x.type === t) || {}).value || '';
  return { g, data };
}

export function quandoRoma(iso, precisione) {
  const p = PRECISIONE[precisione] ? PRECISIONE[precisione] : (typeof precisione === 'string' && ['second', 'minute', 'hour', 'day', 'week', 'month', 'quarter', 'year'].includes(precisione) ? precisione : precisioneDi(precisione));
  if (!iso) return { testo: '', nota: '', precisione: p };
  if (p === 'year' || p === 'quarter') {
    const parti = partiRoma(iso, { year: 'numeric' });
    if (!parti) return { testo: '', nota: '', precisione: p };
    return { testo: parti.g('year'), nota: 'La fonte indica solo l’anno.', precisione: p };
  }
  if (p === 'month') {
    const parti = partiRoma(iso, { month: 'long', year: 'numeric' });
    if (!parti) return { testo: '', nota: '', precisione: p };
    return { testo: parti.g('month') + ' ' + parti.g('year'), nota: 'La fonte indica il mese, non il giorno.', precisione: p };
  }
  if (p === 'week' || p === 'day') {
    const parti = partiRoma(iso, { day: 'numeric', month: 'long', year: 'numeric' });
    if (!parti) return { testo: '', nota: '', precisione: p };
    const testo = parti.g('day') + ' ' + parti.g('month') + ' ' + parti.g('year');
    return { testo, nota: p === 'week' ? 'Precisione: settimana.' : '', precisione: p };
  }
  const parti = partiRoma(iso, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  if (!parti) return { testo: '', nota: '', precisione: p };
  if (p === 'hour') {
    return { testo: `${parti.g('day')}/${parti.g('month')}/${parti.g('year')} ore ${parti.g('hour')}`, nota: 'La fonte indica l’ora, non il minuto.', precisione: p };
  }
  return { testo: `${parti.g('day')}/${parti.g('month')}/${parti.g('year')} ${parti.g('hour')}:${parti.g('minute')}`, nota: '', precisione: p };
}

export function finestraRoma(inizio, fine) {
  if (!inizio || !fine) return null;
  const a = new Date(inizio).getTime();
  const b = new Date(fine).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) < 15 * 60 * 1000) return null;
  return { da: quandoRoma(inizio, 'minute').testo, a: new Date(inizio).toISOString(), db: quandoRoma(fine, 'minute').testo, b: new Date(fine).toISOString() };
}

function statoIt(status) {
  if (!status) return '';
  if (STATO[status.abbrev]) return STATO[status.abbrev];
  if (STATO[status.name]) return STATO[status.name];
  return status.name || status.abbrev || '';
}

function scegliLink(raw, base) {
  const liste = [raw.infoURLs, raw.mission?.info_urls, raw.info_urls].filter(Array.isArray);
  const tutti = liste.flat();
  const ufficiale = tutti.find((x) => linkHttps(x?.url) && (x?.type?.id === 1 || /official/i.test(x?.type?.name || '')));
  if (ufficiale) return { link: linkHttps(ufficiale.url), linkFonte: ufficiale.source || 'pagina ufficiale', linkUfficiale: true };
  const altro = tutti.find((x) => linkHttps(x?.url));
  if (altro) return { link: linkHttps(altro.url), linkFonte: altro.source || 'scheda', linkUfficiale: false };
  const news = linkHttps(raw.news_url);
  if (news) return { link: news, linkFonte: 'pagina della notizia', linkUfficiale: false };
  const proprio = linkHttps(raw.url, base);
  if (proprio) return { link: proprio, linkFonte: 'Launch Library 2', linkUfficiale: false };
  return { link: '', linkFonte: '', linkUfficiale: false };
}

function agenzieDi(lista) {
  return (Array.isArray(lista) ? lista : []).map((a) => ({
    id: a?.id ?? null,
    nome: a?.name || '',
    abbrev: a?.abbrev || '',
  })).filter((a) => a.nome || a.abbrev);
}

export function gruppiLancio(l) {
  const gruppi = new Set();
  if (l.lspId === 121 || /spacex/i.test(l.lsp || '')) gruppi.add('spacex');
  for (const a of l.agenzie || []) {
    const ab = String(a.abbrev || '').toUpperCase();
    if (ab === 'NASA' || a.id === 44) gruppi.add('nasa');
    if (ab === 'ASI' || a.id === 36) gruppi.add('italia');
  }
  if (/artemis/i.test(l.nome || '') || /artemis/i.test(l.missione || '')) gruppi.add('nasa');
  if (/starship/i.test(l.nome || '') || /starship/i.test(l.razzo || '')) gruppi.add('starship');
  if (/starlink/i.test(l.nome || '') || /starlink/i.test(l.missione || '')) gruppi.add('starlink');
  if (/vega/i.test(l.razzo || '') || /vega/i.test(l.nome || '')) gruppi.add('vega');
  if (gruppi.has('italia') || gruppi.has('vega') || NOMI_ITALIA.test(l.nome || '') || NOMI_ITALIA.test(l.missione || '')) gruppi.add('italia');
  return [...gruppi];
}

export function analizzaLancio(raw, origine) {
  if (!raw || typeof raw !== 'object') return null;
  const missione = raw.mission?.name || String(raw.name || '').split('|').pop().trim();
  const nome = String(raw.name || missione || '').trim();
  const isoGrezzo = raw.net || raw.date;
  const data = isoGrezzo ? new Date(isoGrezzo) : null;
  if (!nome || !data || Number.isNaN(data.getTime())) return null;
  const iso = data.toISOString();
  const precisione = precisioneDi(raw.net_precision || raw.date_precision);
  const quando = quandoRoma(iso, precisione);
  const razzo = raw.rocket?.configuration?.full_name || raw.rocket?.configuration?.name || '';
  const pad = raw.pad?.name || '';
  const base = raw.pad?.location?.name || '';
  const orbita = raw.mission?.orbit?.name || (typeof raw.mission?.orbit === 'string' ? raw.mission.orbit : '') || '';
  const tipo = raw.mission?.type || raw.type?.name || (typeof raw.type === 'string' ? raw.type : '') || '';
  const link = scegliLink(raw);
  const bozza = {
    id: String(raw.id || raw.url || nome + iso),
    nome,
    missione,
    razzo,
    iso,
    quando: quando.testo,
    notaQuando: quando.nota,
    precisione,
    finestra: finestraRoma(raw.window_start, raw.window_end),
    stato: statoIt(raw.status),
    tipo,
    orbita,
    pad,
    base,
    lsp: raw.launch_service_provider?.name || '',
    lspId: raw.launch_service_provider?.id ?? null,
    agenzie: agenzieDi(raw.mission?.agencies),
    origine,
    origini: [origine],
    ...link,
  };
  bozza.gruppi = gruppiLancio(bozza);
  const utili = ['spacex', 'nasa', 'italia', 'starship'];
  if (!bozza.gruppi.some((g) => utili.includes(g))) return null;
  return bozza;
}

export function analizzaElencoLanci(payload, origine) {
  if (!payload || !Array.isArray(payload.results)) throw new Error('Launch Library 2: manca results');
  return payload.results.map((r) => analizzaLancio(r, origine)).filter(Boolean);
}

export function analizzaEvento(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const nome = String(raw.name || '').trim();
  const data = raw.date ? new Date(raw.date) : null;
  if (!nome || !data || Number.isNaN(data.getTime())) return null;
  const iso = data.toISOString();
  const precisione = precisioneDi(raw.date_precision);
  const quando = quandoRoma(iso, precisione);
  const agenzie = agenzieDi(raw.agencies);
  const interessano = agenzie.some((a) => ['NASA', 'ESA', 'ASI', 'SPACEX'].includes(String(a.abbrev || '').toUpperCase()) || a.id === 121 || a.id === 44 || a.id === 36 || a.id === 27);
  const nomeUtile = /artemis|starship|starlink|iss|iride|vega|asi|nasa/i.test(nome);
  if (!interessano && !nomeUtile) return null;
  const link = scegliLink(raw);
  return {
    id: String(raw.id || raw.url || nome + iso),
    nome,
    iso,
    quando: quando.testo,
    notaQuando: quando.nota,
    precisione,
    tipo: raw.type?.name || '',
    luogo: raw.location || '',
    sintesi: testoPulito(raw.description, 240),
    agenzie,
    ...link,
  };
}

export function analizzaElencoEventi(payload, limite = 8) {
  if (!payload || !Array.isArray(payload.results)) throw new Error('Launch Library 2: manca results');
  const ora = Date.now() - 36 * 3600 * 1000;
  return payload.results
    .map(analizzaEvento)
    .filter((e) => e && new Date(e.iso).getTime() >= ora)
    .sort((a, b) => a.iso.localeCompare(b.iso))
    .slice(0, limite);
}

export function dedupLanci(lista) {
  const mappa = new Map();
  for (const l of lista) {
    const gia = mappa.get(l.id);
    if (!gia) { mappa.set(l.id, { ...l, origini: [...(l.origini || [l.origine])] }); continue; }
    const meglio = l.linkUfficiale && !gia.linkUfficiale ? { ...l } : { ...gia };
    const altro = meglio === l || meglio.id === l.id && meglio.link === l.link && l.linkUfficiale ? gia : l;
    meglio.gruppi = [...new Set([...(meglio.gruppi || []), ...(gia.gruppi || []), ...(l.gruppi || [])])];
    meglio.origini = [...new Set([...(gia.origini || [gia.origine]), ...(l.origini || [l.origine])])];
    if (!meglio.agenzie?.length && altro.agenzie?.length) meglio.agenzie = altro.agenzie;
    mappa.set(l.id, meglio);
  }
  return [...mappa.values()].sort((a, b) => a.iso.localeCompare(b.iso));
}

function fonteSemplice(id, nome, url, esito, prima, adesso) {
  if (esito.ok) {
    return { id, nome, url, stato: 'ok', scaricato: adesso, errore: null, voci: esito.voci || [] };
  }
  if (prima && Array.isArray(prima.voci) && prima.voci.length) {
    return { id, nome, url, stato: 'fallback', scaricato: prima.scaricato || null, errore: esito.errore || 'fonte non disponibile', voci: prima.voci };
  }
  return { id, nome, url, stato: 'errore', scaricato: null, errore: esito.errore || 'fonte non disponibile', voci: [] };
}

export function unisciLanci(prima, parti, adesso) {
  const nuove = [];
  const errori = [];
  let qualcuna = false;
  for (const p of parti) {
    if (p.ok) { qualcuna = true; nuove.push(...(p.voci || [])); }
    else errori.push(p.errore || p.chiave);
  }
  if (!qualcuna) return fonteSemplice('lanci', 'Launch Library 2', 'https://ll.thespacedevs.com/', { ok: false, errore: errori.filter(Boolean).join('; ') }, prima, adesso);
  const uniti = dedupLanci(nuove);
  const ids = new Set(uniti.map((v) => v.id));
  const fallite = new Set(parti.filter((p) => !p.ok).map((p) => p.chiave));
  if (prima && fallite.size) {
    for (const v of prima.voci || []) {
      const origini = v.origini || [v.origine];
      if (origini.some((o) => fallite.has(o)) && !ids.has(v.id)) uniti.push(v);
    }
  }
  uniti.sort((a, b) => String(a.iso).localeCompare(String(b.iso)));
  return {
    id: 'lanci',
    nome: 'Launch Library 2',
    url: 'https://ll.thespacedevs.com/',
    stato: errori.length ? 'parziale' : 'ok',
    scaricato: adesso,
    errore: errori.filter(Boolean).join('; ') || null,
    voci: uniti,
  };
}

export function costruisciBollettino(precedente, adesso, risultati) {
  const prima = precedente?.fonti || {};
  const quando = quandoRoma(adesso, 'minute');
  return {
    schema: 1,
    aggiornato: adesso,
    aggiornatoTesto: quando.testo,
    fuso: 'Europe/Rome',
    fonti: {
      nasa: fonteSemplice('nasa', 'NASA', 'https://www.nasa.gov/news/', risultati.nasa, prima.nasa, adesso),
      asi: fonteSemplice('asi', 'ASI', 'https://www.asi.it/', risultati.asi, prima.asi, adesso),
      lanci: unisciLanci(prima.lanci, risultati.lanci || [], adesso),
      eventi: fonteSemplice('eventi', 'Launch Library 2', 'https://ll.thespacedevs.com/', risultati.eventi, prima.eventi, adesso),
    },
  };
}

export function stabile(b) {
  if (!b?.fonti) return '';
  const f = b.fonti;
  return JSON.stringify({
    nasa: f.nasa?.voci,
    asi: f.asi?.voci,
    lanci: f.lanci?.voci,
    eventi: f.eventi?.voci,
    stati: { nasa: f.nasa?.stato, asi: f.asi?.stato, lanci: f.lanci?.stato, eventi: f.eventi?.stato },
    errori: { nasa: f.nasa?.errore, asi: f.asi?.errore, lanci: f.lanci?.errore, eventi: f.eventi?.errore },
  });
}

export function vaScritto(prima, dopo, adessoMs) {
  if (!prima) return true;
  if (stabile(prima) !== stabile(dopo)) return true;
  const t = new Date(prima.aggiornato).getTime();
  if (!Number.isFinite(t)) return true;
  return adessoMs - t > 12 * 3600 * 1000;
}

export function controllaBollettino(b) {
  const errori = [];
  if (!b || b.schema !== 1) errori.push('schema');
  if (!b?.aggiornato || Number.isNaN(new Date(b.aggiornato).getTime())) errori.push('aggiornato');
  for (const id of ['nasa', 'asi', 'lanci', 'eventi']) {
    const f = b?.fonti?.[id];
    if (!f || !Array.isArray(f.voci)) { errori.push(id); continue; }
    for (const v of f.voci) {
      const link = v.link || '';
      if (!link.startsWith('https://')) errori.push(id + ' link');
      if (id === 'nasa' || id === 'asi') {
        if (!v.titolo) errori.push(id + ' titolo');
      } else if (!v.nome || !v.iso) errori.push(id + ' voce');
    }
  }
  return errori;
}
