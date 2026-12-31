# overnext.biz — sorgente del sito

Sito statico generato con [Eleventy 3](https://www.11ty.dev/) da file Markdown. Nessun framework, nessun cookie, nessun tracker; font Inter e JetBrains Mono ospitati nel sito (licenza OFL).

## Struttura
- `src/index.njk` — home (eroe, chi sono, servizi, software iSINAPSi, blog, progetti, passioni, contatti)
- `src/pagine/*.md` — le 10 pagine importate da Google Sites (testi, immagini e link originali). Si modificano qui.
- `src/software.njk`, `src/blog.njk`, `src/sezioni.njk` (Progetti, Passioni) — pagine indice
- `src/_data/sito.json` — menu, contatti, motto; `bio.json` — testo "chi sono"; `blog.json` e `downloads.json` — generati
- `src/img/` — immagini locali; `src/giochi/` — Breakout e 2025 Sparola (HTML originali)
- `strumenti/genera-infografiche.mjs` — genera le infografiche SVG iSINAPSi in `src/assets/infografiche/` e il catalogo `src/_data/infoCatalogo.json` (tag di argomento). Ogni pagina dichiara `argomenti` (front matter o `pagine.11tydata.js`); `senzaInfografiche: true` le esclude
- `strumenti/aggiorna-dati.mjs` — scarica gli ultimi articoli dal feed di overnextblog.blogspot.com e i contatori iSINAPSi
- `strumenti/importa_google_sites.py` — reimporta le pagine da Google Sites (solo se serve rifare l'import)

## Comandi
```
npm ci
npm run dati     # aggiorna blog.json e downloads.json
npm run serve    # anteprima locale su http://localhost:8080/overnext.biz/  (o / se usaDominioPersonalizzato è true)
npm run build    # genera il sito (in locale in ../bozza, in Actions in _site)
```

## Sigillo Meteo Space

Mini-sito in `/sigillo/`, dal fondo delle grotte del Monte Cucco fino allo spazio: meteo in diretta, webcam, tendenze, archivio giornaliero, cielo, ISS e grotte. I testi visibili sono in italiano. Il nome in testata, titoli e dati strutturati è «Sigillo Meteo Space».

I dati live restano in `data/sigillo/latest.json` e sul ramo `dati-live`. L'archivio storico è nei CSV `data/sigillo/giornalieri/` e `data/sigillo/alba-tramonto/`, descritti in `data/sigillo/LEGGIMI.md`.

- La raccolta dell'archivio gira sul server onX: `onx/sigillo-archivio/` (Docker, CSV, un push al giorno). GitHub Actions non archivia più la stazione.
- Resta `.github/workflows/pubblica.yml` per costruire e pubblicare il sito.
- Il parser della pagina completa riconosce i titoli `card-header` anche quando sono `h2`: senza quel titolo la temperatura attuale non veniva letta.

Le pagine del giorno sono `/sigillo/archivio/AAAA-MM-GG/`. Titolo, descrizione e numeri sono nel HTML, non solo nei grafici.

Ogni mattina, verso le 7:00 ora di Roma, un'altra macchina può sovrascrivere due file e fare push su `main` (commit `dati Sigillo Meteo Space AAAA-MM-GG`):

- `sigillo/dati/locandina.png` — PNG largo 1080 px, altezza libera. Va in cima alla home, intera.
- `sigillo/dati/spazio.json` — bollettino spazio. Lo schema è in `sigillo/dati/LEGGIMI.md`.

Quel push pubblica il sito, perché `.github/workflows/pubblica.yml` parte a ogni push su `main`. Il push deve arrivare da una credenziale che fa scattare le Actions. Se un file manca, il build continua e il blocco non si vede.

## Pubblicazione
GitHub Pages via `.github/workflows/pubblica.yml` (push su main + ogni mattina).

L'indirizzo pubblico attuale è https://maloxplay.github.io/overnext.biz/ (prefisso `/overnext.biz/`). Per tornare a `www.overnext.biz` come dominio personalizzato, imposta `usaDominioPersonalizzato` a `true` in `pubblicazione.mjs` (unica variabile), poi ripubblica. Dettagli in `PUBBLICAZIONE.md` e in PROPOSTA.md.
