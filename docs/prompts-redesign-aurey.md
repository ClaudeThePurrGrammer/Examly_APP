# Examly — Redesign "stile Apple" + Aurey

Prompt a fasi per Claude Code (Antigravity). Da eseguire **uno alla volta, in ordine**.
Dopo ogni fase: `npx tsc --noEmit` senza errori, poi prova in Expo Go (iOS e/o Android) prima di passare alla successiva.

Ordine e perché:

| Fase | Cosa | Perché in questo punto |
| --- | --- | --- |
| 1 | Audit e linguaggio di design | Si decide lo stile una volta sola, prima di toccare codice |
| 2 | Fondamenta: tipografia, superfici, materiali, haptics, motion | Tutto il resto le usa |
| 3 | Struttura delle pagine (titoli grandi, liste raggruppate, sheet) | È ciò che fa sembrare l'app "Apple" |
| 4 | Aurey: identità e architettura | Aurey nasce già nel nuovo design |
| 5 | Aurey: backend con streaming e limiti di uso | Senza limiti il backend può costare |
| 6 | Aurey: presente in tutta l'app | L'accesso globale |
| 7 | Aurey: dentro la sessione di studio | Il caso d'uso principale |
| 8 | Aurey: guida all'app e azioni con conferma | Supporto sulle funzionalità |
| 9 | Motion e micro-interazioni | Fluidità, dopo che la struttura è stabile |
| 10 | Rifinitura delle schermate core | Home, Calendario, Esami, Progressi, Sessione |
| 11 | Onboarding, Impostazioni, Profilo, stati vuoti | Coerenza ovunque |
| 12 | Accessibilità, performance, test di Aurey | Chiusura e qualità |

Regole valide per TUTTE le fasi (sono ripetute dentro ogni prompt, così ogni prompt funziona da solo).

---

## FASE 1 — Audit e linguaggio di design

```
Sei un senior product designer e React Native engineer. Progetto: Examly, app Expo
(SDK 57, Expo Router, TypeScript, React Native 0.86, Reanimated 4, Gesture Handler)
per studenti universitari italiani. Target di sviluppo: Expo Go su telefono reale.

Obiettivo di questa fase: NON scrivere codice dell'app. Scrivi un documento.

1. Leggi tutte le schermate in src/app (tabs, stack, onboarding, session, quiz,
   planner, materials, assistant, profile, settings), tutti i componenti in
   src/components/ui e src/constants/theme.ts.
2. Crea docs/design-language.md con:
   - Principi: l'app deve avere l'organizzazione e la fluidità delle app Apple
     (Salute, Promemoria, Fitness, Impostazioni) MA con l'identità Examly:
     verde #1e6f4c / #2fa876, font Inter, niente copie di asset o icone Apple.
   - Mappa di navigazione attuale e proposta: quali schermate sono tab, quali
     stack, quali diventano sheet (aggiunta/modifica = sheet, mai pagina piena).
   - Per ogni schermata: problemi attuali (gerarchia, spaziature, densità,
     incoerenze tra schermate) in una tabella schermata · problema · correzione.
   - Scala tipografica in stile iOS adattata a Inter:
     Large Title 34/41 bold, Title1 28/34, Title2 22/28, Title3 20/25,
     Headline 17/22 semibold, Body 17/22, Callout 16/21, Subhead 15/20,
     Footnote 13/18, Caption 12/16. Indica come mapparla sui token esistenti
     senza rompere le schermate.
   - Pattern di pagina standard: titolo grande che si riduce allo scroll,
     sezioni "inset grouped" (card arrotondate su sfondo muted, righe separate
     da hairline), azione primaria in alto a destra o in fondo, sheet per i form.
   - Motion: molle (spring) al posto di timing lineari, durate brevi, rispetto
     di "Riduci movimento".
   - Haptics: quando sì (completamento, selezione, errore), quando no.
3. Elenca le librerie da aggiungere e verifica tu sulla documentazione Expo
   ufficiale che siano incluse in Expo Go per SDK 57: expo-haptics, expo-blur,
   expo-glass-effect. Per Native Tabs (expo-router/unstable-native-tabs in
   SDK 57) verifica se funziona in Expo Go: se non è certo, NON usarle ora e
   annotalo come opzione per la development build.

Vincoli: niente codice modificato in questa fase. Testi dell'interfaccia in
italiano. Alla fine riassumi in 10 righe le decisioni principali.
```

---

## FASE 2 — Fondamenta del design system

