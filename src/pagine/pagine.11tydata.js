// Sezione di ogni pagina importata da Google Sites (per menu e pagine indice)
const SEZ = {
  'sigillo-meteo-pg': 'progetti', 'museo-civico-di-scheggia-e-pascelupo': 'progetti', 'grotta-di-monte-cucco-a-360': 'progetti', 'speedtest': 'progetti',
  'applespace': 'passioni', '24124-40-apple-macintosh': 'passioni', 'iphonegraphy': 'passioni', 'astrophoton': 'passioni',
  'amici-help-desk': 'assistenza', 'chi-sono': 'chi'
};
export default { eleventyComputed: { sezione: d => SEZ[d.page.fileSlug] || 'altro' } };
