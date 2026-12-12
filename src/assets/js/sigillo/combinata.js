// Tendenza morbida 24–72 h. Non è un modello: conta se le fonti dicono la stessa cosa.
// Le soglie di pressione sono quelle del Met Office (cambio in 3 ore), non una regola inventata.

export function bandaPressione3h(delta) {
  if (delta == null || !Number.isFinite(delta)) return null;
  const a = Math.abs(delta);
  const verso = delta > 0.05 ? 'in aumento' : delta < -0.05 ? 'in calo' : 'stabile';
  let banda = 'stabile';
  if (a >= 0.1 && a <= 1.5) banda = 'lentamente';
  else if (a >= 1.6 && a <= 3.5) banda = 'netto';
  else if (a >= 3.6 && a <= 6) banda = 'rapido';
  else if (a > 6) banda = 'molto_rapido';
  const parole = {
    stabile: 'quasi ferma',
    lentamente: verso === 'stabile' ? 'quasi ferma' : `${verso} lentamente`,
    netto: `${verso}, in modo netto`,
    rapido: `${verso} rapidamente`,
    molto_rapido: `${verso} molto rapidamente`,
  };
  return { delta, banda, verso, frase: parole[banda] };
}

function media(arr) {
  const v = arr.filter((n) => typeof n === 'number' && Number.isFinite(n));
  if (!v.length) return null;
  return v.reduce((s, n) => s + n, 0) / v.length;
}

function fetta(modello, da, a) {
  if (!modello?.time) return null;
  const i0 = modello.time.findIndex((t) => new Date(t).getTime() >= da);
  if (i0 < 0) return null;
  let i1 = modello.time.findIndex((t) => new Date(t).getTime() > a);
  if (i1 < 0) i1 = modello.time.length;
  const pick = (chiave) => modello[chiave]?.slice(i0, i1) ?? [];
  return {
    n: Math.max(0, i1 - i0),
    temperatura: media(pick('temperature_2m')),
    precipitazione: media(pick('precipitation_probability')),
    nubi: media(pick('cloud_cover')),
    nubiBasse: media(pick('cloud_cover_low')),
    vento: media(pick('wind_speed_10m')),
    raffica: media(pick('wind_gusts_10m')),
    pressioneInizio: pick('pressure_msl').find((n) => typeof n === 'number'),
    pressioneFine: [...pick('pressure_msl')].reverse().find((n) => typeof n === 'number'),
  };
}

function segno(n, soglia) {
  if (n == null || Math.abs(n) < soglia) return 0;
  return n > 0 ? 1 : -1;
}

export function classificaAm(testo) {
  if (!testo) return { classe: 'assente' };
  const t = testo.toLowerCase();
  const pioggia = /piogg|rovesc|precipit|temporali|piovasc/.test(t);
  const senza = /senza fenomeni|assenza di fenomeni/.test(t);
  const asciutto = /prevalentemente asciutt|tempo stabile e asciutto/.test(t);
  const sereno = /sereno o poco nuvoloso|poco nuvoloso|ampi[ae] schiarite|cielo sereno/.test(t);
  const nubi = /nuvolos|nubi|coperto|velato/.test(t.replace(/poco nuvoloso/g, ''));
  let classe = 'incerta';
  if (pioggia && !senza) classe = 'pioggia';
  else if ((asciutto || sereno) && !nubi && !pioggia) classe = 'asciutto';
  else if (senza || (nubi && !pioggia)) classe = 'nuvoloso_senza_pioggia';
  else if (nubi) classe = 'nuvoloso';
  return { classe, sereno, nubi };
}