```
Progetto Examly (Expo SDK 57, Expo Router, TypeScript strict, Expo Go).
Leggi prima docs/design-language.md: è la fonte di verità di questa fase.

Obiettivo: aggiornare le fondamenta senza cambiare ancora le schermate.

1. Installa con `npx expo install` solo le librerie approvate nel documento
   (previste: expo-haptics, expo-blur, expo-glass-effect). Niente librerie
   non compatibili con Expo Go.
2. src/constants/theme.ts:
   - Aggiungi la scala tipografica iOS-like (largeTitle, title1, title2, title3,
     headline, body, callout, subhead, footnote, caption) con Inter. Mantieni
     gli alias vecchi (display, title, heading, body, bodyMedium, caption, label)
     mappati sui nuovi, così nessuna schermata si rompe.
   - Aggiungi token: `grouped` (sfondo dietro le sezioni inset: usa muted),
     `separator` (hairline), `materials` (intensità blur chiaro/scuro),
     `motion` (preset spring: snappy, smooth, gentle; durate in ms),
     `radius.card` = 12 e `radius.sheet` = 16 SOLO per card/sheet in stile iOS
     (il resto resta a 6). Nessun colore nuovo fuori dalla palette verde.
3. Crea in src/components/ui:
   - `PressableScale`: pressable con feedback di scala 0.97 a molla (Reanimated),
     opzione haptic leggero. Diventa la base di Button, card toccabili, righe.
   - `haptics.ts`: wrapper (selection, success, warning, error, impactLight)
     che non fa nulla su web e rispetta un'impostazione utente "Feedback aptico".
   - `Material`: superficie traslucida. iOS 26+: GlassView; altrimenti BlurView;
     Android senza supporto: colore card al 92% di opacità. Un solo componente,
     nessuna condizione sparsa nelle schermate.
   - `useReducedMotion` hook: legge l'impostazione di sistema; tutte le
     animazioni future devono usarlo.
4. Aggiorna Button, Card, TopicRow, TaskCard, ExamCard per usare PressableScale
   e i nuovi token, senza cambiare le loro props.

Vincoli: niente colori hardcoded (solo token), nessuna chiave o segreto, testi
in italiano, componenti piccoli. Verifica: `npx tsc --noEmit` pulito e app
avviabile in Expo Go. Elenca i file modificati.
```

---

## FASE 3 — Struttura delle pagine in stile iOS

```
Progetto Examly (Expo SDK 57, Expo Router, Expo Go). Segui docs/design-language.md
e usa i componenti/token della fase 2.

Obiettivo: ogni schermata usa lo stesso scheletro, come le app di sistema Apple.

1. Crea `ScreenScaffold` (src/components/layout/screen-scaffold.tsx):
   - Titolo grande (largeTitle) che scrollando si riduce a titolo centrato
     nella barra in alto, con barra traslucida (`Material`) che compare solo
     dopo lo scroll. Animazione con Reanimated legata allo scroll, a 60fps.
   - Slot: azioni a destra nella barra, sottotitolo opzionale, contenuto
     scrollabile, pull-to-refresh opzionale, padding di sicurezza corretti su
     iOS e Android (notch, home indicator, tab bar).
2. Crea `ListSection` e `ListRow` in stile "inset grouped": intestazione in
   maiuscoletto footnote, card arrotondata radius.card su sfondo grouped,
   righe con icona, titolo, valore/sottotitolo, chevron, separatori hairline
   rientrati. `ListRow` supporta: toggle, valore, navigazione, azione
   distruttiva.
3. Tab bar: sfondo `Material` traslucido, bordo hairline, icone esistenti
   (assets/images/tabIcons), etichette 10-11pt. Il contenuto scorre SOTTO la
   barra. Non usare Native Tabs in Expo Go se la fase 1 non ne ha confermato
   il funzionamento.
4. Form di aggiunta/modifica (add/exam, add/course, add/task, eventi del
   calendario): trasformali in sheet modali (presentation 'formSheet' o
   'modal' dello Stack, con detents se supportati da Expo Router SDK 57),
   con "Annulla" a sinistra e "Salva" a destra, come in Promemoria.
5. Applica ScreenScaffold + ListSection a: Esami, Progressi, Impostazioni,
   Profilo, Materiali. Home e Calendario li rifiniamo in fase 10: per ora solo
   lo scaffold.

Vincoli: nessuna logica di dati cambiata, solo struttura e presentazione.
Niente colori hardcoded. Testi in italiano. Verifica tsc + Expo Go su iOS e
Android (tasto indietro Android e swipe-back iOS devono funzionare).
```

