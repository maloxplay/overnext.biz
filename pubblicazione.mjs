// Unica variabile da cambiare per tornare al dominio personalizzato.
// false = sito su https://maloxplay.github.io/overnext.biz/  (stato attuale)
// true  = sito su https://www.overnext.biz  (dopo aver puntato i DNS a GitHub Pages)
export const usaDominioPersonalizzato = false;

const GITHUB_IO = {
  pathPrefix: '/overnext.biz/',
  url: 'https://maloxplay.github.io/overnext.biz',
  cname: null,
};

const DOMINIO = {
  pathPrefix: '/',
  url: 'https://www.overnext.biz',
  cname: 'www.overnext.biz',
};

export const pubblicazione = usaDominioPersonalizzato ? DOMINIO : GITHUB_IO;
