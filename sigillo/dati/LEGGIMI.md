# File del mattino per Sigillo Meteo Space

Un'altra macchina, verso le 7:00 ora di Roma, fa commit su `main` di questi due file. Messaggio: `dati Sigillo Meteo Space AAAA-MM-GG`.

| File | Formato |
|---|---|
| `sigillo/dati/locandina.png` | PNG, largo 1080 px, altezza libera (oggi 1080×1734). La home la mostra intera. |
| `sigillo/dati/spazio.json` | JSON UTF-8, campi in italiano, schema sotto. |

Il push su `main` deve essere un push git normale (credenziale di un utente o di un'app che fa scattare le Actions). Il `GITHUB_TOKEN` di un workflow non rilancia da solo la pubblicazione. Il workflow `.github/workflows/pubblica.yml` parte a ogni push su `main` e pubblica il sito. Se uno dei due file manca, o se il JSON non si legge, il build non fallisce: quel blocco non compare. Non si inventano dati al posto del file.

`spazio.json` che è nel repository adesso è un esempio di campi, non un bollettino. Va sovrascritto per intero.

Campi: `generato`, `telescopi[]` (`titolo`, `orig`, `sintesi`, `data` GG/MM/AAAA, `iso`, `fonte`, `link`, `auto`, `en`, `tel[]`), `telescopi_ultimi[]` (`telescopio`, `titolo`, `data`, `link`), `nasa[]` e `asi[]` come `telescopi` senza `tel`, `spacex.prossimi[]` (`nome`, `razzo`, `quando` GG/MM/AAAA HH:MM ora di Roma, `iso`, `stato`, `tipo`, `orbita`, `base`, `n_anno`, `mission_en`), `spacex.ultimo` con gli stessi campi più `esito`, `spacex.nerd`, `eventi[]` (`quando`, `sort`, `evento`, `dettaglio`, `fonte`, `link`), `curiosita` (`telescopio`, `testo`), `fonti[]` (`nome`, `cosa`, `ora`, `url`), `errori[]`.
