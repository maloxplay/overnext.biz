# overnext.biz — sorgente del sito

Sito statico generato con [Eleventy 3](https://www.11ty.dev/) da file Markdown. Nessun framework, nessun cookie, nessun tracker; font Inter e JetBrains Mono ospitati nel sito (licenza OFL).

## Struttura
- `src/index.njk` — home (eroe, chi sono, servizi, software iSINAPSi, blog, progetti, passioni, contatti)
- `src/pagine/*.md` — le 10 pagine importate da Google Sites (testi, immagini e link originali). Si modificano qui.
- `src/software.njk`, `src/blog.njk`, `src/sezioni.njk` (Progetti, Passioni) — pagine indice
- `src/_data/sito.json` — menu, contatti, motto; `bio.json` — testo "chi sono"; `blog.json` e `downloads.json` — generati
- `src/img/` — immagini locali; `src/giochi/` — Breakout e 2025 Sparola (HTML originali)
- `strumenti/aggiorna-dati.mjs` — scarica gli ultimi articoli dal feed di overnextblog.blogspot.com e i contatori iSINAPSi
- `strumenti/importa_google_sites.py` — reimporta le pagine da Google Sites (solo se serve rifare l'import)

## Comandi
```
npm ci
npm run dati     # aggiorna blog.json e downloads.json
npm run serve    # anteprima locale su http://localhost:8080
npm run build    # genera il sito (in locale in ../bozza, in Actions in _site)
```

## Pubblicazione
GitHub Pages con dominio personalizzato, via `.github/workflows/pubblica.yml` (push su main + ogni mattina). Dettagli in PROPOSTA.md.
