# Archivio dell'Osservatorio di Sigillo

File piatti, senza database. Un programma sul ZimaBoard, o qualunque altro raccoglitore, può scrivere gli stessi file: lo schema è in `schema.json`.

## Cosa viene raccolto

1. **Stazione.** Una sola richiesta a `https://sigillometeo.it/completi.php`, con User-Agent `overnext-sigillo-archivio/1.0 (+https://www.overnext.biz; manuele@overnext.biz)`. Si tengono solo i numeri presenti. Se la pagina dice «Sensori esterni non ricevuti», si salva solo la pressione. Se Cloudflare risponde con la pagina di controllo, non si scrive nulla.
2. **Aeronautica Militare.** Al massimo ogni 3 ore, tre messaggi pubblici (FXIY68, FXIY69, FXIY70) già usati dalla pagina [previsioni testuali](https://www.meteoam.it/it/previsioni-testuali). È un bollettino nazionale. Si estrae il brano del Centro e le frasi che citano l'Umbria. Non esiste una previsione di punto per Sigillo: se il download fallisce, `am.json` resta `disponibile: false` e il sito mostra il link.
3. **ISS.** Al massimo ogni 2 ore, le due righe TLE da CelesTrak (la loro policy chiede di non chiedere più spesso dell'aggiornamento). Il cielo si calcola nel browser.

Il comando è `node strumenti/sigillo-archivio.mjs`. `--fixture file.html` legge un HTML salvato. `--senza-rete` non chiama AM né CelesTrak. `--forza-rete` ignora le attese di 3 ore e di 2 ore.

## Quando parte il commit

Il file live `latest.json` sul ramo `dati-live` (un solo commit che si sovrascrive) è scritto ogni 10 minuti dal raccoglitore sul server Zima di overnext (pacchetto `zima-sigillo-live`): i runner di GitHub Actions ricevono HTTP 403 da Cloudflare, quindi `.github/workflows/sigillo-archivio.yml` non basta da solo. La pagina lo legge da lì: ogni gruppo di valori porta la sua ora e dopo 60 minuti è marcato come non aggiornato. L'archivio su main si scrive solo a cavallo dell'ora e della mezz'ora. Il commit su main c'è solo se un numero della stazione è cambiato, se il testo AM è cambiato, o se il TLE è cambiato. Un campione identico al precedente non aggiunge una riga: la media dei riepiloghi non pesa le ore ferme, e la pagina dell'archivio lo dice.

Dopo un commit, il workflow chiede al workflow `pubblica.yml` di rifare il sito. Il token di GitHub non rilancia da solo i workflow su `push`, quindi la richiesta è esplicita. La raccolta non fa il deploy e non modifica quel workflow.

## Prima lettura

Il campione delle 23:37 del 12 dicembre 2026 è stato letto sulla pagina pubblica durante la costruzione del sito (Cloudflare bloccava il client del datacenter) e passato allo stesso parser delle prove. I numeri sono quelli della pagina, non una stima.

## Riepiloghi

- Temperatura, umidità, pressione, vento, radiazione: minimo, massimo, media dei campioni.
- Pioggia ed evapotraspirazione: massimo del totale di giornata visto nei campioni. Sommarli conterebbe più volte la stessa pioggia.
- Tendenza della pressione nel giorno: ultimo campione meno il primo.

I CSV hanno le stesse colonne, nell'ordine di `schema.json`.

## Esportazione CSV e PDF (pagina /sigillo/)

I pulsanti «Scarica» lavorano nel browser (nessun server). Il file contiene la lettura in corso (`latest.json`, con l'ora di ogni gruppo e lo stato aggiornato/non aggiornato) più tutte le letture dei file mensili elencati in `indice.json` (al massimo gli ultimi 24 mesi). Oggi l'archivio ha pochi campioni, quindi il file è corto: la pagina lo dice. Per aggiungere una fonte più ricca (per esempio una serie scritta dal Zima) basta una funzione in `SORGENTI_ARCHIVIO` di `src/assets/js/sigillo/esporta.js` che restituisca letture piatte `{ t, temperatura_c, … }` con gli stessi campi di `archivio-dati.js`: CSV e PDF le includono senza altre modifiche.

Il credito è «A cura di Manuele Cesarini · overnext · www.overnext.biz» (Manuele Cesarini, overnext). Nel PDF sta su una riga propria, subito sotto la riga della fonte (Osservatorio Meteorologico di Sigillo, sigillometeo.it), che non cambia; nel piè di pagina, se c’è spazio tra la fonte e il numero di pagina, c’è anche «ab ignorantia ad victoriam | overnext». I metadati del PDF portano lo stesso nome: Author `Manuele Cesarini · overnext · www.overnext.biz; dati di sigillometeo.it`, Creator `Manuele Cesarini · overnext · www.overnext.biz`. Il disclaimer e la citazione della fonte restano quelli di prima.

Nel CSV (standard e Excel italiano) il credito non è una riga del file. Una prova col modulo `csv` di Python: la riga `A cura di Manuele Cesarini · overnext · www.overnext.biz` in coda, anche senza virgole e anche se inizia con `#`, diventa un record di una colonna e il testo finisce nel campo della data. Excel fa lo stesso (ogni riga è un record; l’unica riga che non importa è `sep=` in prima posizione, e quella ruberebbe l’intestazione agli altri programmi). Intestazione e colonne restano quindi identiche. Il nome del file scaricato è `sigillo-meteo-AAAAMMGG-OOMM-a-cura-di-manuele-cesarini-overnext.csv` (il PDF usa lo stesso schema, con `.pdf`).
