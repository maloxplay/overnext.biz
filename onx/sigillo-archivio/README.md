# Archivio giornaliero Sigillo su onX

Servizio per la ZimaBoard **onX**. Legge i report giornalieri pubblicati da [sigillometeo.it](https://sigillometeo.it/report.php) e, all’alba e al tramonto veri della zona di atterraggio (43,3456° N, 12,7255° E, 490 m, Europe/Rome), una lettura della pagina [dati completi](https://sigillometeo.it/completi.php). Scrive solo CSV. Non genera PDF. Non inventa né interpola valori: un giorno o un sensore assente resta fuori, o con cella vuota.

GitHub Actions non raccoglie più questi dati. Il workflow «Archivio Osservatorio di Sigillo» è stato tolto. Resta solo la pubblicazione del sito.

## Cosa fa

- Ogni giorno alle **00:30** (Europe/Rome) scarica il report mensile e salva la riga di **ieri**. Se manca, riprova alle 01:30, 06:30 e 12:30.
- All’**alba** e al **tramonto** calcolati in codice (formule NOAA, con depressione dell’orizzonte a 490 m) legge la stazione. Se la pagina non risponde, riprova per circa 8 minuti.
- Una volta al giorno, dopo il report, copia i CSV nel clone del sito e fa commit + push **solo** di `data/sigillo/archivio.json`, `data/sigillo/giornalieri/` e `data/sigillo/alba-tramonto/`. Poi il workflow `pubblica.yml` rifà le pagine.
- Il comando `backfill` scarica tutti i mesi dal maggio 2024 a ieri. Si può rilanciare: un giorno già uguale non cambia il file.

I CSV stanno sul disco dati:

- `/media/SSD1TB/apps/sigillo-archivio/data/giornalieri/AAAA/MM.csv`
- `/media/SSD1TB/apps/sigillo-archivio/data/alba-tramonto/AAAA/MM.csv`
- `/media/SSD1TB/apps/sigillo-archivio/data/archivio.json`

Ogni riga porta la fonte `sigillometeo.it`.

## Variabili (file `.env`, mai nel repository)

| Variabile | A cosa serve |
| --- | --- |
| `SIGILLO_PUBLISH` | `1` pubblica su GitHub, `0` tiene i CSV solo sul disco |
| `SIGILLO_GIT_REMOTE` | URL del repository |
| `SIGILLO_GIT_BRANCH` | di solito `main` |
| `SIGILLO_GIT_TOKEN` | token GitHub con permesso Contents in scrittura, oppure vuoto se usi la deploy key |
| `SIGILLO_GIT_SSH_KEY` | percorso della chiave nel container, es. `/ssh/id_ed25519` |
| `SIGILLO_GIT_NAME` / `SIGILLO_GIT_EMAIL` | autore del commit |
| `SIGILLO_DATA` / `SIGILLO_REPO` | già impostati nel compose |

## Installazione su onX

```bash
sudo mkdir -p /media/SSD1TB/apps/sigillo-archivio/{data,repo,ssh}
sudo chown -R "$USER:$USER" /media/SSD1TB/apps/sigillo-archivio

# copia questa cartella del repository in /media/SSD1TB/apps/sigillo-archivio/app
# (oppure clona il repo e lavora da onx/sigillo-archivio)

cd /media/SSD1TB/apps/sigillo-archivio/app
cp env.example .env
nano .env   # inserisci il token oppure prepara la deploy key

# deploy key (se non usi il token):
ssh-keygen -t ed25519 -f /media/SSD1TB/apps/sigillo-archivio/ssh/id_ed25519 -N "" -C "sigillo-archivio-onx"
# aggiungi la chiave pubblica come Deploy key con scrittura su maloxplay/overnext.biz
# e in .env: SIGILLO_GIT_REMOTE=git@github.com:maloxplay/overnext.biz.git
#            SIGILLO_GIT_TOKEN=
#            SIGILLO_GIT_SSH_KEY=/ssh/id_ed25519

docker compose build
docker compose run --rm sigillo-archivio python -m sigillo_archivio backfill --dati /data
docker compose run --rm sigillo-archivio python -m sigillo_archivio pubblica --dati /data --repo /repo
docker compose up -d
docker compose logs -f
```

Il backfill sul sito, in questa modifica, è già stato eseguito in fase di sviluppo e i CSV sono nel repository. Su onX il backfill serve se il disco dati è vuoto, oppure per riallineare un mese.

## Comandi utili

```bash
docker compose run --rm sigillo-archivio python -m sigillo_archivio ieri --dati /data
docker compose run --rm sigillo-archivio python -m sigillo_archivio backfill --dati /data --dal 2024-05-01
docker compose run --rm sigillo-archivio python -m sigillo_archivio alba --dati /data
docker compose run --rm sigillo-archivio python -m sigillo_archivio tramonto --dati /data
docker compose run --rm sigillo-archivio python -m sigillo_archivio pubblica --dati /data --repo /repo
```

`alba` e `tramonto` fuori orario salvano comunque la lettura attuale: usali solo per una prova, non per ricostruire il passato.

## Prove in locale

```bash
cd onx/sigillo-archivio
python3 -m unittest tests.test_parse
```
