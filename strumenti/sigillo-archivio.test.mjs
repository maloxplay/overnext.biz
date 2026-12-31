import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LUOGO } from '../src/assets/js/sigillo/luogo.js';
import { altezzaAzimut, altezzaSole, eventiSole, nomeFase, posizioneLuna, soleDelGiorno } from '../src/assets/js/sigillo/astro.js';
import { aggiungiLettura, nuovoMese, ricalcola, stessiValori, tendenzaOre } from '../src/assets/js/sigillo/archivio-dati.js';
import { bandaPressione3h, classificaAm, valutaCombinata } from '../src/assets/js/sigillo/combinata.js';
import { analizzaPagina, isoRoma, numeroIt } from '../src/assets/js/sigillo/parse.js';
import { estraiCentro } from './sigillo/am.mjs';

const fx = (n) => readFileSync(new URL(`./fixture/${n}`, import.meta.url), 'utf8');

test('numeri italiani', () => {
  assert.equal(numeroIt('-1,1 °C'), -1.1);
  assert.equal(numeroIt('1.024,9 hPa'), 1024.9);
  assert.equal(numeroIt('+1,4'), 1.4);
  assert.equal(numeroIt('—'), null);
});

test('pagina completa del 12 dicembre 2026', () => {
  const r = analizzaPagina(fx('completi.html'));
  assert.equal(r.ok, true);
  assert.equal(r.sensori_esterni, true);
  assert.equal(isoRoma(r.orologio), '2026-12-12T23:37:00+01:00');
  assert.equal(r.lettura.temperatura_c, -1.1);
  assert.equal(r.lettura.punto_rugiada_c, -5);
  assert.equal(r.lettura.umidita_pct, 75);
  assert.equal(r.lettura.pressione_stazione_hpa, 964.1);
  assert.equal(r.lettura.pressione_slm_hpa, 1024.9);
  assert.equal(r.lettura.pressione_tendenza_3h_hpa, 1.4);
  assert.equal(r.lettura.pressione_tendenza, 'in_aumento');
  assert.equal(r.lettura.vento_kmh, 0);
  assert.equal(r.lettura.vento_direzione, 'E');
  assert.equal(r.lettura.raffica_max_giorno_kmh, 33.8);
  assert.equal(r.lettura.pioggia_giorno_mm, 0);
  assert.equal(r.lettura.radiazione_wm2, 0);
  assert.equal(r.lettura.evapotraspirazione_giorno_mm, 1.1);
  assert.equal(r.lettura.consolle_temperatura_max_c, 9.8);
  assert.equal(r.lettura.consolle_temperatura_min_c, -1.1);
});

test('sensori esterni assenti: resta solo la pressione', () => {
  const r = analizzaPagina(fx('solo-pressione.html'));
  assert.equal(r.ok, true);
  assert.equal(r.sensori_esterni, false);
  assert.equal(r.lettura.pressione_stazione_hpa, 960);
  assert.equal(r.lettura.temperatura_c, undefined);
  assert.equal(r.lettura.umidita_pct, undefined);
});

test('pagina Cloudflare non è una lettura', () => {
  const r = analizzaPagina(fx('cloudflare.html'));
  assert.equal(r.ok, false);
  assert.equal(r.errore, 'cloudflare');
});