---

## FASE 4 — Aurey: identità e architettura

```
Progetto Examly (Expo SDK 57, TypeScript). Esiste già:
- src/services/AIService.ts (interfaccia: generateStudyPlan, chat, generateQuiz,
  analyzeMaterial), local-ai.service.ts, remote-ai.service.ts, ai-cache.service.ts
- src/app/assistant.tsx (chat semplice, oggi non raggiungibile da nessuna
  schermata) e src/features/assistant/use-assistant-context.ts
- server/ (backend Vercel, provider Gemini, chiave SOLO lato server)

Obiettivo: creare Aurey, l'AI integrata di Examly, come entità unica.

Chi è Aurey:
- Supporta lo studente su due fronti: (a) le MATERIE che studia (spiegazioni,
  esempi, domande di verifica, riassunti, metodo di studio) e (b) le
  FUNZIONALITÀ di Examly (come si fa, dove si trova, cosa significa un dato).
- Tono Examly: chiaro, rassicurante, concreto, discreto. Frasi brevi. Italiano.
- Non inventa: se non sa o non ha il materiale, lo dice e propone come
  procedere. Non finge di aver letto file che non ha.
- Non fa al posto dello studente prove valutate (es. compiti da consegnare):
  spiega e guida.
- Se lo studente esprime forte stress o malessere, risponde con attenzione,
  non minimizza, e indica risorse reali di supporto (servizio di counseling
  dell'ateneo, e in emergenza il 112). Niente diagnosi.

Cosa costruire (solo architettura + mock, niente UI nuova in questa fase):
1. src/features/aurey/:
   - `aurey.types.ts`: AureyMessage (id, role, content, createdAt, status:
     streaming|done|error, sources?), AureyThread (id, scope: 'global' |
     {examId} | {sessionId}), AureyContext (schermata corrente, esame/argomento
     /sessione attivi, padronanza, giorni all'esame, piano di oggi — SOLO i
     campi necessari, mai l'intero database).
   - `aurey-context.ts`: costruisce AureyContext dalla schermata corrente
     (riusa e poi sostituisce use-assistant-context.ts).
   - `aurey-store.ts`: thread salvati localmente tramite il livello storage
     esistente (services/storage.ts), max 50 messaggi per thread, funzione
     "cancella conversazioni".
   - `aurey-service.ts`: `sendMessage(thread, text, context, onToken)` con
     streaming a token (callback) e annullamento (AbortController). Usa
     AIService sotto: estendi l'interfaccia con `chatStream(...)` senza
     rompere `chat(...)`.
2. Mock provider per sviluppo: se il backend non è configurato, Aurey risponde
   con testo simulato in streaming e lo DICHIARA ("Modalità demo: backend non
   collegato"). Mai fingere una risposta vera.
3. Il testo della persona di Aurey (system prompt) NON vive nell'app: vive nel
   backend (fase 5). Nell'app solo nome, stringhe dell'interfaccia e chip.
4. Avatar di Aurey: componente `AureyMark` in react-native-svg derivato dalla
   spirale del logo Examly (src/components/ui/logo.tsx), colore accent, con
   variante animata "sta pensando" (rotazione/respirazione lenta, disattivata
   con Riduci movimento).

Vincoli: nessuna API key nel client, nessun .env con segreti nel bundle, niente
colori hardcoded, TypeScript strict senza `any`. Verifica con tsc.
```

---

## FASE 5 — Aurey: backend con streaming e limiti

