// Mappa 3D della zona del Monte Cucco (MapLibre GL JS, OSM / OpenTopoMap, DEM Terrarium).
// Coordinate verificate, nessuna inventata: vedi la nota sotto la mappa.
const PUNTI = [
  { id: 'cucco', nome: 'Monte Cucco', colore: '#B0FF00', lat: 43.3683267, lon: 12.7457532, quota: '1566 m',
    testo: 'La vetta del massiccio, al confine fra Umbria e Marche, nel Parco Regionale del Monte Cucco.',
    osm: 'https://www.openstreetmap.org/node/26863845' },
  { id: 'atterraggio', nome: 'Zona Atterraggio', colore: '#38bdf8', lat: 43.34497, lon: 12.72514, quota: 'circa 476 m',
    testo: 'Atterraggio Sud di Villa Scirca, il campo di deltaplani e parapendii che scendono dal Monte Cucco.',
    osm: 'https://www.openstreetmap.org/?mlat=43.34497&mlon=12.72514#map=17/43.34497/12.72514', sx: true },
  { id: 'stazione', nome: 'Stazione Meteo di Sigillo', colore: '#f59e0b', lat: 43.3456, lon: 12.7255, quota: '490 m',
    testo: 'La Davis Vantage Pro 2 installata il 4 giugno 2024 nella zona di atterraggio: i numeri di questa pagina.',
    osm: 'https://www.openstreetmap.org/?mlat=43.3456&mlon=12.7255#map=17/43.3456/12.7255' },
  { id: 'grotta', nome: 'Ingresso Est · Grotta di Monte Cucco', colore: '#a78bfa', lat: 43.3716575, lon: 12.7483592, quota: '1390 m',
    testo: 'L\u2019ampio ingresso in parete del percorso turistico, chiuso da un cancello. Il catasto FUGS lo chiama anche Ingresso Est.',
    osm: 'https://www.openstreetmap.org/node/1255126378' },
];
const VISTE = {
  tutto: { center: [12.7345, 43.3505], zoom: 12.9, pitch: 62, bearing: 25 },
  cucco: { center: [12.7457532, 43.3683267], zoom: 14.6, pitch: 64, bearing: 20 },
  atterraggio: { center: [12.72514, 43.34497], zoom: 15.4, pitch: 58, bearing: 30 },
  stazione: { center: [12.7255, 43.3456], zoom: 15.6, pitch: 58, bearing: 30 },
  grotta: { center: [12.7483592, 43.3716575], zoom: 15, pitch: 66, bearing: 210 },
};
const box = document.getElementById('mappa3d');
const fallback = () => { box.hidden = true; document.getElementById('mappa3d-fallback').hidden = false; document.querySelector('.mappa3d-azioni').hidden = true; };
function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function carica(src) { return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function avvia() {
  if (!box) return;
  if (!webgl()) return fallback();
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'; document.head.appendChild(css);
  try { await carica('https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'); } catch { return fallback(); }
  const ml = window.maplibregl;
  const map = new ml.Map({
    container: box, ...VISTE.tutto, maxPitch: 80, attributionControl: { compact: true },
    style: { version: 8,
      sources: {
        osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '\u00a9 <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' },
        topo: { type: 'raster', tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 17, attribution: 'Stile \u00a9 <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)' },
        'terrain-dem': { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 15, attribution: 'Rilievo: Terrarium, Mapzen / AWS Open Data' },
      },
      layers: [
        { id: 'osm', type: 'raster', source: 'osm' },
        { id: 'topo', type: 'raster', source: 'topo', layout: { visibility: 'none' } },
        { id: 'ombre', type: 'hillshade', source: 'terrain-dem', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#07080d', 'hillshade-highlight-color': '#ffffff' } },
      ],
      terrain: { source: 'terrain-dem', exaggeration: 1.35 },
      sky: {},
    },
  });
  map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-right');
  map.addControl(new ml.FullscreenControl(), 'top-right');
  map.on('error', (e) => { if (e?.error?.message?.includes('WebGL')) fallback(); });
  for (const p of PUNTI) {
    const el = document.createElement('div');
    el.className = 'm3d-pin' + (p.sx ? ' sx' : ''); el.style.color = p.colore;
    el.innerHTML = '<i></i><span>' + esc(p.nome) + '</span>';
    el.setAttribute('role', 'button'); el.setAttribute('aria-label', p.nome);
    const pop = new ml.Popup({ offset: 14, maxWidth: '280px' }).setHTML(
      '<h3>' + esc(p.nome) + '</h3><p>' + esc(p.testo) + '</p><p class="mono">Quota ' + esc(p.quota) + '<br>' + p.lat.toFixed(5) + '\u00b0 N, ' + p.lon.toFixed(5) + '\u00b0 E</p><p><a href="' + p.osm + '" target="_blank" rel="noopener">Apri su OpenStreetMap</a></p>');
    new ml.Marker({ element: el, anchor: p.sx ? 'right' : 'left' }).setLngLat([p.lon, p.lat]).setPopup(pop).addTo(map);
  }
  const bottoni = document.querySelectorAll('.m3d-btn[data-vista]');
  bottoni.forEach((b) => b.addEventListener('click', () => {
    bottoni.forEach((x) => x.classList.toggle('attivo', x === b));
    map.flyTo({ ...VISTE[b.dataset.vista], duration: 2200, essential: true });
  }));
  const base = document.getElementById('m3d-base');
  let topo = false;
  base.addEventListener('click', () => {
    topo = !topo;
    map.setLayoutProperty('topo', 'visibility', topo ? 'visible' : 'none');
    map.setLayoutProperty('osm', 'visibility', topo ? 'none' : 'visible');
    base.textContent = topo ? 'OpenStreetMap' : 'Topografica 3D';
  });
}
if ('IntersectionObserver' in window && box) {
  const io = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) { io.disconnect(); avvia(); } }, { rootMargin: '300px' });
  io.observe(box);
} else avvia();
