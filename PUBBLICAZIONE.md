# overnext.biz — pubblicazione su GitHub Pages (github.io)

Indirizzo pubblico attuale:

https://maloxplay.github.io/overnext.biz/

Non è impostato un dominio personalizzato su GitHub Pages. Il file CNAME non viene copiato nel sito. Per vederlo da overnext.biz, su Seeweb va impostato un **inoltro/repost HTTP** (non un cambio dei record A/AAAA/MX):

| Origine | Destinazione |
|---|---|
| `https://www.overnext.biz` (e `http://`) | `https://maloxplay.github.io/overnext.biz/` |
| `https://overnext.biz` (e `http://`) | `https://maloxplay.github.io/overnext.biz/` |

Entrambi, apex e www, devono reindirizzare lì. Preferire un redirect 301 (o 302) verso quell'URL, non un “incapsula/frame”: il frame rompe percorsi e fogli di stile. **Non toccare** i record MX né il TXT SPF: la posta resta su Seeweb.

## Una sola variabile per tornare al dominio personalizzato

Nel file `sorgente/pubblicazione.mjs`:

```js
export const usaDominioPersonalizzato = false;
```

- `false` (ora): prefisso `/overnext.biz/`, URL canonici e Open Graph su `https://maloxplay.github.io/overnext.biz`, nessun CNAME.
- `true`: prefisso `/`, URL su `https://www.overnext.biz`, il build copia di nuovo `src/CNAME`. Dopo il push: su GitHub Pages reimposta il custom domain `www.overnext.biz`, e su Seeweb (quando vorrai puntare il DNS, non un semplice inoltro) segui `DNS-SEEWEB.md`.

Eleventy applica il prefisso con `pathPrefix` e `HtmlBasePlugin` (link, CSS, JS, immagini, font, feed/contatori, canonical e OG). I font nel CSS usano percorsi relativi (`../fonts/…`), così restano corretti in entrambi i modi.