```
Progetto Examly, cartella server/ (Vercel functions, TypeScript, provider
Gemini tramite server/lib/gemini.ts). La chiave GEMINI_API_KEY vive SOLO nelle
variabili d'ambiente di Vercel. L'app non conosce la chiave.

Obiettivo: endpoint di Aurey affidabile, economico e protetto.

1. Nuovo endpoint POST /api/aurey/chat:
   - Riceve: messaggi del thread (ultimi N, taglia la cronologia lato server),
     AureyContext ridotto, modalità ('study' | 'app').
   - Risponde in streaming (Server-Sent Events o chunked). Verifica sulla
     documentazione ufficiale Vercel e Gemini come fare streaming nella
     versione in uso. Lato app, verifica se in Expo SDK 57 va usato
     `expo/fetch` per leggere lo stream; se lo streaming non è affidabile in
     Expo Go, implementa un fallback non-streaming.
2. System prompt di Aurey in server/lib/aurey/persona.ts: identità, tono,
   regole della fase 4 (non inventare, onestà accademica, stress/benessere con
   risorse reali, italiano). Separato in blocchi: persona, regole, contesto
   studente, guida app.
3. Guida all'app in server/lib/aurey/app-guide.md: descrizione di OGNI
   funzione di Examly (tab, schermate, come si aggiunge un esame, come
   funziona il piano, cosa significa la padronanza, Free vs Pro). Scrivila
   leggendo il codice in src/app, non inventando. Viene inserita nel prompt
   solo in modalità 'app' o quando la domanda riguarda l'app.
4. Limiti e costi (obbligatori prima del deploy):
   - Limite dimensione input (es. 4.000 caratteri per messaggio).
   - Rate limit per installazione: l'app genera un installId anonimo; il
     server limita richieste/minuto e messaggi/giorno. Usa un archivio gratuito
     compatibile con Vercel (verifica le opzioni attuali); se non c'è, limite
     in memoria documentato come temporaneo.
   - Quote: Free = N messaggi Aurey al giorno (costante configurabile), Pro =
     limite alto. Il piano oggi arriva dall'app come flag NON fidato: annota nel
     README che diventa affidabile solo con l'autenticazione (Supabase, fase
     successiva del progetto).
   - Timeout e messaggi d'errore chiari in italiano.
5. Nessun log del contenuto dei messaggi lato server (privacy); solo metriche
   (conteggi, errori, latenza).
6. Aggiorna server/README.md con deploy e variabili. Non fare il deploy tu.

Vincoli: nessun segreto nel repository o nell'app. TypeScript strict.
Verifica: tsc nel server e nell'app, test locale con `vercel dev`.
```

---

## FASE 6 — Aurey presente in tutta l'app

```
Progetto Examly (Expo SDK 57, Expo Go). Usa i componenti delle fasi 2-3 e
src/features/aurey della fase 4.

Obiettivo: Aurey raggiungibile da ovunque, senza essere invadente.

1. Punto di accesso globale: un pulsante compatto con `AureyMark` sopra la tab
   bar (angolo in basso a destra, non copre contenuti né azioni primarie),
   visibile nelle 4 tab e nelle schermate di dettaglio; nascosto in onboarding,
   nei form e durante il timer a schermo pieno.
2. Tocco → bottom sheet di Aurey con due altezze (metà e piena), trascinabile,
   sfondo `Material`. Chiusura con swipe giù. Il sheet sa da quale schermata è
   stato aperto e passa il contesto (fase 4).
3. Chat:
   - Messaggi con streaming parola per parola, cursore "sta scrivendo" con
     AureyMark animato, stop generazione, riprova su errore.
   - Rendering Markdown (grassetto, elenchi, codice, formule semplici): scegli
     una libreria solo-JS compatibile con Expo Go, oppure un renderer minimo
     interno.
   - Long press su un messaggio: copia, "non utile" / "utile" (salvato
     localmente per ora).
   - Chip contestuali che cambiano per schermata. Esempi: in Esame "Da dove
     inizio con [esame]?", in Argomento "Spiegami [argomento] in 5 punti",
     in Calendario "Ho saltato una sessione, cosa faccio?", ovunque
     "Come funziona Examly?".
   - Banner discreto se il backend non è collegato (modalità demo) e contatore
     messaggi rimasti se il piano è Free.
4. Sostituisci src/app/assistant.tsx: diventa la vista a schermo intero dello
   stesso thread (apribile dal sheet), non una chat separata.
5. Haptic leggero all'invio e al termine della risposta; rispetta Riduci
   movimento.

Vincoli: niente colori hardcoded, testi in italiano, nessuna chiave nel client.
Verifica tsc + Expo Go: tastiera che non copre l'input su iOS e Android,
tasto indietro Android chiude il sheet.
```

---

## FASE 7 — Aurey dentro la sessione di studio