export function valutaCombinata({ adesso = new Date(), ecmwf, icon, stazione, amTesto } = {}) {
  const t0 = adesso.getTime();
  const finestre = {
    h24: [t0, t0 + 24 * 3600000],
    h72: [t0 + 24 * 3600000, t0 + 72 * 3600000],
  };
  const modelli = {};
  for (const [nome, serie] of [['ecmwf', ecmwf], ['icon', icon]]) {
    if (!serie) continue;
    modelli[nome] = {
      h24: fetta(serie, ...finestre.h24),
      h72: fetta(serie, ...finestre.h72),
    };
  }
  const a = modelli.ecmwf?.h24;
  const b = modelli.icon?.h24;
  let punti = 0;
  let possibili = 0;
  const accordi = [];

  function confronta(etichetta, va, vb, tolleranza, unita) {
    if (va == null || vb == null) return;
    possibili += 1;
    const d = Math.abs(va - vb);
    const ok = d <= tolleranza;
    if (ok) punti += 1;
    accordi.push({
      etichetta,
      ok,
      dettaglio: `ECMWF ${fmt(va)} ${unita}, ICON ${fmt(vb)} ${unita}, scarto ${fmt(d)}`,
    });
  }

  if (a && b) {
    confronta('temperatura nelle prossime 24 ore', a.temperatura, b.temperatura, 2, '°C');
    confronta('probabilità di pioggia', a.precipitazione, b.precipitazione, 20, '%');
    confronta('vento medio', a.vento, b.vento, 15, 'km/h');
    const dpA = a.pressioneFine != null && a.pressioneInizio != null ? a.pressioneFine - a.pressioneInizio : null;
    const dpB = b.pressioneFine != null && b.pressioneInizio != null ? b.pressioneFine - b.pressioneInizio : null;
    if (dpA != null && dpB != null) {
      possibili += 1;
      const stesso = segno(dpA, 1) === segno(dpB, 1);
      if (stesso) punti += 1;
      accordi.push({
        etichetta: 'segno della pressione del modello, 24 ore',
        ok: stesso,
        dettaglio: `ECMWF ${fmt(dpA)} hPa, ICON ${fmt(dpB)} hPa`,
      });
    }
  }

  const dp3 = stazione?.pressione_tendenza_3h_hpa;
  const banda = bandaPressione3h(dp3);
  let pressioneModello = null;
  if (a?.pressioneFine != null && a?.pressioneInizio != null && b?.pressioneFine != null && b?.pressioneInizio != null) {
    pressioneModello = ((a.pressioneFine - a.pressioneInizio) + (b.pressioneFine - b.pressioneInizio)) / 2;
  } else if (a?.pressioneFine != null && a?.pressioneInizio != null) {
    pressioneModello = a.pressioneFine - a.pressioneInizio;
  }
  if (dp3 != null && pressioneModello != null && Math.abs(dp3) >= 0.5) {
    possibili += 1;
    const ok = segno(dp3, 0.5) === segno(pressioneModello, 0.8);
    if (ok) punti += 1;
    accordi.push({
      etichetta: 'stazione contro i modelli, sulla pressione',
      ok,
      dettaglio: `stazione ${fmt(dp3)} hPa in 3 ore, modelli circa ${fmt(pressioneModello)} hPa in 24 ore`,
    });
  }

  const am = classificaAm(amTesto);
  if (am.classe === 'pioggia' || am.classe === 'asciutto' || am.classe === 'nuvoloso') {
    const prob = media([a?.precipitazione, b?.precipitazione]);
    const nubi = media([a?.nubi, b?.nubi]);
    if (prob != null) {
      possibili += 1;
      let ok = false;
      if (am.classe === 'pioggia') ok = prob >= 40;
      else if (am.classe === 'asciutto') ok = prob < 35;
      else if (am.classe === 'nuvoloso_senza_pioggia') ok = prob < 45;
      else ok = nubi != null ? nubi >= 40 : prob >= 30;
      if (ok) punti += 1;
      accordi.push({
        etichetta: 'bollettino dell\'Aeronautica (Centro / Umbria) contro i modelli',
        ok,
        dettaglio: `il testo è classificato «${am.classe}», i modelli danno circa ${fmt(prob)}% di probabilità di pioggia`,
      });
    }
  }

  let livello = 'bassa';
  if (possibili === 0) livello = 'nessuna';
  else if (punti >= 4 && punti / possibili >= 0.75) livello = 'alta';
  else if (punti >= 2 && punti / possibili >= 0.5) livello = 'media';

  return {
    punti,
    possibili,
    livello,
    accordi,
    bandaPressione: banda,
    modelli,
    am,
    depressioneRugiada: depressione(stazione),
  };
}

function depressione(stazione) {
  if (!stazione) return null;
  const t = stazione.temperatura_c;
  const td = stazione.punto_rugiada_c;
  if (typeof t !== 'number' || typeof td !== 'number') return null;
  return Math.round((t - td) * 10) / 10;
}

function fmt(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  return (Math.round(n * 10) / 10).toLocaleString('it-IT');
}

export function fraseTendenza(valutazione) {
  if (!valutazione || valutazione.livello === 'nessuna') {
    return 'Non ho abbastanza numeri per dire se le fonti sono d\'accordo. Guarda i singoli grafici: sono la parte solida.';
  }
  const conf = {
    alta: 'Le fonti, stavolta, raccontano una storia simile.',
    media: 'Le fonti si somigliano solo in parte: tieni la tendenza, non il dettaglio dell\'ora.',
    bassa: 'Le fonti non sono d\'accordo. In questo caso la cosa onesta è dire «non si sa», non scegliere un vincitore.',
  }[valutazione.livello];
  return conf;
}
