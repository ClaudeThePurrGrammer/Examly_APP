# Examly — contesto del progetto

> Memoria di lavoro del progetto: decisioni, architettura, regole e attività aperte raccolte nelle
> sessioni con Claude. Serve a non perdere informazioni quando il progetto cresce. Fa parte del grafo di
> conoscenza in `graphify-out/`; il § 12 spiega come aggiornarlo.
>
> Aggiornato al **27 novembre 2026**. Fonti: le richieste di Claudio nelle sessioni, il codice del
> repository letto il 27/11/2026, il database Supabase (consultato in sola lettura il 27/11/2026) e il
> pitch `docs/Examly-pitch-v2.pptx`.

**Etichette.** Una riga senza etichetta è verificata nel codice, nei test o nel database alla data qui
sopra, oppure è una decisione detta da Claudio. `[Da provare]` vuol dire che il codice è scritto ma non è
ancora stato provato sul telefono. `[Inference]` è una deduzione non verificata direttamente.
`[Unverified]` vuol dire non controllato. Le date sono quelle in cui una decisione è stata presa.

**Attenzione:** alcune parti di questo file non sono verificate. Sono segnate riga per riga.

---

## 1. Il prodotto

- **Cos'è.** Examly è un assistente di studio per studenti universitari italiani. Mette insieme esami,
  programma, materiali, scadenze, tempo disponibile e obiettivi, e ne ricava un piano d'azione per
  la giornata ("Cosa devo fare oggi?").
- **Missione.** Togliere allo studente il peso di decidere da dove iniziare. La confusione dello studio
  diventa una serie di azioni chiare e sostenibili.
- **Tono del brand.** Chiaro, rassicurante, concreto, discreto. Interfaccia tutta in italiano.
- **Aurey.** È l'assistente AI integrata. Aiuta sulle materie e sulle funzioni dell'app, ed è presente
  anche durante la sessione di studio.
- **MVP.**
  - Onboarding: corso, esami, date, tempo disponibile, obiettivo di voto e preparazione.
  - Dashboard "Cosa devo fare oggi?".
  - Gestione di esami, argomenti ed esercizi.
  - Completamento delle attività, con ricalcolo del piano.
- **Roadmap dichiarata.**
  - Prima: quiz per argomento, ripasso programmato, pianificatore adattivo, prezzi Free e Pro.
  - Più avanti: upload di PDF e PPT con estrazione degli argomenti; flashcard, domande ed esercizi
    generati; statistiche di padronanza per argomento; uno spazio di studio condiviso.
- **Concorrente di riferimento: MyStudyLife.** Dati del pitch, consultati il 16/11/2026:
  - è un planner in inglese per lezioni, compiti, esami e voti, con il coach AI Scout;
  - MSL+ costa $6,99 al mese o $39,99 all'anno (USA);
  - il piano free è limitato a 5 attività alla volta.
- **Posizionamento (pitch).** Examly è in italiano, pianifica sugli argomenti del programma d'esame e
  ha un piano verificabile.
- **Obiettivo.** Pubblicare l'app sugli store e incassare dagli abbonamenti Pro.
- **Expo Go.** Claudio non ha né un Mac né un account Apple Developer (novembre 2026). Vuole pagare
  solo quando l'app è finita, quindi si lavora in **Expo Go**, senza development build.
- **Design.**
  - Riferimento: stile Apple, moderno e fluido.
  - Dal 21/10/2026 la UI si ispira fortemente a Opal. La Home ha una scena a tutto schermo con
    piedistallo e oggetto centrale. L'oggetto è il logo di Examly (libro aperto e spirale aurea), e la
    spirale fa da barra di avanzamento dei primi 3 esami prioritari.
  - Tab bar con icone al posto delle scritte.
  - Palette: il verde come simbolo di maturità, con forte contrasto su sfondo chiaro. In
    `src/constants/theme.ts` il testo è `#10201a` e l'accento `#1e6f4c`.

### Piani Free e Pro