test('archivio: non duplica, la pioggia non si somma, la pressione fa la differenza', () => {
  let arch = nuovoMese(2026, 12);
  const a = { t: '2026-12-12T10:00:00+01:00', temperatura_c: 5, pressione_stazione_hpa: 960, pioggia_giorno_mm: 1.2 };
  const b = { t: '2026-12-12T12:00:00+01:00', temperatura_c: 6, pressione_stazione_hpa: 958, pioggia_giorno_mm: 2.5 };
  let r = aggiungiLettura(arch, a);
  assert.equal(r.aggiunto, true);
  r = aggiungiLettura(r.archivio, { ...a, t: '2026-12-12T10:30:00+01:00' });
  assert.equal(r.aggiunto, false);
  assert.equal(r.archivio.letture.length, 1);
  r = aggiungiLettura(r.archivio, b);
  assert.equal(r.archivio.letture.length, 2);
  assert.equal(r.archivio.giorni['2026-12-12'].pioggia_mm, 2.5);
  assert.equal(r.archivio.giorni['2026-12-12'].pressione_tendenza_hpa, -2);
  assert.equal(r.archivio.giorni['2026-12-12'].temperatura_c.min, 5);
  assert.equal(r.archivio.giorni['2026-12-12'].temperatura_c.max, 6);
  assert.equal(stessiValori(a, { ...a, t: 'altro' }), true);
  const mese = ricalcola(r.archivio);
  assert.equal(mese.mese_riepilogo.pioggia_mm, 2.5);
});

test('alba NOAA del 12 dicembre 2026 a Sigillo', () => {
  const s = eventiSole(2026, 12, 12, LUOGO);
  assert.equal(s.tipo, 'ok');
  const alba = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(s.alba);
  const tram = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(s.tramonto);
  const [ah, am] = alba.split(':').map(Number);
  const [th, tm] = tram.split(':').map(Number);
  const amin = ah * 60 + am;
  const tmin = th * 60 + tm;
  assert.ok(Math.abs(amin - (7 * 60 + 32)) <= 6, `alba ${alba}`);
  assert.ok(Math.abs(tmin - (16 * 60 + 33)) <= 6, `tramonto ${tram}`);
  assert.ok(s.durataOre > 8.8 && s.durataOre < 9.4, `durata ${s.durataOre}`);
  assert.ok(s.buioAstronomicoSera > s.tramonto);
});

test('luna nuova del 6 gennaio 2000 e Polaris', () => {
  const luna = posizioneLuna(new Date(Date.UTC(2000, 0, 6, 18, 14)));
  assert.ok(luna.illuminazione < 0.05, `illuminazione ${luna.illuminazione}`);
  assert.equal(nomeFase(luna.illuminazione, luna.crescente), 'nuova');
  const pol = altezzaAzimut(2.53, 89.26, new Date(Date.UTC(2026, 11, 12, 22, 0)), LUOGO);
  assert.ok(Math.abs(pol.altezza - LUOGO.lat) < 1.2, `polaris ${pol.altezza}`);
});

test('Orione è alto a mezzanotte solare di dicembre', () => {
  const quando = new Date(Date.UTC(2026, 11, 12, 23, 2));
  const m42 = altezzaAzimut(5.59, -5.45, quando, LUOGO);
  assert.ok(m42.altezza > 35, `M42 ${m42.altezza}`);
  const sole = altezzaSole(quando, LUOGO);
  assert.ok(sole < -40, `sole ${sole}`);
  const giorno = soleDelGiorno(quando, LUOGO);
  assert.equal(giorno.tipo, 'ok');
});

test('bande Met Office e accordo delle fonti', () => {
  assert.equal(bandaPressione3h(-4).banda, 'rapido');
  assert.equal(bandaPressione3h(-2).banda, 'netto');
  assert.equal(bandaPressione3h(0).banda, 'stabile');
  assert.equal(classificaAm('NUVOLOSITA SU UMBRIA SENZA FENOMENI DI RILIEVO. TEMPO STABILE E ASCIUTTO.').classe, 'nuvoloso_senza_pioggia');
  const ore = [];
  for (let i = 0; i < 6; i++) ore.push(`2026-12-13T${String(i).padStart(2, '0')}:00`);
  const serie = (temp, pioggia, vento, p0) => ({
    time: ore,
    temperature_2m: ore.map(() => temp),
    precipitation_probability: ore.map(() => pioggia),
    cloud_cover: ore.map(() => 80),
    wind_speed_10m: ore.map(() => vento),
    wind_gusts_10m: ore.map(() => vento + 10),
    pressure_msl: ore.map((_, i) => p0 + i),
  });
  const v = valutaCombinata({
    adesso: new Date('2026-12-13T00:00:00Z'),
    ecmwf: serie(5, 10, 8, 1020),
    icon: serie(6, 20, 12, 1020),
    stazione: { pressione_tendenza_3h_hpa: 1.4, temperatura_c: -1.1, punto_rugiada_c: -5 },
    amTesto: 'CENTRO E SARDEGNA: CIELO SERENO O POCO NUVOLOSO.',
  });
  assert.equal(v.livello === 'alta' || v.livello === 'media', true);
  assert.equal(v.depressioneRugiada, 3.9);
  const dis = valutaCombinata({
    adesso: new Date('2026-12-13T00:00:00Z'),
    ecmwf: serie(5, 10, 5, 1020),
    icon: serie(12, 90, 40, 1000),
    amTesto: null,
  });
  assert.equal(dis.livello, 'bassa');
});