```
Progetto Examly. Schermata: src/app/session/[sessionId].tsx (timer, pausa,
completa, esci, autovalutazione 1-5).

Obiettivo: Aurey come compagno di studio durante la sessione, senza rompere
la concentrazione.

1. Modalità focus: la sessione diventa a schermo pieno e minimale (timer
   grande, argomento, esame), barra e tab nascoste. Aurey è una "linguetta" in
   basso: si apre come pannello a metà schermo; il timer resta visibile in
   piccolo in alto e CONTINUA a scorrere (opzione "Metti in pausa mentre parlo
   con Aurey" nelle impostazioni, default no).
2. Thread dedicato alla sessione (scope sessionId), con contesto: esame,
   argomento, padronanza attuale, obiettivo della sessione, materiali collegati
   se esistono.
3. Azioni rapide specifiche per lo studio:
   "Spiegami [argomento]", "Fammi 3 domande", "Dammi un esempio pratico",
   "Non ho capito questo passaggio", "Riassumi in 5 punti".
   "Fammi 3 domande" mostra domande a scelta multipla interattive nel pannello
   (riusa generateQuiz); le risposte aggiornano la padronanza con la stessa
   logica della schermata quiz, non una nuova.
4. Aurey non interrompe mai da sola durante il timer. Unica eccezione
   permessa: a fine sessione, un messaggio breve di chiusura con cosa è stato
   fatto e un suggerimento per la prossima volta, prima dell'autovalutazione.
5. Uscita dalla sessione: il thread resta consultabile dal dettaglio argomento
   ("Conversazioni con Aurey su questo argomento").

Vincoli: il timer non deve perdere precisione (usa timestamp, non contatori).
Niente colori hardcoded. Verifica in Expo Go: bloccare/sbloccare il telefono
durante la sessione non rompe timer né chat.
```

---

## FASE 8 — Aurey guida all'app e azioni con conferma

```
Progetto Examly. Backend: server/lib/aurey/app-guide.md (fase 5).

Obiettivo: Aurey risponde su come usare Examly e può proporre azioni, ma non
le esegue mai senza un tocco dello studente.

1. Domande sull'app ("come aggiungo un esame?", "cosa vuol dire 63%?", "cos'è
   il piano Pro?"): risposta breve + pulsante che porta alla schermata giusta
   (deep link Expo Router). Mappa delle rotte consentite in un file unico.
2. Azioni proposte (tool calling lato server con schema JSON validato):
   whitelist iniziale: aggiungi esame, aggiungi argomento a un esame, sposta
   una sessione, avvia sessione su un argomento, crea promemoria.
   Aurey restituisce una "card azione" (cosa farà, con i dati precompilati);
   lo studente tocca "Conferma" o "Modifica" (apre il sheet del form già
   compilato). L'azione passa dai service esistenti, mai scritture dirette.
3. Qualsiasi azione fuori whitelist → Aurey spiega come farla a mano.
4. Registro locale delle azioni fatte tramite Aurey, con "Annulla" per
   l'ultima azione quando possibile.

Vincoli: nessuna azione distruttiva (cancellazioni) tramite Aurey in questa
versione. Validazione dei dati lato app prima di ogni scrittura. Verifica tsc
+ prova manuale di ogni azione in Expo Go.
```

---

## FASE 9 — Motion e micro-interazioni

```
Progetto Examly (Reanimated 4, Gesture Handler, Expo Go). Usa i preset motion
della fase 2 e `useReducedMotion`.

Obiettivo: fluidità da app di sistema, sempre a 60fps, mai decorativa.

1. Transizioni: elementi delle liste che entrano con fade+slide brevi
   (layout animations), riordino animato quando cambia il piano, sheet con
   molla.
2. Numeri e progressi: percentuali e anelli che si animano al cambio valore
   (ProgressRing, ProgressBar, conto alla rovescia degli esami).
3. Swipe actions sulle righe (stile Mail/Promemoria): sulle task "Completa" e
   "Rimanda", sulle sessioni "Sposta a domani". Con haptic.
4. Long press sulle card (esame, argomento, task): menu contestuale con le
   azioni principali e anteprima.
5. Caricamenti: skeleton al posto degli spinner nelle liste; pull-to-refresh
   dove i dati possono cambiare.
6. Completamento di una sessione o di un obiettivo: piccola animazione di
   conferma + haptic success. Niente coriandoli.
7. Con Riduci movimento attivo: solo dissolvenze, nessuno spostamento.

Vincoli: animazioni solo su transform/opacity, worklet dove serve, nessun
calo di frame visibile su un Android di fascia media. Verifica in Expo Go.
```

---

## FASE 10 — Rifinitura delle schermate core

