import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pubblicazione } from '../../pubblicazione.mjs';
import { schedaGiorno } from '../assets/js/sigillo/testi.js';

const radice = new URL('../../data/sigillo/', import.meta.url);

export default function () {
  if (!existsSync(radice)) return [];
  const giorni = [];
  for (const anno of readdirSync(radice)) {
    if (!/^\d{4}$/.test(anno)) continue;
    const dir = join(radice.pathname, anno);
    for (const file of readdirSync(dir)) {
      if (!/^\d{2}\.json$/.test(file)) continue;
      const mese = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      for (const [data, riepilogo] of Object.entries(mese.giorni || {})) {
        const letture = (mese.letture || []).filter((l) => {
          const g = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(l.t));
          return g === data;
        });
        const scheda = schedaGiorno(data, letture, riepilogo);
        scheda.schema = {
          '@context': 'https://schema.org',
          '@type': 'Dataset',
          name: `Sigillo Meteo Space, ${scheda.titolo}`,
          description: scheda.descrizione,
          temporalCoverage: data,
          spatialCoverage: {
            '@type': 'Place',
            name: 'Sigillo Meteo Space',
            alternateName: 'Osservatorio Meteorologico di Sigillo',
            geo: { '@type': 'GeoCoordinates', latitude: 43.3456, longitude: 12.7255, elevation: 490 },
          },
          creator: { '@type': 'Person', name: 'Manuele Cesarini' },
          isAccessibleForFree: true,
          distribution: {
            '@type': 'DataDownload',
            encodingFormat: 'text/csv',
            contentUrl: `${pubblicazione.url}/data/sigillo/${data.slice(0, 4)}/${data.slice(5, 7)}.csv`,
          },
          url: `${pubblicazione.url}/sigillo/archivio/${data}/`,
        };
        giorni.push(scheda);
      }
    }
  }
  giorni.sort((a, b) => a.data.localeCompare(b.data));
  return giorni;
}