test('estratto AM: solo il Centro, non si inventa Sigillo', () => {
  const frasi = estraiCentro('NORD: NEBBIA.\nCENTRO E SARDEGNA:\n- NUVOLOSITA SU UMBRIA SENZA FENOMENI.\nSUD E SICILIA: SERENO.');
  assert.equal(frasi.length, 1);
  assert.match(frasi[0], /UMBRIA/);
  assert.equal(/SICILIA/.test(frasi[0]), false);
});

test('tendenza di pressione sull\'archivio', () => {
  const letture = [
    { t: '2026-12-12T08:00:00+01:00', pressione_stazione_hpa: 960 },
    { t: '2026-12-12T20:00:00+01:00', pressione_stazione_hpa: 964 },
  ];
  const t = tendenzaOre(letture, 12, new Date('2026-12-12T20:30:00+01:00'));
  assert.ok(t);
  assert.equal(t.delta_hpa, 4);
});

test('pagina vera di sigillometeo.it (13 dicembre 2026, 11:16): titoli nelle card-header, sigle italiane', () => {
  const r = analizzaPagina(fx('completi-reale-2026-12-13.html'));
  assert.equal(r.ok, true);
  assert.equal(r.sensori_esterni, true);
  assert.equal(isoRoma(r.orologio), '2026-12-13T11:16:00+01:00');
  assert.equal(r.lettura.temperatura_c, 6);
  assert.equal(r.lettura.punto_rugiada_c, -1.7);
  assert.equal(r.lettura.umidita_pct, 58);
  assert.equal(r.lettura.pressione_stazione_hpa, 965.3);
  assert.equal(r.lettura.pressione_slm_hpa, 1024.6);
  assert.equal(r.lettura.pressione_tendenza_3h_hpa, 0.1);
  assert.equal(r.lettura.vento_kmh, 4.8);
  // la cella dice «NNO Prevalente: SSE»: conta la direzione di adesso, non la prevalente
  assert.equal(r.lettura.vento_direzione, 'NNO');
  assert.equal(r.lettura.raffica_max_giorno_kmh, 9.7);
  assert.equal(r.lettura.pioggia_giorno_mm, 0);
  assert.equal(r.lettura.radiazione_wm2, 355);
  assert.equal(r.lettura.consolle_temperatura_min_c, -3.1);
  assert.equal(r.lettura.consolle_temperatura_max_c, 6);
});

test('pagina vera del 31 dicembre 2026: card-header in h2, temperatura attuale presente', () => {
  const r = analizzaPagina(fx('completi-reale-2026-12-31.html'));
  assert.equal(r.ok, true);
  assert.equal(isoRoma(r.orologio), '2026-12-31T14:21:00+01:00');
  assert.equal(r.lettura.temperatura_c, 12.2);
  assert.equal(r.lettura.punto_rugiada_c, 8.3);
  assert.equal(r.lettura.umidita_pct, 77);
  assert.equal(r.lettura.consolle_temperatura_min_c, 10.2);
  assert.equal(r.lettura.consolle_temperatura_max_c, 12.2);
  assert.equal(r.lettura.pioggia_giorno_mm, 0);
  assert.equal(r.lettura.wind_chill_c, 9.4);
});