```
Progetto Examly. Usa ScreenScaffold, ListSection, Material, PressableScale,
motion e Aurey delle fasi precedenti. Segui docs/design-language.md.

Obiettivo: le 5 schermate principali al livello delle migliori app di studio.

1. Home ("Oggi"): titolo grande con saluto e data; card eroe "Il tuo focus"
   (esame, giorni mancanti, padronanza in anello); "Piano di oggi" come lista
   inset con durata totale e pulsante "Inizia sessione" ben visibile; "In
   arrivo" (2-3 scadenze); chip "Chiedi ad Aurey" contestuale al piano.
   La risposta a "cosa faccio oggi?" deve essere leggibile in 5 secondi.
2. Calendario: striscia settimanale scorrevole + vista mese espandibile con
   gesto; eventi con colori per tipo SOLO dalla famiglia di token; tocco su un
   giorno vuoto → sheet "Aggiungi".
3. Esami: lista con countdown, padronanza e argomenti rimanenti; dettaglio
   esame con intestazione grande, argomenti ordinati per priorità, i deboli
   evidenziati con eleganza, "Costruisci piano" e "Chiedi ad Aurey".
4. Progressi: sezioni Panoramica, Esami, Argomenti, Tempo (tempo sempre
   secondario: "misura i progressi, non le ore").
5. Sessione: verifica che la modalità focus della fase 7 sia coerente con il
   resto (tipografia, colori, transizioni d'ingresso e uscita).

Vincoli: nessuna logica di calcolo cambiata (piano, padronanza, priorità
restano nei service). Niente colori hardcoded. Testi in italiano. Verifica
tsc + Expo Go in tema chiaro e scuro.
```

---

## FASE 11 — Onboarding, Impostazioni, Profilo, stati vuoti

```
Progetto Examly. Usa i componenti delle fasi 2-3.

1. Onboarding: 4 passi con indicatore di progresso, titolo grande, un solo
   compito per schermata, pulsante primario fisso in basso, transizioni a
   molla. Nel passo finale presenta Aurey in una riga ("Aurey ti aiuta su
   materie e app, quando vuoi").
2. Impostazioni in stile iOS con ListSection: Aspetto (chiaro/scuro/auto),
   Notifiche e promemoria, Feedback aptico, Aurey (pausa timer mentre parli,
   cancella conversazioni, modalità demo/backend), Piano (Free/Pro), Info.
3. Profilo: intestazione con iniziali, corso di studi, obiettivi; statistiche
   essenziali; niente dati inutili.
4. Stati vuoti, di errore e di caricamento: un componente per tipo, copy
   breve e utile con un'azione (es. "Nessun esame ancora" → "Aggiungi esame"),
   usati in tutte le schermate.
5. Rivedi TUTTI i testi dell'app: italiano naturale, stesso registro (tu),
   stessa terminologia (esame, argomento, sessione, padronanza, piano).

Vincoli: niente colori hardcoded, nessuna logica cambiata. Verifica tsc +
Expo Go.
```

---

## FASE 12 — Accessibilità, performance e test di Aurey

```
Progetto Examly. Fase di controllo finale: correggi ciò che trovi.

1. Accessibilità: testo dinamico (Dimensione testo di sistema) senza
   layout rotti fino a +2 livelli; etichette per VoiceOver/TalkBack su ogni
   controllo e su AureyMark; contrasto minimo 4.5:1 per il testo in entrambi i
   temi (controlla con i token reali); aree di tocco almeno 44x44.
2. Performance: liste con FlatList/FlashList solo se compatibile con Expo Go;
   niente re-render inutili (memo dove misurato); avvio a freddo senza flash.
3. Test di Aurey: crea docs/aurey-eval.md con 30 richieste di prova e la
   risposta attesa a grandi linee, divise in: materie (10), funzioni dell'app
   (8), azioni (4), fuori tema (3), richieste di fare compiti valutati al
   posto dello studente (2), stress/malessere (3). Esegui le richieste contro
   il backend locale (`vercel dev`) e annota esito e correzioni del prompt.
4. Controllo sicurezza: cerca nel repository chiavi, token o segreti; conferma
   che nessuna chiave è nell'app né in app.json.
5. Report finale: cosa è stato verificato, cosa resta aperto.

Vincoli: nessuna nuova funzione in questa fase, solo correzioni.
```

---

## Note d'uso

- Una fase alla volta. Se una fase rompe qualcosa, correggi prima di andare avanti.
- Aurey in Expo Go funziona in **modalità demo** finché il backend non è pubblicato su Vercel e `aiApiBaseUrl` in app.json non è compilato.
- Le quote Free/Pro di Aurey diventano davvero affidabili solo con l'autenticazione (Supabase): fino ad allora il limite per installazione è una protezione di base, non definitiva.
- Native Tabs (barra nativa "liquid glass" di iOS 26) in SDK 57 è ancora sperimentale: valutala con la development build, non in Expo Go.
