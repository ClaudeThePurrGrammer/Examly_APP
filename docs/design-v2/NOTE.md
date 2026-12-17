# Examly Preview — note di design (artifact v2)

Fonte: https://claude.ai/artifact/QBLEuYxsvLndWobr3KQJ88

## agenda

Agenda: cosa c'è

Si apre da "Agenda" nella rotta di Calendario. Striscia di 14 giorni (barra = c'è studio, verde pieno = giorno di partenza) e giorni in fila con riga colorata per tipo. I giorni d'esame hanno il titolo verde pieno, le scadenze caldo, con la parola scritta accanto.

Appena si apre compare lo scheletro (circa 0,85 s), poi la lista; il primo promemoria fa un piccolo scorrimento a destra per far capire lo swipe.

Oggi le 3 sessioni sono raggruppate: tocca "3 sessioni" per aprirle. Swipe: promemoria a destra = completa, a sinistra = rimanda; sessioni a sinistra = domani. Dopo l'azione c'è "Annulla" per 4 s (aggiunta rispetto al codice).

"Da oggi" apre il selettore: Oggi / Lunedì prossimo, mese cliccabile con anni e mesi, griglia verde per carico di studio, esami in grassetto. Scegliere un giorno sposta lista e striscia. Dati di esempio: solo 3 ott - 12 nov sono selezionabili.

L'errore è nella scheda accanto (Agenda — errore), raggiungibile solo da qui: nel codice compare se il caricamento fallisce.

Non ancora disegnati: apertura di sessione o esame.

## aggiungi

Aggiungi: cosa c'è

Quattro fogli (esame, corso, argomento, promemoria) con la testata verde, un anello di avanzamento che si chiude mentre compili e un'anteprima in tempo reale di come apparirà la voce nell'app.

Prova: scrivi un nome (il campo ha l'etichetta che sale e la spunta), scegli una data veloce o "Altra data", tocca un corso. Il pulsante in basso resta grigio finché mancano dati e te lo dice ("Ti manca il nome e la data."); toccato incompleto fa tremare il campo e mostra l'errore vero del codice. Quando è completo, "Salva" apre la conferma con il segno che si disegna e i passi successivi.

Stati vuoti (Esame senza corsi, Argomento senza esami): schema Corso → Esami → Argomenti con "Da qui" sul passo mancante, e il testo originale dell'app. Scuro incluso.

Da Esami il + apre "Aggiungi esame" e, nel foglio di una riga, "Aggiungi argomento"; da Calendario il + va a "Aggiungi promemoria" (scorciatoia di prototipo: nell'app passa dal foglio evento). Il selettore data dell'app è nativo: qui il calendario è un'approssimazione. In scuro le stesse sei schermate, a y+10000.

## argomento

Scheda argomento: cosa c'è

Si apre da un argomento dell'esame (esempio: Fattorizzazione LU). Niente barra in basso: indietro e tre puntini fissi in alto.

Hero verde: esame, titolo, anello grande con la padronanza, stato (caldo = "Necessita attenzione"), frase di sintesi e i due pulsanti "Studia" (bianco) e "Fai il quiz" (trasparente). Nel codice i due pulsanti stanno in fondo alla pagina: qui salgono nell'hero, così l'azione è subito sotto il numero.

Sotto: Sessioni di studio collegate (data e durata), Note (si salvano all'uscita dal campo, compare "Salvato" per 1,8 s), Quiz e materiale (le due righe vuote del codice unite in una scheda), Conversazioni con Aurey. Il menu dei tre puntini ha Studia ora, Fai il quiz, Chiedi ad Aurey, Apri l'esame.

Schede accanto: non verificato (padronanza 0%, niente sessioni né chat), non trovato, errore. Scheletro 0,7 s.

Da decidere: pulsanti nell'hero; quiz e materiale in una sola scheda; titoli in maiuscolo piccolo come nelle altre schede (nel codice sono titoli normali con icona). Note vuote: nella preview il campo non mostra testo di esempio. Il tocco su un argomento in Dettaglio esame non apre ancora questa scheda. Dati di esempio.

## aurey

Aurey: cosa c'è

Schermata a schermo intero (provala): testata verde con indietro in vetro, il segno di Aurey (tocca per Personalizza) e la riga "Sta guardando Statistica · 12 giorni". Da vuota: "Cosa ti serve adesso?" con tre schede costruite sui dati. Tocca una scheda o scrivi: attesa "sta scrivendo…", risposta a pezzi, "Azione proposta" con Conferma / Modifica, spunta, barra "Annulla" e "Apri Planner AI". Il contatore dei messaggi scende a ogni invio; l'invio diventa "Ferma" mentre risponde. Accanto: errore.

Ingresso globale (provalo su Home, Calendario, Esami, Progressi): un cerchio di 62 px a destra della barra, che ora è più corta (342 -> 266 px) e ha la pillola più stretta. Tocco = foglio a metà (icona in alto = schermo intero). Pressione prolungata (450 ms): un anello si riempie attorno al cerchio, poi compare il menu con "Apri a schermo intero" e "Personalizza Aurey". Sulle pagine aperte (esame, argomento, Materiale) resta la bolla di oggi; niente in sessione, quiz e moduli.

Personalizza Aurey: pagina per l'utente. Quattro aspetti: Filo, Scintilla, Fumetto, Alba. Quando pensa: nei primi tre gira solo la spirale (scintilla e fumetto restano fermi); nell'Alba i due archi ruotano in versi opposti (6 s e 4,5 s). "Guarda come si muove" mostra l'anteprima. "Usa questo aspetto" torna ad Aurey.

Da decidere: logo; risposte, argomento (Test d'ipotesi, 41%) e azione sono inventati; "Modifica" porta al Calendario (il modulo non è ancora disegnato); il tasto Invio non invia; la scelta dell'aspetto non si ricorda tra le pagine (nel codice andrà salvata); manca un'altra via a "Personalizza" per chi non scopre la pressione prolungata (es. una riga in Impostazioni).

[Unverified] Nulla è stato ancora visualizzato. Non so se: onPointerDown/Up/Leave funzionino nel formato, il campo di testo si svuoti dopo l'invio, la rotazione dei soli archi (transform-box: fill-box) giri attorno al centro giusto.

## calendario

Calendario: cosa è cambiato

La rotta ora ha l'hero verde della Home v2: barre bianche, esami in bianco pieno con il giorno sopra, mese e lunedì sotto. Il colore del corso resta solo nelle righe del giorno, quindi non c'è più lo scontro terracotta (Calcolo) / scadenze.

Il pannello del giorno è una linea del tempo: ora a sinistra, icona del tipo sul filo, titolo a destra.

Non ancora disegnati: swipe su Promemoria e Sessioni, stato di caricamento, Agenda completa. Gli eventi sono dati di esempio.

## esame

Dettaglio esame: cosa c'è

Si apre da un esame (esempio: Calcolo Numerico, in ritardo). Niente barra in basso: indietro fisso in alto, come nel Profilo.

Hero verde: nome, anello con "pronto", giorni all'esame in grande, data estesa, frase sul ritmo ("12 argomenti da consolidare entro il 29 ottobre"), frase di sintesi e il pulsante bianco "Costruisci piano di studio". Se sei in ritardo compare la pillola bianca "In ritardo" con il punto caldo (stessa regola del codice: più di 3 argomenti a settimana da consolidare).

Sotto, "Da riprendere" con "Aggiungi": argomenti dal più debole, con 4 tacche e lo stato (caldo solo per "Necessita attenzione"). Se ne vedono 6, poi "Mostra tutti (12)". Tocca = anteprima; tieni premuto 350 ms o usa i puntini = menu con Apri scheda, Studia ora, Fai il quiz, Chiedi ad Aurey. In fondo la riga "Materiale di studio".

Scheletro 0,7 s, il numero sale una volta. Schede accanto: senza argomenti, esame non trovato, errore.

Differenze dal codice, da decidere: la pillola "In ritardo" (nel codice i giorni diventano solo caldi), il tetto di 6 righe con "Mostra tutti", le tacche colorate per stato, il titolo nell'hero invece che nell'intestazione. Le frasi "12 argomenti...", quella di sintesi e il testo dello stato vuoto sono scritte da me, non copiate dal codice. Non fatto: trascinare per aggiornare. Dati di esempio.

## esami3

Esami: cosa è cambiato

Il prossimo esame ha l'hero verde come Home e Calendario, con anello bianco. Nessuna striscia di segmenti. I riquadri data sono verdi neutri; solo Calcolo Numerico, in ritardo, è caldo, quindi il colore dice lo stato e non il corso. Ogni riga ha il menu a tre puntini oltre alla pressione lunga. Si anima solo l'anello.

Tieni premuta una riga per il menu. Non ancora disegnati: caricamento, stato vuoto, errore. Gli esami sono dati di esempio.

## incongruenze

Da decidere quando si porta nel codice

Nella v2 ci sono tre blocchi che oggi non esistono in index.tsx: Serie di studio, Oggi, Materiali. Il codice dice di averli tolti di proposito (Home = "cosa faccio oggi").

In compenso la v2 non ha il piano di oggi con i chip del tempo, che è il cuore della Home reale.

## legenda

Come leggere la preview

Home v2 = il design che hai approvato su Figma (hero con conto alla rovescia, bento, elenco esami). Calendario ed Esami seguono lo stesso linguaggio.

Premi Play per provare le animazioni e usa la barra in basso per passare da una pagina all'altra. I dati (Statistica, 64%, serie di 12 giorni) sono di esempio.

## motion

Movimento v2

Il numero dei giorni sale una volta sola, l'anello si disegna con curva lenta in uscita, le barre della serie crescono dal basso con sfasamento e quella di oggi respira (2,4 s). Le card si schiacciano a 0.97 alla pressione e tornano in 160 ms, senza rimbalzo.

Calendario: il marcatore scorre in 280 ms, il pannello del giorno cambia in 240 ms con le righe sfasate di 40 ms.

Barra: la pagina si cambia subito; la nuova pagina parte con la pillola sulla tab di prima e la fa scorrere fino alla propria in 300 ms (l'icona passa al verde in 260 ms). Il contenuto non scorre, perché le tab sono pari.

Agenda: lo swipe segue il dito 1 a 1, oltre i 96 px la soglia scatta (l'icona si ingrandisce), un colpo veloce basta; senza soglia la riga torna in 320 ms.

Agenda, in più: il selettore sale dal basso in 380 ms, il gruppo sessioni ruota la freccia in 220 ms e fa entrare le righe sfasate di 40 ms.

Progressi: l'anello e le barre degli esami si riempiono una volta sola, le sezioni entrano a 60 ms una dall'altra, l'anello dell'anteprima si disegna in 600 ms all'apertura, il numero della media sale in 800 ms una volta, cambiando filtro le righe rientrano in 240 ms.

Riduci movimento: solo dissolvenza.

Profilo: il monogramma entra con un leggero ingrandimento (560 ms), le sezioni entrano a 60 ms una dall'altra, l'anello si disegna in 800 ms, le barre della settimana crescono dal basso a 40 ms una dall'altra. Impostazioni:  il foglio "Modifica profilo" sale in 420 ms. Gli interruttori scorrono in 240 ms, il selettore Aspetto sposta il cursore in 260 ms e il testo sotto si dissolve in 160 ms. Le conferme (cancella chat, cancella dati) salgono come fogli dal basso.

Dettaglio esame: l'hero entra in 640 ms, anello e numero si disegnano una volta in 800 ms, la pillola "In ritardo" ha il punto che respira (2,4 s), le sezioni entrano a 60 ms una dall'altra, le righe extra scendono sfasate di 40 ms, i fogli salgono in 420 ms.

Scheda argomento: l'anello grande si disegna in 800 ms e il numero sale una volta; il campo note ha il bordo verde in 180 ms al tocco; "Salvato" entra e svanisce in 1,8 s.

Sessione: anello lineare 1 s, linguetta Aurey 420 ms con curva drawer, spunta disegnata 440 ms, count-up 800 ms, fogli 420 ms.

Quiz: scelta 180 ms, cambio domanda 240 ms (sale di 6 px), segmenti 300 ms, anello e count-up 800 ms, caselle risultato a cascata 60 ms.

Planner: i sei punti si accendono ogni 240 ms, spunte 200 ms, scheda del piano 240 ms e scorrimento fino a lei.

Aurey: messaggio entra in 320 ms (sale di 8 px), segno che ruota in 6 s mentre risponde, testo a pezzi ogni 24 ms, spunta disegnata 440 ms, foglio dell'ingresso 420 ms con curva drawer, il puntino respira (2,4 s).

Ingresso Aurey: anello di pressione 450 ms lineare, menu 240 ms (nasce dal cerchio), foglio 420 ms. Personalizza: spirale 6 s, archi dell'Alba 6 s e 4,5 s in versi opposti; con "riduci movimento" restano fermi.

## planner

Planner AI: cosa c'è

Si apre dalla Home. Niente barra in basso: indietro in vetro sulla testata verde.

Prima scheda (provala): caricamento, poi la casella "Dillo con parole tue" che legge mentre scrivi e ripete cosa ha capito (esame, minuti, "argomenti più deboli", "senza ...") oppure ammette di non aver capito nulla, come nel codice. Sotto, sei pulsanti con i minuti (20 min ... 2h) che generano subito. Durante la generazione i sei punti di "Cosa considera Examly" si accendono uno alla volta con la spunta (idea mia, serve a spiegare cosa sta guardando). Poi la scheda del piano: attività con durata e motivo, totale grande, "Applica questo piano"; dopo l'applicazione compaiono le spunte, "Inizia la prima attività" e "Torna alla Home". In fondo "Perché questo piano".

Schede accanto: senza esami ("Aggiungi un esame") ed errore.

Da decidere: le attività, i motivi e il testo di risposta sono inventati per la demo (nel codice vengono dal servizio AI); il lettore delle frasi qui è una versione semplificata di plan-request; la generazione dura 1,5 s finti.

[Unverified] Nulla è stato ancora visualizzato; non so se la casella di testo aggiorna la lettura mentre scrivi (onInput nel formato non verificato).

## profilo

Profilo v3 e Impostazioni: cosa c'è

Profilo: hero verde più basso con monogramma, nome e corso e il pulsante matita per modificare. Sul verde c'è il logo dell'app (il libro) in rilievo, con lo stesso spessore di linea delle icone. Indietro e ingranaggio restano fissi come pulsanti scuri semitrasparenti. L'ingranaggio è ora un vero ingranaggio a 8 denti.

Sotto, la capsula bianca con Sessioni, Studiate, Preparazione (numeri che non ripetono altre schede). Poi Obiettivi, con "Modifica": il foglio dal basso permette di scegliere la priorità, cambiare il ritmo (da 30 min a 6 h, passo 15 min) e la data. Poi Tempo di studio con le barre della settimana (tocca un giorno per leggere i minuti).

Tolte: la riga Preparazione media (c'è già in Progressi e nella capsula) e la riga Impostazioni in fondo (resta l'ingranaggio).

Differenze dal codice, da decidere: gli Obiettivi nel codice si cambiano solo nell'onboarding, qui sono modificabili dal Profilo; le barre della settimana sono dati inventati; i titoli di sezione sono in grassetto normale; "Ritmo abituale" è solo in Obiettivi; "Tempo totale studiato" è nella capsula.

Non fatto: l'hero non si riduce a barra compatta scorrendo.

Impostazioni: stesse sezioni e frasi del codice (Aspetto, Notifiche, Feedback aptico, Aurey, Piano, Account, Dati, Info). Gli Alert diventano fogli dal basso con pulsante caldo. Il tema Scuro non cambia ancora la preview. Dati di esempio: nome "Claudio", università e numeri inventati.

## progressi

Progressi: cosa c'è

Tre sezioni: Preparazione media, Esami, Da riprendere. Tempo di studio è stato tolto: nel codice è la quarta sezione, ora sta nel Profilo.

Differenze dal codice, da decidere: il hero mostra la distribuzione degli argomenti (da attenzione, in corso, consolidati) al posto delle due pillole, e toccando una voce filtra la lista; sopra la lista ci sono chip per esame; gli esami in ritardo hanno barra e riga calde, come in Esami; gli argomenti hanno 4 tacche al posto di etichetta e percentuale, i primi 5 con "Mostra tutti", e i tre puntini oltre alla pressione lunga.

Tocca un argomento: anteprima con "Studia ora / Fai il quiz / Apri scheda argomento". Tieni premuto 350 ms o usa i puntini: menu con Studia, Quiz, Segna come ripassato. Come nel codice, solo il quiz muove la padronanza.

All'apertura c'è lo scheletro (circa 0,85 s) e il numero della media sale una volta. Vuoto ed errore sono nelle due schede accanto. Numeri di esempio: media 36% dai tre esami, 13 argomenti inventati. Non c'è il trascinamento per aggiornare.

## quiz

Quiz: cosa c'è

Si apre da "Fai il quiz" (scheda argomento, riepilogo della sessione). Prima scheda interattiva: caricamento, scelta di quante domande (3, 5 o 8) e "Genera quiz", attesa con barre che pulsano, poi le domande una alla volta: barra a segmenti, scelta con lettera, "Avanti" attivo solo dopo aver scelto, "Vedi risultato" all'ultima. Risultato: anello e numero che salgono dalla padronanza di prima a quella nuova, e una fila di caselle verdi/calde per ogni risposta. Poi "Rifai il quiz" o "Fatto".

Il nuovo valore usa la stessa regola del codice (quiz-scoring): il quiz sposta la padronanza in proporzione, con peso pieno a 8 domande. Esempio: 3 giuste su 5 portano dal 25% al 50%.

Differenze dal codice da decidere: nel codice non si vede se la risposta era giusta fino alla fine; qui il risultato mostra quali sono andate bene (aggiunta mia). I testi delle domande sono inventati per la demo (8 su Fattorizzazione LU). "Genera" dura 1,5 s finti. Il codice ha un solo pulsante "Indietro" di sistema; qui c'è la X in alto.

[Unverified] Nulla è stato ancora visualizzato: controllato solo che ogni campo esista.

Scheda "Quiz — domanda": la schermata della domanda da sola (domanda 2 di 5, risposta C scelta). È una sola, perché si riusa per tutte le domande: cambiano solo testo, risposte e segmenti.

## scuro

Versioni scure

Sotto ci sono le stesse schermate con il tema scuro, nello stesso ordine e con le stesse posizioni (10 000 px più in basso). I collegamenti restano dentro il tema scuro. Sono generate dalle versioni chiare con una mappa di colori: sfondo #0c1310, schede #17211c, testo #e9f1ec, verde chiaro #5fc795 per testi e icone. Le testate verdi, i pulsanti verdi e le pillole bianche con testo verde restano uguali. In Impostazioni la scelta "Scuro" è già selezionata.

Da decidere: toni dei grigi, ombre molto più marcate, se le testate verdi vanno scurite.

Se cambi un colore nel chiaro, dimmelo: rigenero le scure.

Guardate a vista: 17 schermate su 35 (Home, Esami, Calendario, Progressi, Aurey e le sue due schede, Sessione, avvio, Quiz, domanda, Impostazioni, Profilo, Planner, Agenda, esame, argomento). Le altre no.

## sessione

Sessione di studio: cosa c'è

Si apre da "Studia" nella scheda argomento: prima il foglio "Avvia sessione" (durata 15 min, 25 min, 45 min, 1h), poi la sessione. Niente barra in basso.

Rifatta (v59): scena verde a tutto schermo come la Home. Fasi nella prima scheda (provala): caricamento, poi focus con anello grande a 60 tacche che si accendono, alone che respira, tre tessere (trascorso, piano, padronanza), pausa a icona e Completa bianco; la X in alto a sinistra esce. In basso la linguetta di Aurey con 5 azioni rapide; aperta, la vista si riduce a una riga compatta. Poi valutazione (5 gradi, facoltativa) con la nota di chiusura di Aurey, poi riepilogo con anello che si riempie dal 25% al nuovo valore, numero che sale e due tessere (studio, variazione). "Esci" apre la conferma; dopo, "Piano aggiornato" con la sessione spostata e "Modifica piano" (foglio Sposta con 5 giorni).

Stati statici: non trovata, errore, sessione spostata.

Da decidere rispetto al codice: placeholder shimmer di Aurey, foglio con striscia di giorni al posto del selettore data, foglio di conferma al posto dell'Alert, "Fai il quiz" non collegato, testo di chiusura inventato, l'icona nella riga compatta resta sempre play, il timer demo usa 1 secondo reale.

[Unverified] Nulla è stato ancora visualizzato: controllato solo che ogni campo esista.

## onboarding

Onboarding: cosa c'è

Cinque passi (i quattro dell'app più Aurey), con il logo vero (examly-symbol.svg) che si disegna nella prima schermata e nel finale.

1 Benvenuto: scena verde con logo, le tre promesse, "Iniziamo".
2 Semestre (provala): nome, università, corso di studi; poi corsi, esami e scadenze si aggiungono davvero e compaiono come righe con la X. Errori veri del codice ("Dai un nome al corso.", "Scegli la data dell'esame."). Senza corsi l'esame resta spento. "Salta per ora" va avanti.
3 Come studi: tempo al giorno, giorni (circoletti), priorità con la frase che si apre sulla scelta. Novità di prototipo: la scheda "Il tuo ritmo" calcola le ore a settimana mentre scegli.
4 Aurey (nuovo): scena con il simbolo che si disegna e anelli che respirano; provi tre domande d'esempio (Aurey scrive, poi le parole entrano una a una; puoi cambiare domanda mentre scrive) e tieni premuto l'orb per aprire il menu, come nella Home.
5 Sei pronto: riepilogo; "Costruisci il mio piano" mostra l'avanzamento e apre "Il tuo piano è pronto" → Home. Due versioni: semestre di esempio e con dati.

Da decidere: la data obiettivo e le date di esami/scadenze sono chip veloci (nell'app è il selettore nativo); la scheda "Il tuo ritmo", la pagina Aurey, le risposte d'esempio e la schermata finale animata non ci sono nel codice (l'app ha 4 passi); Aurey nel pronto usa l'icona vera.

[Unverified] Visto solo in un browser locale, non nel visualizzatore del canvas.

## evento

Calendario: evento

"+" del Calendario apre Aggiungi evento: selettore Scadenza / Lezione / Promemoria con thumb che scorre. Cambiando tipo il modulo si azzera (come nell'app). Anteprima viva, anello di avanzamento, errori con le frasi del codice. Lezione: corso, giorno, orario con pannello ore/minuti, aula facoltativa; senza corsi compare il rimando ad Aggiungi corso. Modifica (dal foglio evento): stessi moduli precompilati, senza selettore, "Salva modifiche" attivo solo se qualcosa cambia.

## materiali

Materiale di studio: cosa c'è

Una sola schermata, come nel codice: testo incollato, "Analizza", poi riassunto, argomenti chiave e difficoltà stimata (5 livelli). Sotto 20 caratteri compare l'errore del codice. "Prova con un esempio" e il risultato sono dati di prototipo. PDF e immagini restano "fase successiva", come scritto nell'app. Si apre dalla riga "Materiale di studio" dell'esame.

## Tavole

- `Home2.dc.html` — Home — v2 (design approvato)
- `Calendario.dc.html` — Calendario — v2
- `Esami2.dc.html` — Esami — v2
- `Piece-29j1.dc.html` — Box
- `Agenda.dc.html` — Agenda
- `AgendaErrore.dc.html` — Agenda — errore
- `Progressi.dc.html` — Progressi
- `ProgressiVuoto.dc.html` — Progressi — vuoto
- `ProgressiErrore.dc.html` — Progressi — errore
- `Profilo.dc.html` — Profilo
- `ProfiloErrore.dc.html` — Profilo — errore
- `Impostazioni.dc.html` — Impostazioni
- `EsameDettaglio.dc.html` — Dettaglio esame
- `EsameDettaglioVuoto.dc.html` — Dettaglio esame — senza argomenti
- `EsameNonTrovato.dc.html` — Esame non trovato
- `EsameErrore.dc.html` — Dettaglio esame — errore
- `ArgomentoDettaglio.dc.html` — Scheda argomento
- `ArgomentoDettaglioVuoto.dc.html` — Scheda argomento — non verificato
- `ArgomentoNonTrovato.dc.html` — Argomento non trovato
- `ArgomentoErrore.dc.html` — Scheda argomento — errore
- `Sessione.dc.html` — Sessione
- `SessioneAvvio.dc.html` — Avvia sessione
- `SessioneSposta.dc.html` — Sposta la sessione
- `SessioneNonTrovata.dc.html` — Sessione non trovata
- `SessioneErrore.dc.html` — Sessione — errore
- `SessioneSpostata.dc.html` — Sessione spostata
- `Quiz.dc.html` — Quiz
- `QuizErrore.dc.html` — Quiz — errore
- `QuizNonTrovato.dc.html` — Quiz non trovato
- `QuizDomanda.dc.html` — Quiz — domanda
- `Pianificatore.dc.html` — Planner AI
- `PianificatoreVuoto.dc.html` — Planner — senza esami
- `PianificatoreErrore.dc.html` — Planner — errore
- `Aurey.dc.html` — Aurey (a schermo intero)
- `AureyErrore.dc.html` — Aurey: errore
- `AureyPersonalizza.dc.html` — Personalizza Aurey
- `Scuro-Agenda.dc.html` — Agenda (scuro)
- `Scuro-AgendaErrore.dc.html` — Agenda — errore (scuro)
- `Scuro-ArgomentoDettaglio.dc.html` — Scheda argomento (scuro)
- `Scuro-ArgomentoDettaglioVuoto.dc.html` — Scheda argomento — non verificato (scuro)
- `Scuro-ArgomentoErrore.dc.html` — Scheda argomento — errore (scuro)
- `Scuro-ArgomentoNonTrovato.dc.html` — Argomento non trovato (scuro)
- `Scuro-Calendario.dc.html` — Calendario — v2 (scuro)
- `Scuro-EsameDettaglio.dc.html` — Dettaglio esame (scuro)
- `Scuro-EsameDettaglioVuoto.dc.html` — Dettaglio esame — senza argomenti (scuro)
- `Scuro-EsameErrore.dc.html` — Dettaglio esame — errore (scuro)
- `Scuro-EsameNonTrovato.dc.html` — Esame non trovato (scuro)
- `Scuro-Esami2.dc.html` — Esami — v2 (scuro)
- `Scuro-Home2.dc.html` — Home — v2 (design approvato) (scuro)
- `Scuro-Impostazioni.dc.html` — Impostazioni (scuro)
- `Scuro-Pianificatore.dc.html` — Planner AI (scuro)
- `Scuro-PianificatoreErrore.dc.html` — Planner — errore (scuro)
- `Scuro-PianificatoreVuoto.dc.html` — Planner — senza esami (scuro)
- `Scuro-Profilo.dc.html` — Profilo (scuro)
- `Scuro-ProfiloErrore.dc.html` — Profilo — errore (scuro)
- `Scuro-Progressi.dc.html` — Progressi (scuro)
- `Scuro-ProgressiErrore.dc.html` — Progressi — errore (scuro)
- `Scuro-ProgressiVuoto.dc.html` — Progressi — vuoto (scuro)
- `Scuro-Quiz.dc.html` — Quiz (scuro)
- `Scuro-QuizDomanda.dc.html` — Quiz — domanda (scuro)
- `Scuro-QuizErrore.dc.html` — Quiz — errore (scuro)
- `Scuro-QuizNonTrovato.dc.html` — Quiz non trovato (scuro)
- `Scuro-Sessione.dc.html` — Sessione (scuro)
- `Scuro-SessioneAvvio.dc.html` — Avvia sessione (scuro)
- `Scuro-SessioneErrore.dc.html` — Sessione — errore (scuro)
- `Scuro-SessioneNonTrovata.dc.html` — Sessione non trovata (scuro)
- `Scuro-SessioneSposta.dc.html` — Sposta la sessione (scuro)
- `Scuro-SessioneSpostata.dc.html` — Sessione spostata (scuro)
- `Scuro-Aurey.dc.html` — Aurey (a schermo intero) (scuro)
- `Scuro-AureyErrore.dc.html` — Aurey: errore (scuro)
- `Scuro-AureyPersonalizza.dc.html` — Personalizza Aurey (scuro)
- `AggiungiEsame.dc.html` — Aggiungi esame
- `Scuro-AggiungiEsame.dc.html` — Aggiungi esame (scuro)
- `AggiungiEsameNoCorsi.dc.html` — Aggiungi esame — senza corsi
- `Scuro-AggiungiEsameNoCorsi.dc.html` — Aggiungi esame — senza corsi (scuro)
- `AggiungiCorso.dc.html` — Aggiungi corso
- `Scuro-AggiungiCorso.dc.html` — Aggiungi corso (scuro)
- `AggiungiArgomento.dc.html` — Aggiungi argomento
- `Scuro-AggiungiArgomento.dc.html` — Aggiungi argomento (scuro)
- `AggiungiArgomentoVuoto.dc.html` — Aggiungi argomento — senza esami
- `Scuro-AggiungiArgomentoVuoto.dc.html` — Aggiungi argomento — senza esami (scuro)
- `AggiungiPromemoria.dc.html` — Aggiungi promemoria
- `Scuro-AggiungiPromemoria.dc.html` — Aggiungi promemoria (scuro)
- `Onboarding.dc.html` — Onboarding · Benvenuto
- `Scuro-Onboarding.dc.html` — Onboarding · Benvenuto (scuro)
- `OnboardingSemestre.dc.html` — Onboarding · Semestre
- `Scuro-OnboardingSemestre.dc.html` — Onboarding · Semestre (scuro)
- `OnboardingStudio.dc.html` — Onboarding · Come studi
- `Scuro-OnboardingStudio.dc.html` — Onboarding · Come studi (scuro)
- `OnboardingAurey.dc.html` — Onboarding · Aurey
- `OnboardingPronto.dc.html` — Onboarding · Pronto (esempio)
- `Scuro-OnboardingAurey.dc.html` — Onboarding · Aurey (scuro)
- `Scuro-OnboardingPronto.dc.html` — Onboarding · Pronto (esempio) (scuro)
- `OnboardingProntoDati.dc.html` — Onboarding · Pronto (con dati)
- `Scuro-OnboardingProntoDati.dc.html` — Onboarding · Pronto (con dati) (scuro)
- `CalendarioEvento.dc.html` — Calendario · Aggiungi evento
- `Scuro-CalendarioEvento.dc.html` — Calendario · Aggiungi evento (scuro)
- `CalendarioEventoLezione.dc.html` — Calendario · Aggiungi evento (lezione)
- `Scuro-CalendarioEventoLezione.dc.html` — Calendario · Aggiungi evento (lezione) (scuro)
- `CalendarioEventoLezioneVuota.dc.html` — Calendario · Aggiungi lezione (senza corsi)
- `Scuro-CalendarioEventoLezioneVuota.dc.html` — Calendario · Aggiungi lezione (senza corsi) (scuro)
- `CalendarioModificaScadenza.dc.html` — Calendario · Modifica scadenza
- `Scuro-CalendarioModificaScadenza.dc.html` — Calendario · Modifica scadenza (scuro)
- `CalendarioModificaLezione.dc.html` — Calendario · Modifica lezione
- `Scuro-CalendarioModificaLezione.dc.html` — Calendario · Modifica lezione (scuro)
- `CalendarioModificaPromemoria.dc.html` — Calendario · Modifica promemoria
- `Scuro-CalendarioModificaPromemoria.dc.html` — Calendario · Modifica promemoria (scuro)
- `Materiali.dc.html` — Materiale di studio
- `Scuro-Materiali.dc.html` — Materiale di studio (scuro)
- `MaterialiAnalisi.dc.html` — Materiale di studio · Analisi in corso
- `Scuro-MaterialiAnalisi.dc.html` — Materiale di studio · Analisi in corso (scuro)
- `MaterialiRisultato.dc.html` — Materiale di studio · Risultato
- `Scuro-MaterialiRisultato.dc.html` — Materiale di studio · Risultato (scuro)
- `MaterialiErrore.dc.html` — Materiale di studio · Errore
- `Scuro-MaterialiErrore.dc.html` — Materiale di studio · Errore (scuro)