|                   | Free                                         | Pro                                          |
| ----------------- | -------------------------------------------- | -------------------------------------------- |
| Prezzo proposto   | 0 €                                          | 4,99 € al mese · 35,99 € all'anno            |
| Esami             | 3 in tutto (contano anche quelli poi rimossi) | illimitati                                   |
| Messaggi ad Aurey | 30 al giorno                                 | 100 al giorno                                |
| Modello migliore  | —                                            | 5 risposte al giorno (pitch); Claude più avanti (task #70) |
| Analisi materiali | base                                         | estesa                                       |

- I pagamenti nell'app non sono ancora attivi.
- Restano nel piano Free:
  - la riprogrammazione delle sessioni saltate;
  - lo spazio di studio condiviso, che si amplia solo tramite inviti.
- Il libretto con voti e media è un'aggiunta fuori dal core.
- **Login sempre obbligatorio**, sia Free sia Pro (decisione di ottobre 2026):
  - Supabase Auth con Google, Apple ed email (con verifica);
  - i dati locali già presenti vengono migrati sull'account;
  - "Cancella dati" in Impostazioni diventa il logout. [Unverified] Non so se è già fatto nel codice.
- **Sessione di studio.** Due modi: una sessione guidata con appunti generati, precisi e dettagliati
  (in PDF), oppure da soli con un timer che suona alla scadenza.
- **Planner.** Lo studente può descrivere a parole il piano che vuole, e Aurey lo genera.
- **Materiali.**
  - Per ogni esame c'è una pagina per il programma del corso e una per il materiale didattico.
  - Ogni formato viene convertito in Markdown (`.md`) per l'AI.
  - Formati scelti per la v1 il 29/10/2026: PDF, foto, Word, PowerPoint, testo e link.

## 2. Team e pitch

- Examly è nata come progetto per il corso **Progettazione Interazione con l'Utente**.
- **Team:**
  - Andriani Claudio (founder);
  - co-founder: Andriani Chiara, Azzollini Vito, Campi Mattia.
- **Questionario agli studenti.** 31 risposte, raccolte dal 28 al 30 ottobre 2026. È un campione
  piccolo e non rappresentativo: serve a orientare il design.
  - Strumenti usati: fogli e appunti 21 su 31, calendario del telefono 10, agenda di carta 8, chat di
    gruppo 7, app di studio 5.
  - 13 su 31, nell'ultimo mese, non hanno mai studiato con un piano scritto.
  - 26 su 31 (84%) capiscono di essere indietro a meno di due settimane dall'esame; 13 di loro a meno
    di una.
  - Il 58% si sentiva pronto prima dell'ultimo esame.
  - Cosa vorrebbero trovare subito: argomenti da rivedere 22 su 31, quando iniziare 20, argomenti già
    coperti 19.
  - La funzione più scelta è un piano che si riorganizza (12 su 31).
- **Dati di contesto nel pitch:**
  - 2,05 milioni di iscritti nel 2024/25 (ANVUR, Rapporto 2026);
  - il 60,4% dei laureati del 2025 ha finito in corso (AlmaLaurea, XXVIII Rapporto);
  - il 26,4% degli iscritti alle triennali del 2018/19 ha lasciato entro sei anni (ANVUR).
- **Deck.** `docs/Examly-pitch-v2.pptx`: 14 slide, circa 5 minuti, con il discorso nelle note.
  È stata costruita anche una v3 (task #56). [Unverified] Non so dove sia salvata: nel repository c'è
  solo la v2.
- **Punti del pitch v2 superati dalle decisioni di fine novembre** [Inference]:
  - Slide 8 e 10 dicono che il piano lo calcola un algoritmo deterministico e che l'AI "non decide
    priorità né durate". Questo contrasta con l'«AI di servizio» confermata il 26/11 (§ 5).
  - La roadmap della slide 12 contiene "AI sul telefono" e "Scegli la tua AI": entrambe sono state
    abbandonate (§ 5).
  - Il task #71 chiede di aggiornare il discorso di Vito, slide 9 e 11. [Unverified] Non so se quei
    numeri si riferiscono alla v2 o alla v3.

## 3. Stack, comandi e ambiente

### Stack

- **App.**
  - Expo SDK 58 (`expo ~58.0.20`), React Native 0.88, TypeScript.
  - expo-router con route tipizzate (`as Href`), Reanimated 4.7.1, react-native-svg.
  - Regole lint del React Compiler; test con jest-expo.
  - Gira in **Expo Go**: niente moduli nativi che Expo Go non include.
- **Backend.** Funzioni Vercel in `server/`. Il progetto è `aureyai.vercel.app`, indirizzo preso da
  `app.json` → `extra.aiApiBaseUrl`. Test con node:test via tsx (`cd server && npm test`).
- **Database e autenticazione.** Supabase, progetto "Examly", regione eu-west-1.
- **Servizi PM2.** Porta 8081: Expo (Metro + web). Porta 3000: `vercel dev` per `server/`.

### Comandi

- **Formattazione.** Non c'è un `.prettierrc`. Usa sempre:
  `npx prettier --single-quote --print-width 110 --bracket-same-line --trailing-comma all --arrow-parens always --write <file>`
- **Test del server.** 75 su 75 superati dopo il passaggio a OpenRouter (novembre 2026, eseguiti su una
  copia del progetto).
- **`npx tsc --noEmit` nell'app.** 15 errori di tipi di React Native 0.88, tutti in 5 file:
  `form-sheet-scaffold`, `aurey-chat-view`, `onboarding-ui`, `theme-context`, `use-keyboard-overlap`.
  CLAUDE.md dice ancora "0 errori".
- **`npx expo lint`.** CLAUDE.md riporta 28 errori preesistenti. [Unverified] Non li ho ricontati:
  ESLint va in timeout quando lo lancio sul PC.

### Ambiente di lavoro di Claude

Utile per le prossime sessioni:

- Il progetto sta sul PC Windows di Claudio. Claude ci arriva da una shell Linux lenta: al massimo
  circa 170 secondi per comando, e il collegamento cade spesso.
- `node_modules` è installato per Windows. Dalla shell Linux **mai** `npm install` o
  `npx expo install` nel progetto. I test del server si lanciano su una copia del progetto, con `npm ci`.
- jest-expo ed ESLint superano il limite di tempo della shell: vanno lanciati da Windows.
- Git in sola lettura con `git --no-optional-locks`: un `git status` normale può lasciare
  `.git/index.lock`.

## 4. Architettura AI (dal 26/11/2026)

Tutte le funzioni AI passano dal **server di Examly**, che chiama **OpenRouter** con l'account di ogni
studente e usa solo modelli gratuiti. Gemini non si usa più.

### 4.1 Flusso

1. Lo studente apre **Impostazioni → AI gratuita** (`src/app/ai-gratuita.tsx`) e tocca
   «Collega OpenRouter».
2. L'app crea una coppia PKCE: un verifier di 32 byte casuali e la sua challenge S256.
3. L'app apre `https://openrouter.ai/auth` senza `callback_url`. OpenRouter mostra un codice sulla
   pagina, valido 10 minuti e usabile una volta sola.
4. Lo studente incolla il codice nell'app. L'app lo scambia con
   `POST https://openrouter.ai/api/v1/auth/keys` e riceve la chiave dello studente.
5. La chiave sta solo nel SecureStore del telefono (`examly.openrouter.key`).
   - In «AI gratuita» si vede mascherata, con le richieste gratuite rimaste oggi
     (`GET /api/v1/key` → `data.free_model_daily_requests`).
   - «Scollega» la cancella.
6. Ogni richiesta AI va al server di Examly con l'header `X-OpenRouter-Key`, oltre al token Supabase.
   Il server:
   - controlla il formato della chiave (`/^sk-or-[A-Za-z0-9_-]{16,200}$/`);
   - non salva e non registra la chiave;
   - chiama OpenRouter.
7. Il server usa **solo modelli gratuiti**:
   - quelli in `OPENROUTER_FREE_MODELS` (id `:free` separati da virgola; scarta quelli non gratuiti);
   - in coda, sempre, `openrouter/free`.

- Il collegamento (pairing) è stato provato su iPhone con Expo Go: funziona (26/11/2026).
- [Da provare] Tutte le funzioni AI che passano dal server. La versione del server con OpenRouter non è
  ancora pubblicata su Vercel (task #69 e #77).

### 4.2 Endpoint del server

| Endpoint                        | Cosa fa                               | Timeout del modello |
| ------------------------------- | ------------------------------------- | ------------------- |
| `POST /api/aurey/chat`          | chat di Aurey, in streaming SSE, con gli strumenti (azioni nell'app) | 45 s (`AUREY_AI_TIMEOUT_MS`) |
| `POST /api/ai/chat`             | chat semplice                         | 45 s                |
| `POST /api/ai/plan`             | testo del piano di studio             | 50 s                |
| `POST /api/ai/quiz`             | quiz per argomento (output strutturato) | 50 s              |
| `POST /api/ai/analyze-material` | analisi del materiale                 | 50 s                |
| `POST /api/ai/syllabus`         | programma del corso → argomenti       | 50 s                |
| `POST /api/ai/convert-material` | file o link → Markdown                | 55 s                |

- Tutte e 7 le funzioni hanno `maxDuration: 60` in `server/vercel.json`.
- Nella chat di Aurey l'intestazione 200 parte solo con il primo pezzo di testo. Così un errore che
  arriva prima (chiave non valida, limite del giorno) arriva all'app come JSON normale, con il suo
  codice HTTP. Un errore a metà dello stream arriva come frame `{error, code}`.
- Formati accettati da `convert-material`:
  - PDF;
  - immagini PNG, JPEG, WEBP e GIF;
  - Word (`.docx`) e PowerPoint (`.pptx`): il server ne estrae il testo da solo;
  - testo;
  - link a una pagina pubblica `https` (niente link a video, per ora).
  - Fino a circa 3 MB il file viaggia nella richiesta; fino a 12 MB passa da Supabase Storage (solo con
    il login).
- L'app chiama gli endpoint da `src/services/remote-ai.service.ts` (piano, chat, quiz, analisi,
  Aurey) e da `src/services/material-convert.service.ts` (conversione e programma).

### 4.3 Come il server chiama OpenRouter (`server/lib/openrouter.ts`)

- **Richiesta.** `POST https://openrouter.ai/api/v1/chat/completions`. Il campo `models` (lista di
  riserva) si manda solo se i modelli sono più di uno.
- **Output strutturato.**
  - `response_format {type: 'json_schema', json_schema: {name, strict: false, schema}}`;
  - più `provider.require_parameters: true`, che si manda anche con gli strumenti;
  - `toJsonSchema` converte gli schemi in stile Gemini (tipi MAIUSCOLI, `nullable`);
  - `toOpenAITools` converte le dichiarazioni degli strumenti.
- **PDF.** Plugin `file-parser` con motore `cloudflare-ai`: è gratuito, ma legge solo i PDF che hanno
  il testo.
- **Immagini.** Solo PNG, JPEG, WEBP e GIF.
- **Streaming SSE.**
  - ignora le righe di keep-alive (che iniziano con `:`);
  - si chiude su `[DONE]`;
  - riconosce gli errori a metà dello stream.
- **Nuovi tentativi.** Uno solo, dopo 1 secondo, se il provider è occupato. OpenRouter passa già da sé
  da un modello gratuito all'altro.

### 4.4 Codici di errore (dal server all'app)

| Codice                   | HTTP | Quando                                                        |
| ------------------------ | ---- | ------------------------------------------------------------- |
| `openrouter_key_missing` | 401  | manca la chiave nell'header, oppure ha un formato non valido   |
| `openrouter_key_invalid` | 401  | OpenRouter rifiuta la chiave                                  |
| `openrouter_no_credit`   | 402  | OpenRouter risponde 402: credito insufficiente sull'account   |
| `openrouter_daily_limit` | 429  | finite le richieste gratuite di oggi dell'account             |
| `rate_limited`           | 429  | troppe richieste in un minuto (OpenRouter o limite di Examly) |
| `daily_quota`            | 429  | raggiunto il limite giornaliero di Examly                     |
| `ai_busy`                | 503  | modelli gratuiti occupati                                     |
| `openrouter_privacy`     | 409  | nessun modello gratuito compatibile con le impostazioni privacy dell'account |
| `ai_blocked`             | 403  | OpenRouter rifiuta la richiesta                               |
| `ai_timeout`             | 504  | il modello non risponde in tempo                              |
| `ai_empty`               | 502  | il modello non dà una risposta valida                         |
| `ai_unavailable`         | 502  | errore generico, o richiesta non accettata                    |
| `heic_unsupported`       | 415  | foto HEIC (solo `convert-material`)                           |
| `unsupported_format`     | 415  | formato del file non supportato (solo `convert-material`)     |

L'app traduce i codici in messaggi in italiano: `aiErrorMessage(status, code)` e `CODE_MESSAGES` in
`src/services/ai-auth.ts`.

### 4.5 Consenso per i materiali

- Materiali e programma d'esame vanno ai modelli gratuiti **solo dopo il consenso esplicito** dello
  studente.
- Il consenso si dà con l'interruttore «Lascia leggere i materiali all'AI» in «AI gratuita». Accanto
  c'è l'avviso su addestramento e privacy dei modelli gratuiti.
- Il consenso è salvato in AsyncStorage (`examly:ai-materials-consent`) e lo gestisce
  `src/features/openrouter/ai-consent.ts`.
- Lo controlla **l'app** prima di inviare qualsiasi cosa (il server non può saperlo):
  - `analyzeMaterial` in `remote-ai.service.ts`, subito dopo la lettura della cache;
  - `requireMaterialsConsent()` in `material-convert.service.ts`, prima di qualsiasi upload su Storage
    e prima di `convert-material` e `syllabus`.

### 4.6 Limiti

- **OpenRouter, modelli gratuiti, per ogni account.** 20 richieste al minuto e 50 al giorno. Diventano
  1000 al giorno se si comprano almeno 10 crediti. Fonte: documentazione di OpenRouter consultata a
  novembre 2026. Ogni richiesta AI consuma la quota dello studente.
- **Examly, al giorno.**
  - Aurey: anonimo 10, Free 30, Pro 100. `PRO_MESSAGES_PER_DAY` in
    `src/features/paywall/plans.ts` deve restare uguale a `PRO_DAILY_MESSAGE_LIMIT` del server
    (variabile d'ambiente `AUREY_PRO_DAILY_LIMIT`).
  - Altri endpoint: anonimo 20, Free 200, Pro 200.
- **Examly, al minuto.** Aurey 8, altri endpoint 10.
- I limiti stanno in `server/lib/aurey/limits.ts` e in `server/lib/ai-guard.ts`. Si cambiano con
  variabili d'ambiente.
- **File e testi.**
  - 3 MB per un file mandato direttamente;
  - 12 MB passando da Supabase Storage (bucket privato `materials`);
  - al massimo 120.000 caratteri di testo sorgente;
  - link al massimo di 2 MB;
  - messaggio ad Aurey al massimo di 4000 caratteri, con gli ultimi 12 messaggi come storico.
- **Senza `UPSTASH_REDIS_REST_*` in produzione** l'AI risponde 503. È voluto: se manca il controllo dei
  limiti, il server si chiude invece di lasciar passare tutto.
- **`AUTH_REQUIRED` è spento di default**, perché le app già installate non mandano il token. Il
  livello "anonimo" è solo un ponte: la decisione di prodotto è il login obbligatorio.
- Il server legge il piano (Free o Pro) dalla tabella `subscriptions`, mai dal client.

### 4.7 Cosa non è AI, e cosa resta da togliere

- `src/services/local-ai.service.ts` **non è AI**: è il piano deterministico di riserva, che funziona
  anche offline. Resta.
- Gemini è stato tolto il 13/12/2026: eliminati `server/lib/gemini.ts` e le sue variabili d'ambiente.
- `src/features/openrouter/openrouter-chat.ts` (`sendFreeChat`, la chat diretta della prova) non è più
  usato dall'app, ma ha i suoi test.
- `src/features/aurey/body/tools.ts` e `interpret.ts` servivano al vecchio provider. Si decide se
  eliminarli (task #75).
- `react-native-litert-lm` è ancora in `package.json`, rimasto dall'esperimento dell'AI sul telefono.
  Va tolto con `npm uninstall react-native-litert-lm`, lanciato da Windows.

## 5. Storia delle decisioni sull'AI

| Quando           | Decisione | Stato |
| ---------------- | --------- | ----- |
| ottobre 2026     | Backend su Vercel con Gemini, chiave solo sul server. Dal 29/10: programma e materiale per esame, convertiti in `.md` sul server con Gemini, con upload su Supabase Storage. | Sostituito da OpenRouter il 26/11. |
| inizio nov. 2026 | Ogni studente sceglie il provider e usa la propria chiave, così Examly non paga le API. C'erano la schermata «Provider di AI» e un passo nell'onboarding. | Abbandonato il 24/11. I file del provider (35) sono stati eliminati. |
| 5/11/2026        | AI sul telefono: un modello open-weight sul dispositivo, gratis e anche offline, per reggere circa 100.000 utenti. Regola di allora: il planner resta deterministico e l'AI scrive solo testo (mai argomenti, priorità o durate). Il 10/11 si aggiungono i pacchetti materia scaricabili. | Abbandonata il 26/11. Eliminati `src/features/local-ai/` (22 file) e le schermate di prova in `src/app/dev/`. |
| 24/11/2026       | Modelli gratuiti tramite OpenRouter, collegando (pairing) l'account di ogni studente. Nel Free niente chiave unica di Examly sul server, perché il limite giornaliero sarebbe condiviso tra tutti. Nel Pro un modello migliore (per esempio Claude). Priorità: rispettare i termini dei provider ed essere sostenibili economicamente. | In corso. |
| 26/11/2026       | Il pairing funziona su iPhone. Quindi tutte le funzioni AI passano dal server di Examly su OpenRouter, le altre funzioni AI vengono eliminate, e i materiali partono solo dopo il consenso. Confermata l'«AI di servizio» (task #71). | Codice pronto. [Da provare] dopo il deploy. |

### «AI di servizio» (task #71, confermata il 26/11/2026)

- **Fatto il 13/12/2026 per il piano del giorno.** `POST /api/ai/plan-build` fa scegliere al modello
  argomenti e minuti. Il codice controlla la risposta sia sul server (`server/lib/service-plan.ts`) sia
  nell'app (`src/services/service-plan.ts`): argomenti esistenti, minimo 10 minuti, massimo 4
  attività, mai oltre il tempo disponibile. Se una regola salta, risponde 422 `ai_plan_invalid` e l'app
  usa il piano deterministico. I modelli di servizio stanno in `OPENROUTER_SERVICE_MODELS`, separati da
  quelli della chat. Quiz, programma e conversione dei materiali usano già i modelli di servizio.
  Ancora da fare: la riorganizzazione delle sessioni saltate con l'AI. [Da provare] sul telefono.

- Piano di studio, riorganizzazione, ripartizione del materiale e quiz li fa l'AI. Usa modelli di
  servizio separati da quelli della chat.
- Il codice controlla i vincoli (tempo, numero di sessioni, argomenti esistenti). Se l'AI sbaglia, usa
  il piano calcolato.
- Gira sull'account OpenRouter dello studente, quindi consuma le sue richieste.
- [Inference] Questo supera la regola del 5/11 "il planner resta deterministico". Il piano
  deterministico resta come controllo e come riserva.

### Altre richieste del 24/11/2026 (aperte)

- Chat di Aurey: allegare foto, file e registrazioni audio e video (task #72).
- Chat di Aurey: dettatura a voce, da voce a testo, come in ChatGPT (task #73).

## 6. Regole fisse

### Regole di Claudio per il lavoro sull'AI (testuali)

- "Non inviare automaticamente materiali privati a servizi esterni"
- "Non simulare un'inferenza locale utilizzando una chiamata API remota"
- "Non introdurre workaround fragili"
- "Non abbandonare Expo e non effettuare downgrade delle dipendenze"
- "Non dichiarare una funzionalità completata se non è stata testata"
- "Non rimuovere Gemini prima di avere verificato che la soluzione locale funzioni"
  - Applicata così: Gemini resta finché OpenRouter non è provato sul telefono (task #68).
- "Non lasciare API key nel frontend, nei file pubblici o nel repository"
- "Non passare alla migrazione completa se la Proof of Concept non funziona"

### Regole di lavoro

- Niente commit né push se Claudio non lo chiede. Prima di un commit: nessun file sensibile, e
  `node_modules` ed `.expo` esclusi.
- Mai nel repository né in un commit: `.env`, `server/.env.local`, `.claude/settings.local.json`.
- Le chiavi API stanno solo sul server o nel SecureStore del telefono dello studente. Claude non
  inserisce mai credenziali né chiavi.
- Dalla shell Linux, mai `npm install` o `npx expo install` nel progetto (§ 3).
- File cancellati in modo definitivo solo con il consenso esplicito di Claudio.
- Le migrazioni Supabase 0001–0004 non si toccano.
- Le istruzioni scritte da Claudio (per esempio CLAUDE.md) non si cambiano senza chiedere.
- Risposte brevi e chiare, in italiano.
- **Filtro di realtà:**
  - distinguere ciò che è verificato da ciò che è dedotto, con `[Inference]`, `[Speculation]`,
    `[Unverified]`;
  - parole come "garantisce", "risolve", "elimina" solo se c'è una fonte diretta;
  - se c'è un errore, correggerlo apertamente.
- **Logo in SVG.** Tutti i tratti devono essere collegati, senza tacche né punti staccati. Gli angoli
  della cornice sono raccordati. Al centro in basso, le curve delle pagine e la costola si uniscono in
  un'unica massa piena. Vale per ogni uso del logo.
- Per i cambi grandi di interfaccia, prima una preview, poi il codice. Si verifica misurando, non a
  occhio.
- Le regole del codice (animazioni, `FadeIn`, `ScreenScaffold`, tema, React Compiler) sono in
  CLAUDE.md, sezione "Regole imparate a caro prezzo".

## 7. Database Supabase (stato al 27/11/2026, consultato in sola lettura)

- **Tabelle in `public`** (RLS attivo su tutte): `profiles`, `courses`, `exams`, `topics`,
  `deadlines`, `lessons`, `personal_tasks`, `study_sessions`, `quiz_attempts`, `materials`,
  `aurey_threads`, `aurey_messages`, `aurey_action_log`, `aurey_daily_usage`.
- **Migrazioni:**
  - **0001–0004**: applicate, le tabelle ci sono. Non compaiono nello storico delle migrazioni.
    [Inference] Sono state applicate dall'editor SQL.
  - **0005_subscriptions**: **non applicata**, la tabella `subscriptions` non c'è.
    [Inference] Finché manca, il server tratta tutti come Free. A ogni richiesta autenticata registra
    `[auth] lettura subscriptions fallita` (vedi `server/lib/auth.ts`).
  - **0006_materials_storage**: applicata il 29/10/2026 (bucket privato `materials`).
  - **0007_flashcards**: **non applicata**, mancano `decks` e `flashcards`. L'app tiene le flashcard
    solo sul telefono: non sono in `TABLE_ORDER`.
- **Sync.** Vale "il telefono vince": non c'è merge tra due dispositivi né tombstone. È una decisione
  aperta.
- `subscriptions` non va mai nel sync del client. La scrive solo il server, con la service role, che
  sta solo su Vercel.
- `account_providers` si può chiamare anche senza login e permette di scoprire le email registrate:
  serve una route sul server. Fonte: CLAUDE.md. [Unverified] Non ricontrollato.

## 8. Attività aperte (al 27/11/2026)

| #       | Attività | Chi |
| ------- | -------- | --- |
| 62      | Commit su un branch nuovo, che conservi lo stato prima del lavoro su OpenRouter | Claudio |
| 69      | Pubblicare il server su Vercel (`vercel --prod` dalla cartella `server/`) | Claudio |
| 77      | Dopo il deploy: collegare OpenRouter in Impostazioni → AI gratuita. Poi provare chat di Aurey, quiz, planner, conversione dei materiali (PDF con testo, foto JPEG e PNG), analisi del materiale e programma del corso, con e senza consenso. Infine `npm uninstall react-native-litert-lm`. | Claudio |
| 74      | Provare in Expo Go la rimozione del provider | Claudio |
| 68      | Togliere Gemini (`server/lib/gemini.ts` e variabili legacy), dopo le prove | Claude |
| 71      | «AI di servizio» (§ 5). Poi aggiornare il pitch: discorso di Vito, slide 9 e 11 | Claude e team |
| 72      | Chat di Aurey: allegati (foto, file, audio, video) | Claude |
| 73      | Chat di Aurey: dettatura vocale, da voce a testo | Claude |
| 70      | Pro con Claude (più avanti) | — |
| 75      | Decidere se eliminare `body/tools.ts` e `body/interpret.ts` | Claudio |
| 1       | Concept della nuova UI ispirata a Opal | Claude |
| 48–52   | Paywall, menu dall'avatar in Home, Timer con Aurey, restyle del Profilo, stile dell'onboarding a tutti i passi: codice pronto. [Da provare] in Expo Go. | Claudio |
| 13      | Verifica: tsc, eslint, test, anteprima del percorso degli argomenti (in corso) | Claude |

- CLAUDE.md dice che le ondate 6 e 7 del revamp non sono ancora avviate. L'ondata 6 sono Progressi,
  Profilo, Impostazioni e Materiali; la 7 sono tema scuro e verifica. [Inference] In parte è superato
  dai task 48–52.
- Ordine suggerito per i prossimi passi: 62 → 69 → 77 → 68 → 71, poi 72 e 73.

## 9. Decisioni aperte e limiti noti

- **Wi-Fi dell'Università di Bari** (verificato il 30/11/2026). Il DNS di UniBa (`gauss.uniba.it`)
  risponde `192.0.2.1` per i domini `*.vercel.app`, quindi dall'università l'app non raggiunge il
  server e l'AI non funziona. Con l'hotspot o un DNS pubblico funziona. Prima della pubblicazione serve
  un dominio proprio per il server.

- **PDF scansionati** (solo immagini). Il motore gratuito `cloudflare-ai` non li legge. L'OCR di
  OpenRouter (`mistral-ocr`) costa $2 ogni 1000 pagine, quindi non è attivo.
- **Foto HEIC dell'iPhone.** Il server risponde 415 `heic_unsupported`. Da decidere: convertirle in JPEG
  nell'app prima dell'invio.
- **Limite Free di 30 messaggi al giorno ad Aurey.** Era nato per proteggere la chiave Gemini condivisa.
  Ora ogni studente usa il proprio account OpenRouter (50 richieste gratuite al giorno), quindi è da
  rivedere.
- **Pro con Claude.** Modello, costi e limiti da decidere (task #70).
- **Altre decisioni in sospeso** (da CLAUDE.md): prezzi e durata della prova; `topic.weight` nella
  percentuale; onboarding con lettura del programma del corso.
- **Questioni aperte delle ondate 4 e 5** (da CLAUDE.md, "Aperti"):
  - la variante di Aurey scelta in Personalizza non viene letta da `AureyMark`, dall'orb e dalla chat;
  - manca lo scope `topic` in `AureyThreadScope`;
  - la conferma "Esci" della Sessione usa ancora `Alert`;
  - alcuni token mancano.

## 10. Mappa dei file

### App (`src/`)

- **`src/app/`**: le route (expo-router).
  - Tab: `(tabs)/index.tsx` (Home), `esami`, `calendario`, `progressi`.
  - Aggiunta: `add/{course,exam,task,topic}`.
  - Dettagli: `exam/[examId]`, `topic/[topicId]`, `quiz/[topicId]`.
  - Sessione: `session/[sessionId]`, `session/start/[topicId]`, `session/move/[sessionId]`.
  - Calendario: `agenda`, `calendar-event/create`, `calendar-event/edit/[refId]`.
  - Aurey: `assistant` (chat), `assistant-style` (Personalizza).
  - **`ai-gratuita`**: account OpenRouter e consenso per i materiali.
  - Accesso: `auth/{index,callback,reset}`.
  - Onboarding: `onboarding/{index,accesso,semestre,studio,aurey,pronto}`.
  - Altre: `materials`, `program`, `planner`, `paywall`, `profile`, `settings`, `timer`.
- **`src/features/`**: un modulo per funzione.
  - `aurey/` (42 file): chat, bolla e orb, sessione, azioni, quota, stile, `aurey-routing.ts` (dove
    compare la bolla), `body/` (persona, strumenti, guida dell'app).
  - `openrouter/` (11 file): `pkce`, `openrouter-auth`, `openrouter-connect`, `openrouter-key-store`,
    `openrouter-key-info`, `openrouter-errors`, `ai-consent`, `ai-panel`, `openrouter-chat`.
  - `exams/` (19 file, tra cui `exam-pace.ts`: il colore warm dipende dal ritmo, con
    `PACE_LIMIT_PER_WEEK = 3`).
  - `calendar/` (18), `profile/` (16), `progress/` (8), `onboarding/` (7), `auth/` (6),
    `materials/` (6), `add/`, `home/`, `session/` (5 ciascuno), `agenda/` (4).
  - `paywall/` (`plans.ts`), `settings/`, `theme/` (`theme-context.tsx`), `timer/` (3 ciascuno).
  - `flow/`, `planner/`, `program/` (2 ciascuno), `quiz/`, `topics/` (1 ciascuno).
- **`src/services/`**: dati e client.
  - AI: `remote-ai.service.ts`, `material-convert.service.ts`, `ai-auth.ts` (header, chiave, messaggi
    d'errore), `ai-config.ts` (indirizzo del server), `AIService.ts`, `ai-cache.service.ts`.
  - Piano: `local-ai.service.ts` e `deterministic-plan.ts` (piano deterministico),
    `study-plan.service.ts`, `spaced-repetition.ts`, `quiz-scoring.ts`.
  - Sync: `data-sync.service.ts` e `data-sync-logic.ts` (`TABLE_ORDER`), `profile-sync*`,
    `supabase.ts`, `storage.ts`.
  - Altro: `materials.service.ts`, `flashcards.service.ts` (solo locale), `notifications.service.ts`,
    `reminders-*`, `account-deletion.ts`, `demo-data.ts`, `legacy-cleanup.ts`.
- **`src/constants/theme.ts`**: i token del design. È l'unica fonte dei colori (riferimento:
  `docs/design-language.md`).
- **`src/constants/copy.ts`**: i testi, cioè la voce di Examly (contesto invece di numeri nudi; mai
  ansia né colpa). **`src/components/{layout,ui}`**: i componenti condivisi.

### Server (`server/`)

- **`api/ai/`**: `quiz`, `plan`, `chat`, `analyze-material`, `syllabus`, `convert-material`.
  **`api/aurey/chat.ts`**: la chat di Aurey (SSE e strumenti).
- **`lib/`**:
  - `openrouter.ts`: il client OpenRouter;
  - `ai-guard.ts`: autenticazione, limiti, chiave, codici di errore;
  - `auth.ts`: token Supabase → utente; piano letto da `subscriptions`;
  - `cors.ts`: permette l'header `X-OpenRouter-Key`;
  - `to-markdown.ts`: formati, limiti, estrazione del testo da Word e PowerPoint, lettura dei link;
  - `material-storage.ts`: bucket `materials`, con la service role;
  - `syllabus.ts`, `validation.ts`;
  - `aurey/`: `persona`, `actions`, `app-guide.md`, `app-routes`, `limits`, `metrics`, `rate-limit`;
  - `gemini.ts`: legacy, non usato.
- **`tests/`**: test node:test (75). **`vercel.json`**: `maxDuration` 60.
  **`.env.example`**: variabili, senza valori. **`README.md`**: provider, limiti e costi.

### Supabase (`supabase/`)

- `migrations/0001–0007` (stato al § 7).
- `scripts/reset-user-data.sql`.
- `tests/delete_my_account.test.sql`.

### Documenti (`docs/`)

- **`revamp/`**:
  - `ARCHITETTURA.md`: le ondate;
  - `DECISIONI.md`: le decisioni di design;
  - `DESIGN-SPEC.md`: la specifica visiva;
  - `DATABASE.md`, `PORTING-HANDOFF.md`, `AUREY-QUICK.md`.
- **`design-language.md`**: il sistema di design.
- **`design-v2/`**:
  - `screens/*.md`: 58 schermate descritte;
  - `artifact/*.dc.html`: 51 prototipi HTML (esclusi dal grafo), con `artifact/INDICE.md`;
  - `NOTE.md`.
- `analisi/ANALISI.md`, `aurey-eval.md`, `final-qa-report.md`, `prompts-redesign-aurey.md`,
  `prompts-ui-v2.md`, `rollout-fasi-2-6.md`.
- `Examly-pitch-v2.pptx`: il pitch.
- **`contesto/CONTESTO.md`**: questo file.

## 11. CLAUDE.md: righe non più attuali

CLAUDE.md **non è stato modificato**: lo decide Claudio. Queste righe non corrispondono più allo stato
del progetto:

- "Backend in `server/` (Vercel + Gemini). La chiave Gemini sta solo lato server…"
  - Ora: OpenRouter con la chiave dello studente, mandata a ogni richiesta (§ 4).
- "`npx tsc --noEmit` — deve dare 0 errori in `src/`"
  - Oggi: 15 errori di tipi di React Native 0.88, in 5 file (§ 3).
- Tra le decisioni in sospeso, "Formati del materiale (PDF, audio, video, link)".
  - Per la v1 è deciso (29/10): PDF, foto, Word, PowerPoint, testo e link. La conversione ora la fa
    OpenRouter.
- "Ondate 6–7: non ancora avviate"
  - [Inference] In parte avviate (task 48–52).
- La riga "`subscriptions` (migrazione `0005`, scritta ma non ancora applicata)" è **ancora vera** al
  27/11/2026 (§ 7).

## 12. Il grafo di conoscenza

- **Dove sta.** `graphify-out/`, ignorata da git:
  - `graph.html`: il grafo interattivo;
  - `GRAPH_REPORT.md`: la sintesi (nodi centrali, comunità, collegamenti sorprendenti);
  - `graph.json`: serve alle domande con `/graphify query`.
- **Cosa contiene.** Tutto il progetto, tranne quello che esclude `.graphifyignore`:
  - `node_modules`, `.expo`, `assets`, `media` e i lock file;
  - dal 27/11/2026, i 51 prototipi HTML in `docs/design-v2/artifact/`. Le stesse schermate sono
    descritte nei 58 file di `docs/design-v2/screens/`. Per includerli, togliere quella riga da
    `.graphifyignore` e lanciare `/graphify --update`.
- **Cosa non può leggere.** `docs/Examly-pitch-v2.pptx`: il formato non è supportato, quindi il pitch è
  riassunto nel § 2.
- **Come aggiornarlo.** `/graphify --update` dalla cartella del progetto: riestrae solo i file nuovi o
  cambiati. Quando cambia una decisione, aggiornare prima questo file, poi il grafo.
- **Domande.** `/graphify query "…"`, `/graphify path "A" "B"`, `/graphify explain "X"`.
