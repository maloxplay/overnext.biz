// Bollettini testuali pubblici del Centro Nazionale di Meteorologia e Climatologia
// Aeronautica. Non esiste una previsione di punto per Sigillo: si conservano i
// messaggi nazionali e il brano «Centro e Sardegna», dove a volte compare l'Umbria.

const MESSAGGI = [
  { codice: 'FXIY68', titolo: 'Prime 18/24 ore' },
  { codice: 'FXIY69', titolo: 'Domani' },
  { codice: 'FXIY70', titolo: 'Dopodomani e giorni seguenti' },
];

const API = 'https://cm.meteoam.it/content/published/api/v1.1/items';
const TOKEN = 'ea57a8ebc01d4cd48abda9ddb7d963d6';

export function pulisciBollettino(body) {
  return String(body || '')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function estraiCentro(testo) {
  const t = pulisciBollettino(testo).replace(/\n/g, ' ').replace(/ +/g, ' ');
  const inizio = t.search(/CENTRO E SARDEGNA\s*:/i);
  if (inizio < 0) {
    const umbria = t.match(/[^.]{0,80}UMBRIA[^.]{0,160}\./i);
    return umbria ? [umbria[0].trim()] : [];
  }
  const dopo = t.slice(inizio);
  const fine = dopo.search(/\b(SUD E SICILIA|TEMPERATURE|VENTI|MARI|LUNED[IÌ]|MARTED[IÌ]|MERCOLED[IÌ]|GIOVED[IÌ]|VENERD[IÌ]|SABATO|DOMENICA)\b/i);
  const blocco = (fine > 20 ? dopo.slice(0, fine) : dopo.slice(0, 700)).trim();
  return [blocco];
}

export function estraiUmbria(testo) {
  const t = pulisciBollettino(testo).replace(/\n/g, ' ').replace(/ +/g, ' ');
  const frasi = [];
  const re = /(?:^|[.;])\s*([^.;]{0,220}UMBRIA[^.;]{0,180})/gi;
  let m;
  while ((m = re.exec(t))) {
    const frase = m[1].replace(/^[-–]\s*/, '').trim();
    if (frase && !frasi.includes(frase)) frasi.push(frase);
  }
  return frasi;
}

export async function scaricaBollettini(fetchImpl = fetch, userAgent) {
  const messaggi = [];
  for (const m of MESSAGGI) {
    const url = new URL(API);
    url.searchParams.set('channelToken', TOKEN);
    url.searchParams.set('fields', 'all');
    url.searchParams.set('limit', '1');
    url.searchParams.set('orderBy', 'fields.date:desc');
    url.searchParams.set('q', `type eq "Integration-Message" and name sw "MESSAGGI/MSG1/${m.codice}"`);
    const res = await fetchImpl(url, {
      headers: { accept: 'application/json', 'user-agent': userAgent },
    });
    if (!res.ok) throw new Error(`AM ${m.codice} HTTP ${res.status}`);
    const json = await res.json();
    const item = json.items?.[0];
    const body = item?.fields?.body;
    if (!body) throw new Error(`AM ${m.codice} senza testo`);
    const testo = pulisciBollettino(body);
    messaggi.push({
      codice: m.codice,
      titolo: m.titolo,
      emesso: item.fields?.date?.value || item.updatedDate || null,
      testo,
      centro: estraiCentro(testo),
      umbria: estraiUmbria(testo),
    });
  }
  return {
    schema: 1,
    disponibile: true,
    fonte: 'https://www.meteoam.it/it/previsioni-testuali',
    pagina_umbria: 'https://www.meteoam.it/it/umbria',
    nota: 'Bollettino nazionale del C.N.M.C.A. Non è una previsione per il solo comune di Sigillo: il brano utile è quello del Centro, e a volte cita l\'Umbria.',
    aggiornato: new Date().toISOString(),
    messaggi,
  };
}
