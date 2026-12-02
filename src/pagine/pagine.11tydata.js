// Sezione di ogni pagina importata da Google Sites (per menu e pagine indice)
const SEZ = {
  'sigillo-meteo-pg': 'progetti', 'museo-civico-di-scheggia-e-pascelupo': 'progetti', 'grotta-di-monte-cucco-a-360': 'progetti', 'speedtest': 'progetti',
  'applespace': 'passioni', '24124-40-apple-macintosh': 'passioni', 'iphonegraphy': 'passioni', 'astrophoton': 'passioni',
  'amici-help-desk': 'assistenza', 'chi-sono': 'chi'
};
// Argomenti per le infografiche iSINAPSi (tag del catalogo src/_data/infoCatalogo.json)
const ARG = {
  '24124-40-apple-macintosh': ['apple', 'retro', 'hardware'],
  'amici-help-desk': ['helpdesk', 'sicurezza', 'reti', 'hardware'],
  'applespace': ['apple', 'retro', 'hardware'],
  'astrophoton': ['spazio', 'musexlab'],
  'chi-sono': ['generale', 'musexlab', 'reti', 'energia', 'ai', 'sicurezza', 'starlink', 'retro'],
  'grotta-di-monte-cucco-a-360': ['territorio', 'spazio'],
  'iphonegraphy': ['apple', 'hardware'],
  'museo-civico-di-scheggia-e-pascelupo': ['territorio'],
  'sigillo-meteo-pg': ['territorio', 'automazione'],
  'speedtest': ['reti', 'bonding', 'starlink']
};
export default { eleventyComputed: { sezione: d => SEZ[d.page.fileSlug] || 'altro', argomenti: d => ARG[d.page.fileSlug] || ['generale'] } };
