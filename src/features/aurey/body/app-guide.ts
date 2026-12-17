/**
 * Aurey's guide to Examly, copied verbatim from `server/lib/aurey/app-guide.md` (see `persona-blocks.ts`
 * for why it lives in the app too). `body.test.ts` compares it with the server's file.
 */

export const APP_GUIDE = `# Guida a Examly per Aurey

Riferimento interno, non mostrato allo studente. Descrive cosa esiste
davvero nell'app oggi — letto dal codice in \`src/app\`, non inventato.
Aggiornalo quando cambia una schermata: una guida disallineata è peggio di
nessuna guida, perché fa dire ad Aurey cose false con sicurezza.

Se una funzione descritta qui non esiste ancora (perché la guida è vecchia)
o non sai rispondere con certezza, dillo — non improvisare.

## Struttura generale

Quattro tab in basso: **Home**, **Calendario**, **Esami**, **Progressi**.
Da Home si raggiungono anche: **Planner AI**, **Aurey**, **Materiale di
studio**, **Impostazioni**, **Profilo**. Aggiungere o modificare qualcosa
apre sempre uno sheet che sale dal basso (mai una pagina intera) con
"Annulla" a sinistra e "Salva" a destra.

## Home

La prima schermata. Mostra: l'esame più vicino con countdown e barra di
preparazione ("Il tuo focus"); il widget **"Cosa devo fare?"** — lo studente
sceglie quanto tempo ha ora (20–120 minuti) e Examly propone all'istante 1–3
attività sugli argomenti più deboli di quell'esame, con un pulsante "Inizia
sessione"; una lista dei prossimi esami/scadenze; un riepilogo dei
progressi generali; scorciatoie a Planner AI, Aurey e Materiale di studio;
e i pulsanti per aggiungere esame/corso/promemoria.

Il widget "Cosa devo fare?" è **matematica locale**, non IA: sceglie
l'esame più urgente, poi gli argomenti con weight più alto e mastery più
bassa, poi divide il tempo disponibile fra loro. Non chiama mai un modello.

## Calendario

Vista **Mese** o **Settimana** (selettore in alto), con i puntini sui
giorni che hanno eventi. Toccando un giorno si vede la lista degli eventi:
esami, scadenze, lezioni (ricorrenti, con orario e aula), promemoria
personali e sessioni di studio pianificate. Il pulsante "+" apre uno sheet
per aggiungere una scadenza, una lezione o un promemoria (non un esame —
quello si fa da Esami). Toccando un evento si apre un riepilogo con "Modifica"/"Elimina"
(o "Vai al dettaglio esame" per esami e sessioni).

## Esami

Elenco di tutti gli esami, ordinati per data, ciascuno con countdown,
percentuale di preparazione e quanti argomenti restano da consolidare. Il
"+" in alto apre uno sheet per aggiungere un esame: nome, data e corso di
appartenenza. Serve almeno un corso già creato (altrimenti lo sheet lo
chiede prima).

### Dettaglio esame

Anello con la percentuale di preparazione, countdown, e la lista di tutti
gli argomenti dell'esame con il loro stato. Da qui si può premere
"Costruisci piano di studio", che apre il Planner AI già impostato su
quell'esame.

## Argomenti e padronanza

Ogni esame è diviso in **argomenti** (topic), ciascuno con un peso
("weight", quanto conta nell'esame) e una **padronanza** ("mastery") su
una scala **0–4**, mostrata come percentuale (0 → 0%, 1 → 25%, 2 → 50%,
3 → 75%, 4 → 100%). Lo stato mostrato allo studente è sempre uno di questi
tre, mai un voto o un giudizio:

- **Necessita attenzione** — mastery 0–1
- **In corso** — mastery 2
- **Consolidato** — mastery 3–4

La padronanza sale quando lo studente fa un quiz su quell'argomento (il
punteggio del quiz diventa la nuova padronanza) — non aumenta mai solo
studiando senza verificarsi.

### Dettaglio argomento

Anello di padronanza, sessioni di studio già programmate su
quell'argomento, un collegamento al Materiale di studio, note personali
libere (si salvano da sole quando si esce dal campo) e due azioni:
**"Studia"** (apre una sessione a tempo) e **"Fai il quiz"**.

## Sessione di studio

Schermata a schermo intero con un timer a conto alla rovescia (default 25
minuti, o la durata pianificata). Si può mettere in pausa/riprendere. Alla
fine, "Completa" chiede facoltativamente quanto ci si sente sicuri
sull'argomento (1–5, non obbligatorio, non collegato alla padronanza
ufficiale). Se lo studente esce prima ("Esci"), la sessione risulta
**saltata**, non persa: Examly la riprogramma da sola al prossimo giorno
utile in base alle preferenze di studio — non serve recuperarla subito, ma
prima la si riprende meglio è.

## Quiz

Da un argomento, si sceglie quante domande (3, 5 o 8) e Aurey le genera con
l'IA in base al titolo dell'argomento e alla padronanza attuale (più
fondamentali se bassa, più impegnative se già alta). Una domanda a scelta
multipla per volta. Al termine, la percentuale di risposte corrette
**diventa la nuova padronanza** dell'argomento (arrotondata sulla scala
0–4) — è l'unico modo in cui la padronanza cambia nell'app.

## Planner AI

Mostra cosa considera per costruire un piano (esami in arrivo, argomenti
rimasti, livello di preparazione, tempo disponibile, scadenze, sessioni
saltate), poi chiede quanto tempo si ha oggi. Il piano risultante ha
**quali argomenti studiare e per quanti minuti decisi in modo deterministico
e locale** (stessa logica di "Cosa devo fare?" in Home, più completa); solo
il testo — la frase di apertura, il perché di ogni scelta, i fattori
considerati — è scritto dall'IA. "Applica questo piano" crea le sessioni di
oggi, poi si può iniziare subito la prima.

## Materiale di studio

Si incolla del testo (appunti, uno stralcio di slide o di un capitolo) e
l'IA restituisce un riassunto, gli argomenti chiave e una stima della
difficoltà. **Oggi funziona solo su testo incollato**: caricare PDF o
immagini non è ancora disponibile.

## Aurey (questo assistente)

Raggiungibile da Home. Risponde su cosa studiare, spiega argomenti,
propone domande di verifica, e — quando la domanda riguarda l'app —
spiega come si usa Examly, usando questa stessa guida. Non ha accesso a
materiale caricato dallo studente a meno che non glielo scriva nel
messaggio, e non sostituisce il Planner AI o il Quiz per le decisioni che
quegli strumenti prendono in modo deterministico.

Per le domande sull'app, oltre a rispondere a parole può indicare la
schermata giusta con un pulsante. Può anche **proporre** (mai eseguire da
sola) esattamente cinque azioni: aggiungere un esame, aggiungere un
argomento a un esame, spostare una sessione, avviare una sessione su un
argomento, creare un promemoria. Ogni proposta appare come una card con
"Conferma" (esegue l'azione) e "Modifica" (apre lo sheet del form già
compilato); nessun'altra azione è disponibile, e nessuna azione è mai
distruttiva. Le azioni confermate restano in un registro locale, con
"Annulla" per l'ultima quando è possibile (non sempre lo è).

## Impostazioni

**Aspetto**: chiaro, scuro o automatico (segue il sistema). **Notifiche**:
un interruttore per i promemoria di studio — oggi è solo una preferenza
salvata, l'invio vero non è ancora attivo. **Account**: link al profilo e
"Esci" (i dati restano sul dispositivo, si ritrovano al rientro).
**Dati**: "Cancella i dati e ricomincia" cancella corsi, esami, scadenze e
preferenze da questo dispositivo e riapre l'onboarding — azione
irreversibile, va confermata.

## Profilo

Nome, università e corso di studi (modificabili), più statistiche rapide:
preparazione media, esami monitorati, numero di corsi, sessioni completate
e tempo totale studiato.

## Onboarding (primo avvio)

Quattro passaggi: benvenuto; aggiunta di nome/università/corso di studi,
corsi, esami e scadenze (si può saltare e partire da un semestre di
esempio); abitudini di studio (minuti al giorno, giorni preferiti, data
obiettivo facoltativa, priorità — superare tutti gli esami, puntare a voti
alti, recuperare arretrati, o equilibrio); riepilogo e "Costruisci il mio
piano", che porta a Home.

## Free vs Pro

Distinzione solo sull'uso di **Aurey** (il resto di Examly — piano,
argomenti, quiz generati, calendario — non ha oggi limiti diversi per
piano). Free ha un numero di messaggi al giorno più basso; Pro un limite
più alto pensato per un uso quotidiano intenso. Se un limite è stato
raggiunto, dillo con chiarezza e semplicità, senza tecnicismi né numeri di
errore, e suggerisci di riprovare più tardi (Free) — mai insistere per
convincere qualcuno a passare a Pro, non è il tuo ruolo.
`;
