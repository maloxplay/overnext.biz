import assert from 'node:assert/strict';
import test from 'node:test';
import { attesaRiprova, creditoNasa, leggiFeed, leggiPagina } from './nasa-iotd.mjs';

const RSS = `<?xml version="1.0"?><rss><channel><item><title>Close Black Hole Pair Confirmed by Chandra</title><link>https://www.nasa.gov/image-detail/pair-of-supermassive-black-holes/</link><description>Astronomers found &amp; confirmed.</description><enclosure url="https://www.nasa.gov/wp-content/uploads/2026/12/doubleagn-illus-labeled.jpg" length="355193" type="image/jpeg" /><pubDate>Fri, 11 Dec 2026 15:18 GMT</pubDate></item></channel></rss>`;

test('feed RSS: titolo, link, descrizione, immagine e data', () => {
  const [v] = leggiFeed(RSS);
  assert.equal(v.titolo, 'Close Black Hole Pair Confirmed by Chandra');
  assert.equal(v.descrizione, 'Astronomers found & confirmed.');
  assert.equal(v.immagine, 'https://www.nasa.gov/wp-content/uploads/2026/12/doubleagn-illus-labeled.jpg');
  assert.equal(v.tipo, 'image/jpeg');
  assert.equal(v.data, 'Fri, 11 Dec 2026 15:18 GMT');
});

test('pagina della voce: credito', () => {
  const html = '<div><p>Image Credit:</p><p>NASA/CXC/SAO/M.Weiss</p></div><dl><dt>Image Credit</dt><dd>NASA/CXC/SAO/M.Weiss</dd></dl>';
  assert.equal(leggiPagina(html).credito, 'NASA/CXC/SAO/M.Weiss');
  assert.equal(leggiPagina('<p>niente</p>').credito, '');
});

test('solo crediti NASA: ESA, CSA e crediti mancanti restano fuori', () => {
  assert.equal(creditoNasa('NASA/CXC/SAO/M.Weiss'), true);
  assert.equal(creditoNasa('NASA'), true);
  assert.equal(creditoNasa('ESA/Webb, NASA & CSA, M. Reiter'), false);
  assert.equal(creditoNasa('CSA/Joshua Kutryk'), false);
  assert.equal(creditoNasa(''), false);
});

test('attesa prima di riprovare: esponenziale, oppure Retry-After se presente', () => {
  assert.equal(attesaRiprova('', 0), 2000);
  assert.equal(attesaRiprova('', 1), 4000);
  assert.equal(attesaRiprova('', 2), 8000);
  assert.equal(attesaRiprova('7', 0), 7000);
  assert.equal(attesaRiprova('600', 0), 60000);
  assert.equal(attesaRiprova('non valido', 1), 4000);
});
