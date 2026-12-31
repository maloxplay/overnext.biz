# Archivio dell'Osservatorio di Sigillo

L'archivio pubblicato è fatto di **report giornalieri** della stazione (`giornalieri/AAAA/MM.csv`) e di **letture di alba e tramonto** (`alba-tramonto/AAAA/MM.csv`). L'indice è `archivio.json`. Fonte di ogni riga: sigillometeo.it.

La raccolta gira sul server **onX**, non su GitHub Actions. Istruzioni: `onx/sigillo-archivio/README.md`.

La lettura in corso (`latest.json` sul ramo `dati-live`) resta quella del raccoglitore live. Non è l'archivio storico.

Un giorno senza numeri sul report della stazione non entra nel CSV. Un sensore assente resta cella vuota. Non si interpola.

I report disponibili partono dal 30 maggio 2024. I giorni 17 dicembre 2025 e 20 dicembre 2026 sono pubblicati senza valori: non sono in archivio.
