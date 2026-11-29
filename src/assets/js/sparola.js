// Sparola — gioco di parole sui termini di informatica, reti e telecomunicazioni.
// Nessuna libreria esterna, nessun cookie, nessun tracker. Le statistiche restano in localStorage.
(() => {
  const radice = document.getElementById('sparola');
  if (!radice) return;

  const VOCABOLARIO = [
    { p: 'ALIAS', d: 'Nome alternativo assegnato a un host, a un comando o a un indirizzo.' },
    { p: 'ARRAY', d: 'Struttura dati che organizza elementi in una sequenza accessibile per indice.' },
    { p: 'ASCII', d: 'American Standard Code for Information Interchange: codifica a 7 bit dei caratteri.' },
    { p: 'AUDIO', d: 'Segnale o dati destinati alla riproduzione del suono.' },
    { p: 'AVVIO', d: 'Processo con cui un sistema o un dispositivo parte e si inizializza (boot).' },
    { p: 'BATCH', d: 'Elaborazione a lotti, eseguita senza interazione continua dell’utente.' },
    { p: 'CACHE', d: 'Memoria veloce che conserva dati usati di recente per accelerare gli accessi successivi.' },
    { p: 'CAMPO', d: 'Parte di un record, di un database o di un’intestazione di protocollo.' },
    { p: 'CICLO', d: 'Ripetizione di un insieme di istruzioni; anche il periodo del segnale di clock.' },
    { p: 'CIFRA', d: 'Simbolo numerico (0–9); in crittografia indica anche il risultato di una cifratura.' },
    { p: 'CLOCK', d: 'Segnale periodico che sincronizza i circuiti digitali.' },
    { p: 'CLONE', d: 'Copia identica di un sistema, di un disco o di un dispositivo.' },
    { p: 'CLOUD', d: 'Modello di erogazione di risorse informatiche via rete, su infrastruttura remota.' },
    { p: 'CODEC', d: 'Apparato o programma che codifica e decodifica audio o video.' },
    { p: 'CRASH', d: 'Blocco o arresto improvviso di un sistema o di un programma.' },
    { p: 'DEBUG', d: 'Attività di ricerca e correzione degli errori in un programma.' },
    { p: 'DELAY', d: 'Ritardo di propagazione o di elaborazione di un segnale.' },
    { p: 'DELTA', d: 'Differenza tra due valori; anche aggiornamento incrementale (delta encoding).' },
    { p: 'DIGIT', d: 'Cifra: un singolo simbolo in una rappresentazione numerica.' },
    { p: 'DIODO', d: 'Componente elettronico che lascia passare la corrente in un solo verso.' },
    { p: 'DISCO', d: 'Memoria di massa a piatti magnetici o, per estensione, unità di archiviazione.' },
    { p: 'EMAIL', d: 'Posta elettronica: messaggio o servizio di messaggistica via rete.' },
    { p: 'ERROR', d: 'Errore: scostamento dal comportamento atteso di un programma o di un sistema.' },
    { p: 'EVENT', d: 'Evento: accadimento che un programma o un sistema può segnalare e gestire.' },
    { p: 'FETCH', d: 'Operazione di lettura di un’istruzione o di un dato dalla memoria.' },
    { p: 'FIBRA', d: 'Fibra ottica: mezzo in vetro o plastica che guida segnali luminosi.' },
    { p: 'FLASH', d: 'Memoria a stato solido non volatile; anche aggiornamento di un firmware.' },
    { p: 'FONTE', d: 'Sorgente di un segnale, di un’alimentazione o di un dato.' },
    { p: 'FRAME', d: 'Trama: in rete, unità di dati del livello di collegamento; anche fotogramma video.' },
    { p: 'GUIDA', d: 'Procedura guidata o documentazione; in telecomunicazioni, anche la guida d’onda che confina un’onda elettromagnetica.' },
    { p: 'HERTZ', d: 'Unità di misura della frequenza (Hz), usata per clock e segnali.' },
    { p: 'HOSTS', d: 'File o elenco che associa nomi di host a indirizzi IP.' },
    { p: 'HTTPS', d: 'HyperText Transfer Protocol Secure: HTTP su un canale cifrato con TLS.' },
    { p: 'ICONA', d: 'Piccola immagine che rappresenta un programma, un file o una funzione.' },
    { p: 'INBOX', d: 'Casella dei messaggi in arrivo.' },
    { p: 'INDEX', d: 'Indice: struttura che permette di trovare rapidamente i dati; anche pagina indice.' },
    { p: 'INPUT', d: 'Dati o segnali in ingresso a un programma o a un dispositivo.' },
    { p: 'IPSEC', d: 'Suite di protocolli (IPsec) per autenticare e cifrare il traffico IP.' },
    { p: 'JUMBO', d: 'Frame Ethernet di dimensione superiore allo standard (jumbo frame).' },
    { p: 'LASER', d: 'Sorgente di luce coerente, usata anche nelle fibre ottiche e nei lettori ottici.' },
    { p: 'LAYER', d: 'Strato di un’architettura a livelli, come la pila OSI o il modello TCP/IP.' },
    { p: 'LEASE', d: 'Durata dell’assegnazione di un indirizzo, tipicamente via DHCP.' },
    { p: 'LINEA', d: 'Collegamento di trasmissione: linea telefonica, linea dedicata o linea dati.' },
    { p: 'LINUX', d: 'Sistema operativo di tipo Unix, libero e open source, molto usato su server e apparati di rete.' },
    { p: 'LISTA', d: 'Elenco ordinato di elementi; struttura dati lineare.' },
    { p: 'LOGIN', d: 'Procedura di autenticazione con cui un utente accede a un sistema.' },
    { p: 'MACRO', d: 'Sequenza di comandi raggruppata e richiamabile come un’unica istruzione.' },
    { p: 'MEDIA', d: 'Supporto di memorizzazione o canale di trasmissione (per esempio rame, fibra, radio).' },
    { p: 'MICRO', d: 'Prefisso per 10⁻⁶; anche riferimento a microcomputer o microcontrollore.' },
    { p: 'MODEM', d: 'Modulatore-demodulatore: converte i segnali digitali nella forma adatta al canale e viceversa.' },
    { p: 'MOUSE', d: 'Dispositivo di puntamento da spostare su un piano.' },
    { p: 'NORMA', d: 'Standard tecnico, ad esempio una norma ISO o una norma di cablaggio.' },
    { p: 'OCTET', d: 'Ottetto: gruppo di 8 bit, spesso coincidente con un byte.' },
    { p: 'PATCH', d: 'Correzione o aggiornamento puntuale di un software.' },
    { p: 'PIXEL', d: 'Picture element: il più piccolo elemento di un’immagine digitale.' },
    { p: 'PONTE', d: 'Bridge: dispositivo che collega due segmenti di rete allo stesso livello di collegamento.' },
    { p: 'PORTA', d: 'In rete, numero che identifica un servizio su un host (porta TCP o UDP); anche interfaccia fisica.' },
    { p: 'POSIX', d: 'Famiglia di standard per sistemi operativi compatibili con Unix.' },
    { p: 'PRESA', d: 'Connettore femmina o punto di connessione, elettrico o di rete.' },
    { p: 'PROBE', d: 'Sonda: strumento o pacchetto di prova per misurare o verificare una rete.' },
    { p: 'PROXY', d: 'Server intermedio che inoltra le richieste dei client verso altri server, spesso per cache o filtro.' },
    { p: 'PULSE', d: 'Impulso: breve variazione di un segnale, usata ad esempio come clock o come comando.' },
    { p: 'QUERY', d: 'Interrogazione a una banca dati o a un servizio di ricerca.' },
    { p: 'QUEUE', d: 'Coda: struttura dati FIFO (primo inserito, primo uscito).' },
    { p: 'QUOTA', d: 'Limite assegnato di una risorsa, ad esempio spazio disco o banda.' },
    { p: 'RADIO', d: 'Trasmissione di segnali mediante onde elettromagnetiche.' },
    { p: 'RANGE', d: 'Intervallo di valori o di indirizzi, ad esempio un intervallo di IP.' },
    { p: 'REALM', d: 'Ambito di autenticazione, usato ad esempio in RADIUS o Kerberos.' },
    { p: 'RELAY', d: 'Relè elettromeccanico, o nodo che ritrasmette un segnale; anche mail relay.' },
    { p: 'RESET', d: 'Ripristino di un dispositivo o di un processo allo stato iniziale.' },
    { p: 'RETRY', d: 'Nuovo tentativo di una trasmissione o di un’operazione fallita.' },
    { p: 'ROTTA', d: 'Percorso scelto per instradare i pacchetti (route).' },
    { p: 'SALVA', d: 'Operazione o comando di salvataggio dei dati.' },
    { p: 'SCOPE', d: 'Ambito di visibilità di una variabile; anche strumento di misura dei segnali (oscilloscopio).' },
    { p: 'SERIE', d: 'Collegamento in serie di componenti; anche comunicazione seriale, un bit alla volta.' },
    { p: 'SHELL', d: 'Interfaccia a riga di comando per interagire con un sistema operativo.' },
    { p: 'SHIFT', d: 'Scorrimento di bit; anche il tasto Maiusc di una tastiera.' },
    { p: 'SOCKS', d: 'Protocollo SOCKS per un proxy a livello di sessione o di trasporto.' },
    { p: 'SONDA', d: 'Strumento o segnale di prova per misurare o verificare una rete o un circuito.' },
    { p: 'SPINA', d: 'Connettore maschio di un cavo elettrico o di rete.' },
    { p: 'SPLIT', d: 'Suddivisione di un segnale, di un cavo o di un insieme di dati.' },
    { p: 'SPOOL', d: 'Accodamento di lavori in attesa di elaborazione, tipicamente la coda di stampa.' },
    { p: 'STACK', d: 'Struttura dati LIFO (ultimo inserito, primo uscito); anche la pila di protocolli di rete.' },
    { p: 'STATO', d: 'Condizione di un processo, di un collegamento o di una macchina a stati.' },
    { p: 'STDIN', d: 'Flusso di ingresso standard di un processo.' },
    { p: 'SUONO', d: 'Segnale acustico, anche in forma digitalizzata.' },
    { p: 'TASTO', d: 'Tasto di una tastiera o di un dispositivo di comando.' },
    { p: 'TELCO', d: 'Operatore di telecomunicazioni.' },
    { p: 'TERRA', d: 'Collegamento di massa o messa a terra in un impianto elettrico.' },
    { p: 'TESTO', d: 'Dati testuali; file o flusso composto da caratteri.' },
    { p: 'TIMER', d: 'Temporizzatore: circuito o funzione che misura o genera intervalli di tempo.' },
    { p: 'TOKEN', d: 'Elemento di autenticazione o unità di un protocollo (ad esempio un token di accesso).' },
    { p: 'TORRE', d: 'Struttura che sostiene antenne o ripetitori; anche il case a torre di un computer.' },
    { p: 'TRACE', d: 'Tracciamento di un percorso (traceroute) o dell’esecuzione di un programma.' },
    { p: 'TRAMA', d: 'In reti, l’unità di dati del livello di collegamento (frame).' },
    { p: 'TRUNK', d: 'Collegamento di aggregazione tra switch o centrali (trunk VLAN o trunk telefonico).' },
    { p: 'UNITA', d: 'Unità: dispositivo, unità di misura o unità di elaborazione (si scrive anche «unità»).' },
    { p: 'VIDEO', d: 'Segnale o file visivo; anche un’interfaccia video.' },
    { p: 'VIRUS', d: 'Software malevolo che si replica infettando altri programmi o file.' },
    { p: 'WIMAX', d: 'Standard di accesso radio a banda larga (WiMAX).' },
    { p: 'XHTML', d: 'HTML riformulato come applicazione XML.' }
  ];

  const LUNGHEZZA = 5;
  const TENTATIVI = 6;
  const SIMBOLO = { esatto: '●', presente: '△', assente: '✕' };
  const ETICHETTA = {
    esatto: 'lettera nel posto giusto',
    presente: 'lettera presente ma in un’altra posizione',
    assente: 'lettera assente'
  };
  const RIGHE_TASTIERA = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const CHIAVE = 'overnext-sparola-v1';
  const PAROLE = VOCABOLARIO.map(v => v.p);
  const PER_PAROLA = Object.fromEntries(VOCABOLARIO.map(v => [v.p, v]));

  const oggiRoma = () => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());

  const hashIndice = s => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % PAROLE.length;
  };

  const parolaDelGiorno = () => PAROLE[hashIndice('sparola:' + oggiRoma())];

  const leggi = () => {
    try { return JSON.parse(localStorage.getItem(CHIAVE) || '{}'); } catch { return {}; }
  };
  const scrivi = dati => {
    try { localStorage.setItem(CHIAVE, JSON.stringify(dati)); } catch { /* memoria piena o bloccata */ }
  };

  const valuta = (tentativo, segreto) => {
    const ris = Array(LUNGHEZZA).fill('assente');
    const resto = {};
    for (let i = 0; i < LUNGHEZZA; i++) {
      if (tentativo[i] === segreto[i]) ris[i] = 'esatto';
      else resto[segreto[i]] = (resto[segreto[i]] || 0) + 1;
    }
    for (let i = 0; i < LUNGHEZZA; i++) {
      if (ris[i] === 'esatto') continue;
      if (resto[tentativo[i]]) { ris[i] = 'presente'; resto[tentativo[i]]--; }
    }
    return ris;
  };

  const statoIniziale = (modo, segreto, extra = {}) => ({
    modo, segreto, tentativi: [], corrente: '', finito: false, vinto: false, ...extra
  });

  const caricaPartita = modo => {
    const archivio = leggi();
    if (modo === 'giorno') {
      const g = archivio.giorno;
      if (g && g.data === oggiRoma() && g.segreto && PAROLE.includes(g.segreto)) {
        return { ...statoIniziale('giorno', g.segreto, { data: g.data }), tentativi: g.tentativi || [], corrente: g.corrente || '', finito: !!g.finito, vinto: !!g.vinto };
      }
      return statoIniziale('giorno', parolaDelGiorno(), { data: oggiRoma() });
    }
    const l = archivio.libero;
    if (l && l.segreto && PAROLE.includes(l.segreto) && !l.finito) {
      return { ...statoIniziale('libero', l.segreto), tentativi: l.tentativi || [], corrente: l.corrente || '' };
    }
    return statoIniziale('libero', PAROLE[Math.floor(Math.random() * PAROLE.length)]);
  };

  const salvaPartita = partita => {
    const a = leggi();
    const pezzo = { segreto: partita.segreto, tentativi: partita.tentativi, corrente: partita.corrente, finito: partita.finito, vinto: partita.vinto };
    if (partita.modo === 'giorno') a.giorno = { ...pezzo, data: partita.data || oggiRoma() };
    else a.libero = pezzo;
    scrivi(a);
  };

  const statsVuote = () => ({ giocate: 0, vinte: 0, serie: 0, serieMax: 0, distribuzione: [0, 0, 0, 0, 0, 0], ultimaData: '' });

  const registraEsito = (partita, vinto, colpi) => {
    if (partita.modo !== 'giorno') return;
    const a = leggi();
    const s = a.stats || statsVuote();
    const data = partita.data || oggiRoma();
    if (s.ultimaData === data) return;
    s.giocate += 1;
    if (vinto) {
      s.vinte += 1;
      s.serie = (s.ultimaData && giorniVicini(s.ultimaData, data)) ? s.serie + 1 : 1;
      if (s.serie > s.serieMax) s.serieMax = s.serie;
      s.distribuzione[colpi - 1] = (s.distribuzione[colpi - 1] || 0) + 1;
    } else {
      s.serie = 0;
    }
    s.ultimaData = data;
    a.stats = s;
    scrivi(a);
  };

  const giorniVicini = (prima, dopo) => {
    const a = new Date(prima + 'T12:00:00+01:00');
    const b = new Date(dopo + 'T12:00:00+01:00');
    return Math.round((b - a) / 86400000) === 1;
  };

  let partita = caricaPartita('giorno');
  let tastoStato = {};

  const $ = (tag, cls, testo) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (testo != null) e.textContent = testo;
    return e;
  };

  radice.innerHTML = '';
  const barra = $('div', 'sparola-barra');
  const modi = $('div', 'sparola-modi', null);
  modi.setAttribute('role', 'tablist');
  modi.setAttribute('aria-label', 'Modalità di gioco');
  const btnGiorno = $('button', 'sparola-modo', 'Parola del giorno');
  const btnLibero = $('button', 'sparola-modo', 'Gioco libero');
  btnGiorno.type = btnLibero.type = 'button';
  btnGiorno.id = 'sparola-modo-giorno';
  btnLibero.id = 'sparola-modo-libero';
  const btnAiuto = $('button', 'sparola-icona', 'regole');
  const btnStat = $('button', 'sparola-icona', 'statistiche');
  btnAiuto.type = btnStat.type = 'button';
  btnAiuto.setAttribute('aria-expanded', 'false');
  btnStat.setAttribute('aria-expanded', 'false');
  barra.append(modi, btnAiuto, btnStat);
  modi.append(btnGiorno, btnLibero);

  const pannelloAiuto = $('div', 'sparola-pannello');
  pannelloAiuto.hidden = true;
  pannelloAiuto.id = 'sparola-aiuto';
  pannelloAiuto.innerHTML = '<p>Indovina il termine in 6 tentativi. Ogni tentativo deve essere una delle <strong>' + PAROLE.length + ' parole di 5 lettere</strong> del vocabolario tecnico (informatica, reti, telecomunicazioni).</p><ul class="sparola-legenda"><li><span class="sparola-cella esatto mini" aria-hidden="true">A<span class="segno">●</span></span> lettera nel posto giusto</li><li><span class="sparola-cella presente mini" aria-hidden="true">B<span class="segno">△</span></span> lettera presente, ma in un’altra posizione</li><li><span class="sparola-cella assente mini" aria-hidden="true">C<span class="segno">✕</span></span> lettera assente</li></ul><p>I colori sono accompagnati dai simboli, così il risultato resta leggibile anche senza distinguere i colori. Puoi usare la tastiera sullo schermo o quella fisica. Le statistiche della parola del giorno restano solo su questo dispositivo.</p>';

  const pannelloStat = $('div', 'sparola-pannello');
  pannelloStat.hidden = true;
  pannelloStat.id = 'sparola-stat';

  const messaggio = $('p', 'sparola-msg');
  messaggio.setAttribute('role', 'status');
  messaggio.setAttribute('aria-live', 'polite');

  const griglia = $('div', 'sparola-griglia');
  griglia.setAttribute('role', 'grid');
  griglia.setAttribute('aria-label', 'Tentativi');
  const celle = [];
  for (let r = 0; r < TENTATIVI; r++) {
    const riga = $('div', 'sparola-riga');
    riga.setAttribute('role', 'row');
    const row = [];
    for (let c = 0; c < LUNGHEZZA; c++) {
      const cella = $('div', 'sparola-cella');
      cella.setAttribute('role', 'gridcell');
      cella.setAttribute('aria-label', 'vuota');
      const lettera = $('span', 'lettera', '');
      const segno = $('span', 'segno', '');
      segno.setAttribute('aria-hidden', 'true');
      cella.append(lettera, segno);
      riga.append(cella);
      row.push(cella);
    }
    griglia.append(riga);
    celle.push(row);
  }

  const definizione = $('div', 'sparola-def');
  definizione.hidden = true;

  const tastiera = $('div', 'sparola-tastiera');
  tastiera.setAttribute('role', 'group');
  tastiera.setAttribute('aria-label', 'Tastiera');
  const tasti = {};
  const aggiungiTasto = (rigaEl, id, etichetta, classe) => {
    const b = $('button', 'sparola-tasto' + (classe ? ' ' + classe : ''), etichetta);
    b.type = 'button';
    b.dataset.tasto = id;
    rigaEl.append(b);
    tasti[id] = b;
  };
  RIGHE_TASTIERA.forEach((lettere, i) => {
    const rigaEl = $('div', 'sparola-tastiera-riga');
    if (i === 2) aggiungiTasto(rigaEl, 'INVIO', 'Invio', 'largo');
    for (const ch of lettere) aggiungiTasto(rigaEl, ch, ch);
    if (i === 2) aggiungiTasto(rigaEl, 'CANC', 'Cancella', 'largo');
    tastiera.append(rigaEl);
  });

  const azioni = $('div', 'sparola-azioni');
  const btnNuova = $('button', 'btn', 'Nuova partita libera');
  btnNuova.type = 'button';
  btnNuova.hidden = true;
  azioni.append(btnNuova);

  radice.append(barra, pannelloAiuto, pannelloStat, messaggio, griglia, definizione, tastiera, azioni);

  const pri = (a, b) => {
    const o = { esatto: 3, presente: 2, assente: 1 };
    return (o[a] || 0) >= (o[b] || 0) ? a : b;
  };

  const rinfrescaStats = () => {
    const s = leggi().stats || statsVuote();
    const perc = s.giocate ? Math.round(100 * s.vinte / s.giocate) : 0;
    const maxD = Math.max(1, ...s.distribuzione);
    pannelloStat.innerHTML = '<p class="sparola-stat-numeri"><span><strong>' + s.giocate + '</strong> partite</span><span><strong>' + perc + '%</strong> vinte</span><span><strong>' + s.serie + '</strong> serie</span><span><strong>' + s.serieMax + '</strong> serie max</span></p><p class="sparola-stat-tit">Distribuzione dei tentativi (solo parola del giorno)</p><ul class="sparola-dist">' +
      s.distribuzione.map((n, i) => '<li><span>' + (i + 1) + '</span><span class="bar" style="width:' + Math.max(8, Math.round(100 * n / maxD)) + '%">' + n + '</span></li>').join('') + '</ul>';
  };

  const mostraMsg = testo => { messaggio.textContent = testo || ''; };

  const mostraDefinizione = () => {
    const voce = PER_PAROLA[partita.segreto];
    definizione.hidden = false;
    definizione.innerHTML = '<p class="parola">' + partita.segreto + '</p><p>' + (voce ? voce.d : '') + '</p>';
  };

  const pulisciScheda = () => {
    tastoStato = {};
    Object.values(tasti).forEach(b => { b.classList.remove('esatto', 'presente', 'assente'); });
    celle.forEach(r => r.forEach(c => {
      c.className = 'sparola-cella';
      c.querySelector('.lettera').textContent = '';
      c.querySelector('.segno').textContent = '';
      c.setAttribute('aria-label', 'vuota');
    }));
    definizione.hidden = true;
    definizione.innerHTML = '';
    btnNuova.hidden = true;
    mostraMsg('');
  };

  const disegna = () => {
    const eGiorno = partita.modo === 'giorno';
    btnGiorno.setAttribute('aria-selected', eGiorno ? 'true' : 'false');
    btnLibero.setAttribute('aria-selected', eGiorno ? 'false' : 'true');
    btnGiorno.classList.toggle('attivo', eGiorno);
    btnLibero.classList.toggle('attivo', !eGiorno);

    for (let r = 0; r < TENTATIVI; r++) {
      const parola = partita.tentativi[r] || (r === partita.tentativi.length ? partita.corrente : '');
      const esito = partita.tentativi[r] ? valuta(partita.tentativi[r], partita.segreto) : null;
      for (let c = 0; c < LUNGHEZZA; c++) {
        const cella = celle[r][c];
        const ch = parola[c] || '';
        cella.querySelector('.lettera').textContent = ch;
        cella.className = 'sparola-cella' + (esito ? ' ' + esito[c] : (ch ? ' piena' : ''));
        const segno = cella.querySelector('.segno');
        if (esito) {
          segno.textContent = SIMBOLO[esito[c]];
          cella.setAttribute('aria-label', (ch || 'vuota') + ', ' + ETICHETTA[esito[c]]);
        } else {
          segno.textContent = '';
          cella.setAttribute('aria-label', ch ? ch : 'vuota');
        }
      }
    }

    tastoStato = {};
    partita.tentativi.forEach(t => {
      const esito = valuta(t, partita.segreto);
      for (let i = 0; i < LUNGHEZZA; i++) tastoStato[t[i]] = pri(esito[i], tastoStato[t[i]]);
    });
    for (const [ch, st] of Object.entries(tastoStato)) {
      const b = tasti[ch];
      if (b) { b.classList.remove('esatto', 'presente', 'assente'); b.classList.add(st); }
    }

    if (partita.finito) {
      mostraDefinizione();
      if (partita.modo === 'libero') btnNuova.hidden = false;
      if (!messaggio.textContent) {
        mostraMsg(partita.vinto
          ? 'Esatto: ' + partita.segreto + '.'
          : 'La parola era ' + partita.segreto + '.');
      }
    }
  };

  const invio = () => {
    if (partita.finito) return;
    if (partita.corrente.length !== LUNGHEZZA) {
      mostraMsg('Scrivi una parola di 5 lettere.');
      return;
    }
    if (!PAROLE.includes(partita.corrente)) {
      mostraMsg('Non è nel vocabolario tecnico.');
      return;
    }
    partita.tentativi.push(partita.corrente);
    partita.corrente = '';
    if (partita.tentativi[partita.tentativi.length - 1] === partita.segreto) {
      partita.finito = true;
      partita.vinto = true;
      registraEsito(partita, true, partita.tentativi.length);
      mostraMsg('Esatto in ' + partita.tentativi.length + (partita.tentativi.length === 1 ? ' tentativo.' : ' tentativi.'));
    } else if (partita.tentativi.length >= TENTATIVI) {
      partita.finito = true;
      partita.vinto = false;
      registraEsito(partita, false, TENTATIVI);
      mostraMsg('La parola era ' + partita.segreto + '.');
    } else {
      mostraMsg('Tentativo ' + partita.tentativi.length + ' di ' + TENTATIVI + '.');
    }
    salvaPartita(partita);
    disegna();
  };

  const aggiungi = ch => {
    if (partita.finito) return;
    if (partita.corrente.length >= LUNGHEZZA) return;
    partita.corrente += ch;
    mostraMsg('');
    disegna();
    salvaPartita(partita);
  };

  const cancella = () => {
    if (partita.finito) return;
    partita.corrente = partita.corrente.slice(0, -1);
    mostraMsg('');
    disegna();
    salvaPartita(partita);
  };

  const avvia = modo => {
    pannelloAiuto.hidden = true;
    pannelloStat.hidden = true;
    btnAiuto.setAttribute('aria-expanded', 'false');
    btnStat.setAttribute('aria-expanded', 'false');
    pulisciScheda();
    partita = caricaPartita(modo);
    if (modo === 'libero' && partita.finito) {
      partita = statoIniziale('libero', PAROLE[Math.floor(Math.random() * PAROLE.length)]);
    }
    salvaPartita(partita);
    disegna();
  };

  btnGiorno.addEventListener('click', () => avvia('giorno'));
  btnLibero.addEventListener('click', () => avvia('libero'));
  btnNuova.addEventListener('click', () => {
    const a = leggi();
    if (a.libero) delete a.libero;
    scrivi(a);
    avvia('libero');
  });
  btnAiuto.addEventListener('click', () => {
    const apri = pannelloAiuto.hidden;
    pannelloAiuto.hidden = !apri;
    pannelloStat.hidden = true;
    btnAiuto.setAttribute('aria-expanded', apri ? 'true' : 'false');
    btnStat.setAttribute('aria-expanded', 'false');
  });
  btnStat.addEventListener('click', () => {
    const apri = pannelloStat.hidden;
    rinfrescaStats();
    pannelloStat.hidden = !apri;
    pannelloAiuto.hidden = true;
    btnStat.setAttribute('aria-expanded', apri ? 'true' : 'false');
    btnAiuto.setAttribute('aria-expanded', 'false');
  });

  tastiera.addEventListener('click', e => {
    const b = e.target.closest('button[data-tasto]');
    if (!b) return;
    const k = b.dataset.tasto;
    if (k === 'INVIO') invio();
    else if (k === 'CANC') cancella();
    else aggiungi(k);
  });

  const normalizzaTasto = ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return null;
    if (ev.key === 'Enter') return 'INVIO';
    if (ev.key === 'Backspace') return 'CANC';
    const ch = ev.key.length === 1 ? ev.key.toUpperCase().normalize('NFD').replace(/\p{M}/gu, '') : '';
    if (/^[A-Z]$/.test(ch)) return ch;
    return null;
  };

  addEventListener('keydown', ev => {
    const t = ev.target;
    if (t && (t.closest('input, textarea, select, [contenteditable="true"]'))) return;
    const k = normalizzaTasto(ev);
    if (!k) return;
    ev.preventDefault();
    if (k === 'INVIO') invio();
    else if (k === 'CANC') cancella();
    else aggiungi(k);
  });

  disegna();
})();
