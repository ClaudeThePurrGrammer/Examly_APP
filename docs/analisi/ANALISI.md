# Examly — Analisi della codebase

Data: 2026-10-03 · Commit analizzato: `eab0990` · Repo: `Examly_APP`

## Metodo e affidabilità

- Ho letto per intero tutti i file sorgente di `src/` (app, features, components, hooks, utils, constants, services, types), di `server/` e di `docs/`. Ho escluso `node_modules`, `.expo`, `.git`, gli asset binari e i lockfile. Nessun file `.env` è stato aperto. Le route sono state lette da quattro sottoagenti in parallelo, uno per area; le affermazioni su cui si basa il video (Fase 3) le ho poi ricontrollate io con `grep` sui file indicati.
- Quello che non è marcato l'ho verificato nel codice e porta il riferimento `file:riga`. **[Inference]** indica una deduzione dal codice non controllata in esecuzione. **[Unverified]** indica un'affermazione che non ho potuto controllare.
- Nessuna verifica è stata fatta su un dispositivo o in esecuzione: l'analisi è solo statica.
- Correzione rispetto a un rapporto intermedio: lo slogan "Sai cosa studiare. Sai quando." **non esiste** in nessun file della repo (`grep -rni "sai cosa"` restituisce zero risultati), quindi non va usato come se fosse già del prodotto. La formula che c'è davvero è nel `README.md:4`: "Risponde a una domanda sola — **cosa studio oggi**".

---

## 1. Architettura

```
src/app (expo-router: route = file)
  ├─ _layout.tsx  → ThemeProvider → Navigation(font + stato onboarding)
  │                 → GestureHandlerRoot → SafeArea → AureyPresenceProvider
  │                 → Stack (Stack.Protected per l'onboarding) + AureyBubble + ThemeTransitionOverlay
  ├─ (tabs)/      → Home · Calendario · Esami · Progressi (FloatingTabBar)
  └─ pagine stack, sheet e modali
        │ usano
        ▼
src/features/<area>   hook dei dati (useHomeData, useCalendarData…) e componenti di dominio
        │ usano                                   │ usano
        ▼                                         ▼
src/services/*  (logica e persistenza)     src/components/{ui,layout}  (design system)
   │  AsyncStorage (storage.ts)                   │
   │  RemoteAIService ──HTTP POST──► server/ (Vercel) ──fetch REST──► Gemini
   ▼                                              ▼
src/types/index.ts (modello)              src/constants/theme.ts ← src/hooks/use-theme.ts ← features/theme
```

**Route.** Usano `expo-router`. `src/app/_layout.tsx` monta, dall'esterno verso l'interno:

1. `ThemeProvider` (:29);
2. `Navigation`, che aspetta i font Inter e lo stato dell'onboarding (:35-62);
3. `GestureHandlerRootView`, `SafeAreaProvider` e `AureyPresenceProvider` (:67-69);
4. uno `Stack` con due `Stack.Protected`: `guard={!onboarded}` mostra solo l'onboarding, `guard={onboarded}` il resto dell'app (:93-146);
5. `AureyBubble`, solo se l'onboarding è completato (:155);
6. `ThemeTransitionOverlay`, come ultimo figlio (:159).

Nessuna route contiene `<Redirect>`: il gating passa solo dai due guard.

**Feature** (`src/features/*`). Sono 9: home, calendar, exams, onboarding, planner, progress, session, theme, aurey. Ognuna espone hook che leggono dai servizi e componenti di dominio. **Nessuna feature importa da un'altra** (verificato con grep). Le eccezioni ai confini sono tre:
- `components/layout/screen-scaffold.tsx:15-16` importa `features/aurey`: un componente condiviso dipende da una feature;
- `services/AIService.ts`, `local-ai.service.ts` e `remote-ai.service.ts` importano `features/aurey/aurey.types`, e `remote-ai.service.ts:4` importa anche `aurey-mock`;
- `hooks/use-theme.ts:1` importa `features/theme/theme-context`.

**Dati e stato.** Lo stato globale è minimo:
- Ci sono tre context: il tema (`features/theme/theme-context.tsx`), la presenza di Aurey (`features/aurey/aurey-presence.tsx`) e la bozza dell'onboarding (`features/onboarding/onboarding-context.tsx`).
- C'è uno store esterno per lo stato dell'onboarding (`features/onboarding/status-store.ts`).
- Il resto è stato locale degli hook, che rileggono AsyncStorage con `useFocusEffect` attraverso i servizi.
- La persistenza è AsyncStorage con valori JSON (`services/storage.ts`). `updateJSON` serializza le scritture per chiave (:73-106). **Non c'è versionamento dello schema né migrazioni**: se un dato è corrotto, la lettura restituisce il valore di fallback (:43).

**Tema.** I token sono in `src/constants/theme.ts` e arrivano ai componenti tramite `useTheme()`, definito in `src/hooks/use-theme.ts`. Fuori da `theme.ts` non ci sono colori esadecimali scritti a mano. Le uniche eccezioni sono `fill="#ffffff"` e `fill="#000000"` della maschera SVG in `theme-context.tsx:358-359`, che non sono colori visibili.

**Backend.** Si trova in `server/` (funzioni Vercel, nessuna dipendenza runtime). Chiama Gemini via REST con `fetch`, in `server/lib/gemini.ts`; il modello di default è `GEMINI_MODEL || 'gemini-3.6-flash'` e quello di riserva `'gemini-3.1-flash-lite'`. I retry scattano solo su 429 e 503.
- **URL base del client.** `src/services/ai-config.ts:15` usa `EXPO_PUBLIC_AI_API_BASE_URL`, altrimenti `app.json` → `extra.aiApiBaseUrl`, che oggi vale `https://aureyai.vercel.app` (app.json:48). È un indirizzo, non un segreto.
- **Servizio AI.** `getAIService()` restituisce sempre `RemoteAIService` (`AIService.ts:134`). `LocalAIService` entra in gioco solo come ripiego del piano.
- **Regola di progetto, verificata nel codice.** Il piano (quali argomenti, quanti minuti) è deterministico e calcolato in locale (`services/deterministic-plan.ts`). Il modello scrive solo il testo: `reply`, `taskRationales` e `consideredFactors`.

### Endpoint e chiamate dal client

| Endpoint (POST) | File server | Client | Chi lo usa |
|---|---|---|---|
| `/api/ai/plan` | `server/api/ai/plan.ts` | `remote-ai.service.ts:154` | `app/planner.tsx:75`; se fallisce ripiega sul piano locale |
| `/api/ai/quiz` | `server/api/ai/quiz.ts` | `remote-ai.service.ts:270` | `app/quiz/[topicId].tsx:61`, `features/aurey/aurey-session-quiz.tsx:44` |
| `/api/ai/analyze-material` | `server/api/ai/analyze-material.ts` | `remote-ai.service.ts:299` | `app/materials.tsx:37` |
| `/api/aurey/chat` | `server/api/aurey/chat.ts` | `remote-ai.service.ts:422` (stream SSE), `:448` (ripiego senza stream) | `features/aurey/aurey-service.ts:46`, `aurey-session.ts:48` |
| `/api/ai/chat` | `server/api/ai/chat.ts` | `remote-ai.service.ts:205` | **nessun chiamante**: endpoint inutilizzato |

---

## 2. Mappa delle schermate

Legenda delle presentazioni, da `_layout.tsx:99-145`:
- **tab**;
- **stack**: senza header nativo, l'header lo disegna `ScreenScaffold`;
- **sheet**: `formSheetScreenOptions`, con barra Annulla/Salva;
- **fullscreen**: `fullScreenModal`.

| Percorso | File | Presentazione | Cosa mostra | Dati | Naviga verso |
|---|---|---|---|---|---|
| `/onboarding` | onboarding/index.tsx | stack (no header) | "Benvenuto su Examly", 3 righe di valore, "Iniziamo" | — | `/onboarding/semestre` |
| `/onboarding/semestre` | onboarding/semestre.tsx | stack | Nome, università, corso; Corsi, Esami (`ExamForm`), Scadenze (`DateField`) | `useOnboarding` | `/onboarding/studio` (anche "Salta") |
| `/onboarding/studio` | onboarding/studio.tsx | stack | Minuti/giorno 60–240, giorni Lun–Dom, data obiettivo, priorità | `useOnboarding` | `/onboarding/pronto` |
| `/onboarding/pronto` | onboarding/pronto.tsx | stack | Riepilogo; "Semestre di esempio" se vuoto | `completeOnboarding` → `markOnboardingCompleted` | Home (tramite guard) |
| `/` | (tabs)/index.tsx | tab | Saluto, countdown, riga di apertura, milestone, azioni rapide (Pianifica/Aurey/Materiale), card del piano, "Prossimi impegni", "Preparazione su tutti gli esami" | `useHomeData`, `useTodayPlan`, `useOpeningMoment` | `/session/[id]`, `/add/*`, `/profile`, `/settings`, `/planner`, `/assistant`, `/materials`, `/exam/[id]`, `/calendario`, `/progressi`, `/calendar-event/create` |
| `/calendario` | (tabs)/calendario.tsx | tab | `RouteChart` "La tua rotta", `AgendaSection` del giorno selezionato, foglio di dettaglio dell'evento | `useCalendarData`, `buildEventsForRange` | `/agenda`, `/calendar-event/create`, `/calendar-event/edit/[refId]`, `/exam/[id]`, `/session/[id]` |
| `/esami` | (tabs)/esami.tsx | tab | `ExamCard` ordinate per data; tocco → `ExamPreviewSheet`; pressione lunga → menu | `useExamsData`, `computeExamProgress` | `/add/exam`, `/exam/[id]`, `/planner?examId`, `/add/topic?examId`, `/assistant?scopeType=exam` |
| `/progressi` | (tabs)/progressi.tsx | tab | Preparazione media (anello), Esami, "Da riprendere", "Tempo di studio" (minuti **pianificati**) | `useProgressData`, `topicStatus` | `/add/exam`, `/exam/[id]`, `/quiz/[id]`, `/session/[id]` |
| `/exam/[examId]` | exam/[examId].tsx | stack | Anello, giorni (`Stat`, "attention" a ≤7), argomenti (`TopicRow`), "Costruisci piano di studio", "Materiale di studio" | servizi semester/topics/progress | `/add/topic`, `/session/[id]`, `/planner`, `/materials`, `/topic/[id]`, `/quiz/[id]`, `/assistant?scopeType=topic` (vedi §5) |
| `/topic/[topicId]` | topic/[topicId].tsx | stack | Anello padronanza e badge, sessioni collegate, note (salvate al blur), conversazioni Aurey; "Materiale collegato" e "Quiz collegati" **sempre vuoti** | servizi + `aurey-store` | `/session/[id]`, `/quiz/[id]`, `/materials`, `/assistant`, `/exam/[id]` |
| `/agenda` | agenda.tsx | stack | Pillola "Da oggi"/"Dal …" → `StartDateSheet`, `DayStrip` 14 giorni, `AgendaTimeline` fino a 42 giorni | `useCalendarData`, `buildEventsForRange` | `/session/[id]`, `/exam/[id]` |
| `/planner` | planner.tsx | stack | "Planner AI": richiesta in testo libero, "Ho capito", chip dei minuti, "Genera il piano", "Applica questo piano", "Perché questo piano" | `usePlannerData`, `parsePlanRequest`, `generateStudyPlan` | `/add/exam`, `/session/[id]`, `/(tabs)` |
| `/materials` | materials.tsx | stack | Testo incollato → "Analizza" → riassunto, argomenti chiave, difficoltà. "Per ora funziona su testo incollato" (:63-66) | `analyzeMaterial` | — |
| `/profile` | profile.tsx | stack | Iniziali, obiettivi, 4 statistiche, tempo totale, foglio di modifica | servizi semester/sessions/preferences | — |
| `/settings` | settings.tsx | stack | Aspetto Chiaro/Scuro/Automatico, notifiche (solo preferenza), haptics, Aurey (modalità backend/demo, cancella), piano "Free" fisso, Account, reset dei dati | servizi vari | `/profile`; il reset riporta all'onboarding |
| `/assistant` | assistant.tsx | stack (header "Aurey") | `AureyChatView` con ambito global/exam/session | feature aurey | — |
| `/session/[sessionId]` | session/[sessionId].tsx | fullscreen | Macchina a stati: focus (timer, Pausa, Completa, Esci) → rating 1–5 facoltativo → riepilogo; stati moved/rescheduled | servizi sessions/topics, `useCountdown`, pannello Aurey | back, `/quiz/[id]`, `/topic/[id]` |
| `/quiz/[topicId]` | quiz/[topicId].tsx | fullscreen | 3/5/8 domande → domande a scelta → "Quiz completato" con anello | `generateQuiz`, `applyQuizResultToMastery` | back |
| `/add/course` · `/add/exam` · `/add/task` · `/add/topic` | add/*.tsx | sheet | Form di inserimento | servizi semester/tasks/topics | back |
| `/calendar-event/create` · `/calendar-event/edit/[refId]?kind=` | calendar-event/*.tsx | sheet | Scadenza, lezione o promemoria | semester/lessons/tasks | back |
| `/session/move/[sessionId]` | session/move/[sessionId].tsx | sheet | "Sposta la sessione" + `DateField` | sessions | back. **Aperta solo da Aurey** (`aurey-actions.ts:290`) |
| `/session/start/[topicId]` | session/start/[topicId].tsx | sheet | "Avvia sessione": argomento + chip DURATA 15/25/45/60 → "Inizia" | `ensureSessionForTopic` | `replace` → `/session/[id]`. **Aperta solo da Aurey** (`aurey-actions.ts:295`) |

La bolla di Aurey è nascosta su `/assistant`, `/`, `/calendario`, `/agenda` e sui prefissi `/onboarding`, `/add/`, `/calendar-event/`, `/session/`, `/quiz/` (`features/aurey/aurey-routing.ts:16-17`). Quindi **non compare in Home né in Calendario**.

---

## 3. Modello dei dati

Tutti i tipi di dominio sono definiti in `src/types/index.ts`. Le date sono stringhe `ISODate` nel formato `'YYYY-MM-DD'` (:9).

| Entità | Tipo (file:riga) | Campi chiave e relazioni | Chiave AsyncStorage | Servizio |
|---|---|---|---|---|
| Profilo | `StudentProfile` types:12 | name, university, degree | `examly:profile` | semester.service |
| Corso | `Course` types:19 | id, name | `examly:courses` | semester.service |
| Esame | `Exam` types:24 | id, name, **courseId → Course**, date, credits?, topicIds[] (vedi nota) | `examly:exams` | semester.service |
| Argomento | `Topic` types:45 | id, **examId → Exam**, title, weight, mastery, notes | `examly:topics` | topics.service |
| Padronanza | `MasteryLevel` types:43 = `0\|1\|2\|3\|4` | il vincolo esiste solo nel tipo TS | (dentro Topic) | topics.service `setTopicMastery` / `applyToTopicMastery` |
| Sessione | `StudySession` types:77; stato types:75 `planned\|done\|skipped` | **topicId**, **examId**, date, durationMinutes, status | `examly:sessions` | sessions.service |
| Scadenza | `Deadline` types:35 | title, date, courseId? | `examly:deadlines` | semester.service |
| Lezione | `Lesson` types:57 | **courseId**, weekday 0–6, startTime/endTime "HH:MM", location? | `examly:lessons` | lessons.service |
| Promemoria | `PersonalTask` types:68 | title, date, done | `examly:tasks` | tasks.service |
| Piano | `StudyPlan` types:88 | — | **mai persistito né usato** (codice morto) | — |
| Piano del giorno | derivato: `buildStudyPlan` (study-plan.service.ts:132) e `buildDeterministicPlan` (deterministic-plan.ts:66) | — | non persistito; le attività spuntate diventano `StudySession` | — |
| Preferenze | `StudyPreferences` types:108 | dailyMinutes, preferredDays, targetDate, priority | `examly:preferences` | preferences.service |
| Evento calendario | `CalendarEvent` calendar.service.ts:25 | kind (esame/scadenza/lezione/sessione/task), refId, editable | derivato | `buildEventsForRange` (:191) |
| Quiz / Materiale | `QuizQuestion` AIService.ts:80, `MaterialAnalysis` :88 | — | solo nella cache AI `examly:ai-cache:*` (TTL 24 h) | remote-ai.service |

**Regole del dominio** (verificate):
- **Argomenti generati in automatico.** `ensureTopicsForExams` (topics.service.ts:64) crea 4 argomenti per esame, con peso 0.25 e padronanza 0: Fondamenti, Esercitazioni, Approfondimento, Ripasso generale.
- **"Consolidato".** `topicStatus` (progress.service.ts:51-55) classifica così: padronanza ≤1 → "Necessita attenzione"; =2 → "In corso"; ≥3 → "Consolidato".
- **Percentuale di preparazione.** È la media semplice delle padronanze divisa per 4 (`computeExamProgress`, progress.service.ts:6). **`topic.weight` non entra nel calcolo**: si usa solo per ordinare e per dare un punteggio al piano.
- **Come cambia la padronanza.**
  - Fine sessione: padronanza = voto − 1, che **sostituisce** il valore precedente (sessions.service.ts:85).
  - Quiz: media pesata tra il valore precedente e quello misurato, con peso min(1, n/8) (quiz-scoring.ts:21).
- **Dati di esempio.** `demo-data.ts` viene caricato solo se l'onboarding finisce senza corsi né esami (onboarding.service.ts:33).

---

## 4. Funzionalità visibili all'utente (verificate)

Le righe contrassegnate con ✔ le ho ricontrollate io con grep sul file indicato, dopo il report del sottoagente.

1. **Onboarding in 4 passi** con semestre facoltativo. Se è vuoto, l'app parte con un semestre di esempio. File: `src/app/onboarding/*`, `services/onboarding.service.ts:33`.
2. **Home: piano del giorno.** La card ha l'occhiello "ADESSO" e il titolo "Quanto tempo hai?" ✔, con i chip `TIME_OPTIONS = [20, 30, 45, 60, 90, 120]` ✔. Il piano si ricalcola in locale dentro il budget scelto. Da ogni riga si può spuntare l'attività, fare swipe verso destra per "Completa" o verso sinistra per "Rimanda", oppure tenere premuto per il menu. In fondo c'è il pulsante "Inizia sessione" ✔. Quando hai finito compare "Giornata conclusa" ✔. File: `features/home/what-to-study-card.tsx`, `use-today-plan.ts`.
3. **Home: traguardi e frase di apertura.** I traguardi scattano quando la preparazione di un esame supera il 50%, il 75% o il 90% (`features/home/milestones.ts:22`). La frase di apertura compare alla prima apertura del giorno e dipende dai giorni che mancano all'esame (`use-opening-moment.ts`, `constants/copy.ts:50-62`).
4. **Calendario: vista "Rotta".** La card "La tua rotta" ✔ ha una barra per giorno, fino a 42 giorni.
   - Altezza delle barre: il giorno d'esame è a piena altezza con l'accent pieno; i giorni di studio vanno da 16 a 76 pt in proporzione ai minuti, con l'accent al 45%; i giorni vuoti sono alti 4 pt.
   - Toccando un giorno lo si seleziona: un indicatore scorre in 320 ms con `bezier(0.22,1,0.36,1)` ✔.
   - Sotto il grafico c'è la riga "Xh pianificate prima di [esame]. N giorni liberi." ✔.
   - Il pannello del giorno selezionato entra con `<FadeIn key={selectedDate}>`.
   - File: `features/calendar/route-chart.tsx`, `app/(tabs)/calendario.tsx`.
5. **Agenda.**
   - Striscia di 14 giorni: la selezione passa dallo sfondo `card` all'`accent` con `interpolateColor` in 220 ms ✔. Il giorno di oggi tiene il bordo accent.
   - Timeline con la colonna degli orari e una linea colorata per tipo di evento.
   - Foglio "Da quando parte l'agenda" ✔: chip "Oggi" e "Lunedì prossimo" ✔, griglia del mese (il verde è più intenso dove c'è più studio), pannello mese/anno da −2 a +5 anni.
   - File: `features/calendar/day-strip.tsx`, `agenda-timeline.tsx`, `start-date-sheet.tsx`, `month-grid.tsx`.
6. **Passaggio chiaro/scuro.** In Impostazioni si sceglie "Chiaro", "Scuro" o "Automatico" ✔.
   - Fase 1: dal punto toccato si espande un disco del colore del nuovo sfondo (280 ms) ✔.
   - Fase 2: un buco SVG mascherato rivela la nuova interfaccia (320 ms) ✔, con easing `bezier(0.35,0,0.25,1)` ✔.
   - Con "Riduci movimento" attivo il cambio è istantaneo.
   - File: `features/theme/theme-context.tsx:72-80`, `app/settings.tsx:25-27`.
7. **Sessione di studio.** Timer con conto alla rovescia, Pausa/Riprendi, Completa, voto di sicurezza da 1 a 5 (facoltativo) e riepilogo con la padronanza che conta fino al nuovo valore. File: `app/session/[sessionId].tsx`, `features/session/*`.
8. **Quiz AI per argomento** da 3, 5 o 8 domande. Aggiorna la padronanza ed è disponibile solo con il backend. File: `app/quiz/[topicId].tsx`.
9. **Planner AI.** La richiesta è in testo libero, analizzata in modo deterministico. Il piano viene calcolato in locale e l'AI scrive solo il "Perché". File: `app/planner.tsx`, `services/plan-request.ts`.
10. **Analisi del materiale**, solo da testo incollato: riassunto, argomenti e difficoltà. File: `app/materials.tsx`.
11. **Aurey (assistente).**
    - Chat in streaming con suggerimenti costruiti sui dati reali.
    - Azioni da confermare: aggiungere un esame o un argomento, spostare o avviare una sessione, creare un promemoria (`features/aurey/aurey.types.ts:23`).
    - Bolla trascinabile.
    - Contatore "N messaggi rimasti oggi (piano Free)", con limite 30.
    - [Inference] Funziona solo se il backend `aureyai.vercel.app` risponde; altrimenti mostra la modalità demo.
12. **Progressi.** Preparazione media, esami, "Da riprendere" con Studia/Quiz/"Segna come ripassato", minuti **pianificati** della settimana. File: `app/(tabs)/progressi.tsx`.

**Cosa NON fa** (da non mostrare né promettere):
- notifiche reali: esiste solo la preferenza (`settings.tsx:137`);
- caricamento di PDF, audio o immagini;
- ore realmente studiate in Progressi;
- account o sincronizzazione;
- abbonamento "Pro": il piano è fisso su "Free".

---

## 5. Debito tecnico e rischi

### Verifiche automatiche (eseguite ora)
- **`npx tsc --noEmit`**: esce con codice 2 e segnala **10 errori, tutti in `server/`**. In `src/` gli errori sono **0**.
  - 9 errori sono `Cannot find module '@vercel/node'` o `Cannot find name 'fs'/'path'`, perché `server/node_modules` non è installato. È la situazione già descritta in CLAUDE.md.
  - Il decimo è in `server/lib/aurey/persona.ts:236` (`string | null` non assegnabile a `string`). [Inference] È una conseguenza dei tipi di Node mancanti; va ricontrollato dopo `cd server && npm install`.
- **`npx expo lint`**: **28 errori e 2 avvisi**, che corrispondono ai 28 errori preesistenti di CLAUDE.md. Il dettaglio, da `eslint -f json`:
  - 19 `react-hooks/immutability`: aurey-bubble ×8, aurey-sheet ×3, bottom-sheet ×2, pressable-scale ×2, floating-tab-bar, screen-scaffold, fade-in, use-progress-data:70;
  - 6 `react-hooks/set-state-in-effect`: quiz/[topicId]:54, session/[sessionId]:136, bottom-sheet:77, aurey-session-panel:59, aurey-session-quiz:61, aurey-sheet:87;
  - `react-hooks/purity` e `react-hooks/refs` in use-countdown.ts:22 e :26;
  - **1 errore non è del React Compiler**: `react/no-unescaped-entities` in `features/aurey/aurey-action-card.tsx:107`;
  - avvisi: `Stat` importato e non usato in `topic/[topicId].tsx:20`; dipendenza `screen` mancante in `aurey-context.ts:98`.
  - Lanciato direttamente (`eslint .`), il lint trova altri 2 errori `expo/no-dynamic-env-var` in `server/lib/ai-guard.ts:24` e `server/lib/aurey/limits.ts:8`.
  - Il caso di `use-progress-data.ts:70` ("variable accessed before declared": `loadData` è usato nel `useCallback` prima della dichiarazione della funzione) [Inference] funziona grazie all'hoisting delle funzioni, ma è fragile.

### Codice morto (grep: il nome compare solo nella propria dichiarazione)
- `getSemester` (semester.service.ts:28), `saveSessions` (sessions.service.ts:19), `startOfWeek` (utils/date.ts:168), `SESSION_SKIPPED` (constants/copy.ts:132), tipo `StudyPlan` (types:88).
- `Exam.topicIds`: viene creato sempre vuoto e non viene mai letto. La relazione reale è `Topic.examId`.
- `AIService.chat` e `buildChatBrief` (remote-ai.service.ts:204, :309) non vengono mai chiamati, quindi l'endpoint `/api/ai/chat` è inutilizzato.
- `isWellFormedActionArgs` e `replaceMessage` (aurey-store) non vengono mai chiamati.
- `setReserveBottom` non viene mai chiamato, per cui `reserveBottom` vale sempre 0 (aurey-bubble.tsx:82).
- Il client invia sempre `mode: 'study'` e `plan: 'free'` (remote-ai.service.ts:229, :234), quindi la modalità `'app'` e la quota Pro del server non vengono mai usate.
- Molti export sono usati solo nel proprio file, per esempio i token interni di theme.ts e gli helper di demo-data e study-plan: basterebbe togliere `export`.

### Duplicati
- **Due motori di piano con criteri e titoli diversi.**
  - `buildStudyPlan` (study-plan.service.ts:132) ordina per padronanza e poi per peso, con i titoli "Ripassa / Esercizi su / Quiz di pratica —". Lo usano la Home e le previsioni del Calendario.
  - `buildDeterministicPlan` (deterministic-plan.ts:66) usa un punteggio pesato con un bonus per le sessioni saltate, con i titoli "Ripasso / Quiz veloce / Rilettura appunti". Lo usano il Planner e l'AI.
  - [Inference] Home e Planner possono quindi proporre piani diversi per lo stesso giorno.
- `selectFocusExam` (study-plan:12) e `pickFocusExam` (deterministic-plan:55) fanno la stessa cosa; `sortByPriority` e `comparePlanPriority` usano lo stesso comparatore.
- Lo stesso generatore di id è copiato in 7 servizi e in 3 file di feature.
- `BottomSheet` e `AureySheet` hanno la stessa meccanica e gli stessi numeri.
- `headingFor` è identica in agenda-section.tsx:35 e agenda-timeline.tsx:29.
- Le route di Aurey sono duplicate tra client (`src/features/aurey/aurey-app-routes.ts`) e server (`server/lib/aurey/app-routes.ts`). Oggi le 12 chiavi coincidono, ma la sincronizzazione è affidata solo ai commenti.
- La parola "consolidare" ha due significati: il badge considera "Consolidato" una padronanza ≥3, mentre il piano chiama "da consolidare" tutto ciò che è sotto 4 (deterministic-plan.ts:141, :210).

### Dipendenze mai importate in `src/`
`@react-navigation/bottom-tabs`, `expo-font`, `expo-linking`, `expo-system-ui`, `react-dom`, `react-native-screens`, `react-native-web`, `react-native-worklets`.
[Inference] Quasi tutte sono dipendenze di altri pacchetti o servono per il web: worklets per Reanimated 4, screens e linking per expo-router, react-dom e react-native-web per il target web, expo-font per `@expo-google-fonts/inter`, expo-system-ui per `userInterfaceStyle`. L'unica candidata reale alla rimozione è `@react-navigation/bottom-tabs`, perché la tab bar usa `expo-router/tabs` (floating-tab-bar.tsx:4). Va verificato prima di toglierla.

### Schermate incomplete e incongruenze
- **"Avvia sessione"** (`session/start/[topicId].tsx`): CLAUDE.md la definisce "quasi vuota", ma **non è uno stub**. È una form minima: argomento, chip DURATA 15/25/45/60 e "Inizia", che crea la sessione e apre il timer. I limiti sono due: non permette di scegliere data, modalità o materiale, e **l'unico punto da cui si apre è un'azione di Aurey** (`aurey-actions.ts:295`). Argomento, Esame e Progressi creano invece la sessione direttamente da 25 minuti. `/session/move` ha lo stesso problema (`aurey-actions.ts:290`).
- **Parametri ignorati**:
  - `scopeType: 'topic'` viene passato da exam (:282) e topic (:348), ma `assistant.tsx:21-33` gestisce solo `exam` e `session`, quindi si apre la chat globale;
  - `examId` viene passato al Planner, ma `planner.tsx` non lo legge.
- **Segnaposto**:
  - nella scheda argomento, "Materiale collegato" e "Quiz collegati" sono sempre vuoti;
  - Materiale funziona solo con testo incollato e non salva il risultato;
  - le notifiche sono solo una preferenza;
  - il piano è "Free" fisso.
- Profilo, Impostazioni e gli stati di caricamento ed errore della Sessione **non hanno un pulsante indietro**, perché restano fuori da `ScreenScaffold`.
- `add/topic` senza esami non mostra uno stato vuoto, a differenza di `add/exam`.
- Commenti non più veri:
  - Home (:41-43 contro :86-87);
  - `aurey-presence.tsx:19-21`;
  - `haptics.ts:9-12`;
  - `icon-button.tsx:30-32`, che suggerisce `<Link asChild>`, contrario alla regola di CLAUDE.md;
  - `utils/text-stream.ts:3`;
  - la colonna "Oggi" di `docs/design-language.md` §3, §4 e §6 (scala tipografica, sheet, Riduci movimento).

### Rischi lato server
- **Rate limit in memoria.** Se Upstash non è configurato, o va in errore, il limite usa una `Map` in memoria (`rate-limit.ts:58-90`), che su serverless si azzera e non è condivisa tra le istanze.
- **Identità controllata dal client.** `installId` e `plan: 'pro'` sono dichiarati dal client: un `installId` casuale a ogni richiesta aggira le quote.
- **Endpoint aperti.** CORS `*` e nessuna autenticazione (`server/lib/cors.ts:13`).
- **Validazione dell'input mancante**:
  - `brief` (chat), `examName` e i campi numerici (plan), `masteryPercent` (quiz), `role` e le stringhe di `context` (Aurey);
  - le stringhe di `context` finiscono nel system prompt, quindi c'è superficie per prompt injection. L'impatto è limitato, perché i tool producono solo proposte che lo studente deve confermare.
- **Bug in `plan.ts`.** Il codice prende `tasks.slice(0,8)` (:60), ma il prompt chiede "esattamente `${body.tasks.length}`" righe (:79), cioè il numero di task prima del taglio.
- **Senza timeout.** Gli endpoint `/api/ai/*` non hanno un timeout proprio verso Gemini; c'è solo per Aurey (30 s).
- **Variabili non documentate.** `AI_RATE_LIMIT_PER_MINUTE`, `AI_RATE_LIMIT_PER_DAY` e `AI_MAX_FIELD_LENGTH` sono lette in `ai-guard.ts:31-35` ma mancano da `server/.env.example`.
- [Inference] `req.on('close')` in `server/api/aurey/chat.ts:112` potrebbe interrompere la richiesta in anticipo: su Node l'evento scatta alla fine del body, non alla disconnessione del client. Da verificare.
- `docs/aurey-eval.md`: le colonne "Esito" sono vuote, quindi la valutazione **non risulta eseguita**.
- [Unverified] Che il backend sia davvero in produzione: `server/README.md:169-171` dice di no, mentre `app.json` punta a `aureyai.vercel.app`.

---

## 6. Cosa dice il grafo (Graphify)

**Come è stato costruito**

- Ho usato la skill `graphify` 0.9.74, seguendo `~/.claude/skills/graphify/SKILL.md` passo per passo.
- I file prodotti sono in `docs/analisi/graphify-out/`:
  - `graph.html` (grafo interattivo),
  - `graph.json`,
  - `GRAPH_REPORT.md`,
  - `manifest.json`, `cost.json`, `.graphify_labels.json`.
- Corpus: 179 file di codice di `src/`, `server/` e dei file di configurazione nella root. Sono esclusi automaticamente `node_modules`, `.expo` e `.git`.

**Deviazioni dalla procedura della skill**

1. L'interprete Python non è quello di sistema ma quello di Anaconda, dove graphify era già installato. Così ho evitato un `pip install` nel Python di sistema.
2. Ho tolto dal corpus le 35 immagini (asset, da escludere per le regole del lavoro) e gli 11 file `.md`. Con il solo codice la skill segue il suo "fast path": estrazione AST, nessun LLM, costo 0 token.
3. Ho usato `--directed` per conservare la direzione degli import.
4. Ho cancellato la cache AST che l'estrazione aveva creato in `graphify-out/cache/` nella root della repo, fuori da `docs/analisi/`. Si rigenera da sola.

**Risultato:** 1150 nodi, 4854 archi, 48 community. Il 100% degli archi è EXTRACTED; 13 archi `indirect_call` hanno confidenza media 0.85.

**Health check (Step 4.5):** il controllo ha dato `GRAPH HEALTH WARNING`. I dettagli:

| Segnalazione | Quante | Cosa significa |
|---|---|---|
| archi con estremo pendente | 2 | — |
| self-loop | 2 | — |
| archi collassati (diretto) | 23 | Dagli esempi stampati dal controllo si tratta di import multipli tra la stessa coppia di nodi, per esempio `index.tsx` → `expo-router` alle righe L1, L2 e L3, oppure `contains` e `indirect_call` tra un file e il suo `handler`. [Inference] Sono innocui per le analisi qui sotto. |

### Cosa il grafo NON contiene, rispetto a quanto richiesto

- Gli **archi di navigazione tra route** (`router.push` e `href`) e le **chiamate client→server** (`fetch` verso `/api/...`) non ci sono.
  - L'estrazione AST produce solo `imports`, `imports_from`, `calls`, `contains`, `references`, `method`, `re_exports`, `implements` ed `extends`.
  - Gli archi tra `src/` e `server/` sono zero, in tutte e due le direzioni.
  - Non ho aggiunto questi archi a mano, per non falsificare l'output della skill. Le stesse relazioni sono già documentate nella §1 (tabella degli endpoint) e nella §2 (colonna "Naviga verso"), ricavate con grep.
- Route, feature ed endpoint **non sono tipi di nodo distinti**. Sono nodi-file o nodi-funzione, che si riconoscono dal percorso: `src/app/…`, `src/features/<x>/…`, `server/api/…` → `handler()`.

### Nodi più connessi (god nodes, da `GRAPH_REPORT.md`)

| # | Nodo | Archi |
|---|---|---|
| 1 | `useTheme()` | 202 |
| 2 | `Text()` | 151 |
| 3 | `react-native` | 84 |
| 4 | `react` | 82 |
| 5 | `Icon()` | 73 |
| 6 | `toISODate()` | 56 |
| 7 | `Button()` | 50 |
| 8 | `expo-router` | 47 |
| 9 | `writeJSON()` | 42 |
| 10 | `useReducedMotion()` | 41 |

A livello di file (archi di import calcolati su `graph.json`, 174 file e 939 archi):

- **I più importati:** `hooks/use-theme.ts` (87), `types/index.ts` (68), `components/ui/text.tsx` (68), `utils/date.ts` (46), `components/ui/icon.tsx` (38), `services/semester.service.ts` (21), `services/storage.ts` (20), `services/topics.service.ts` (20).
- **I file che importano di più:** `topic/[topicId].tsx` (29), `session/[sessionId].tsx` (28), `exam/[examId].tsx` (26), `progressi.tsx` (24).

Si conferma quanto visto nell'analisi: il design system (`useTheme`, `Text`, `Icon`) e il livello date/storage sono il centro della codebase. Le schede di dettaglio sono le schermate con più dipendenze.

### Cicli di import

- `GRAPH_REPORT.md` dice "None detected".
- Sul grafo diretto dei file, contando anche gli import di soli tipi, ne trovo **2**:
  - `AIService.ts → remote-ai.service.ts → AIService.ts`
  - `AIService.ts → remote-ai.service.ts → local-ai.service.ts → AIService.ts`
- Verificato aprendo i file: l'arco di ritorno è `import type { AIService, … } from '@/services/AIService'` (`remote-ai.service.ts:8-17`, `local-ai.service.ts:3-12`). Viene cancellato in compilazione, quindi **a runtime non ci sono cicli**.
- È comunque un accoppiamento da tenere d'occhio: spostare i tipi in un file a parte lo eliminerebbe.

### Moduli isolati o mai importati

- **Nessun file `.ts`/`.tsx` di `src/` o `server/lib` è privo di importatori.** Esclusi le route e gli endpoint, che sono punti d'ingresso, ogni modulo è importato almeno una volta. Il risultato è coerente con il grep della Fase 1, dove il codice morto è a livello di *singoli export*, non di file interi.
- Gli unici nodi-file isolati sono `server/tsconfig.json` e `server/vercel.json`: sono configurazioni, quindi è normale.
- [Inference] Le community composte solo da configurazione (`app.json`, `package.json`, tsconfig, ESLint, Vercel) gonfiano il conteggio delle 48 community senza aggiungere informazione sull'architettura.

### Confini tra le feature

- **Tra feature: zero archi.** Nessun file in `src/features/<x>` importa da `src/features/<y>`.
- Gli archi che attraversano un confine verso `features/` partono da livelli che dovrebbero stare *sotto* le feature:
  - `components/layout` → `features/aurey`: 2 archi, da `screen-scaffold.tsx` verso `aurey-presence` e `aurey-routing`;
  - `services` → `features/aurey`: 4 archi, da `AIService`, `local-ai.service` e `remote-ai.service` verso `aurey.types`, più `remote-ai.service` verso `aurey-mock`;
  - `hooks` → `features/theme`: 1 arco, da `use-theme.ts`.
- Le community lo confermano. La feature aurey si divide in più community: "Aurey chat e bolla", "Azioni Aurey", "Markdown Aurey", "Milestone e attenzione", quest'ultima insieme a `features/home`. La community più grande, "UI kit e schermate stack" (145 nodi, coesione 0.05), mescola componenti UI e schermate: [Inference] è il segno che il kit `components/ui` è condiviso da tutte le route più che organizzato per feature.

### Verifica a campione: 5 archi

Ho estratto 5 archi tra file diversi con `random.seed(42)`, fra quelli di tipo `imports_from`, `imports` e `calls` in `src/` e `server/`. Poi li ho controllati sul sorgente:

| # | Arco nel grafo | Riga nel sorgente | Esito |
|---|---|---|---|
| 1 | `planner.tsx` —imports_from→ `use-planner-data.ts` (L20) | `src/app/planner.tsx:20` `import { usePlannerData } from '@/features/planner/use-planner-data';` | ✔ corretto |
| 2 | `TopicDetailScreen()` —calls→ `EmptyState()` (L183) | `src/app/topic/[topicId].tsx:183` `<EmptyState`; definizione in `components/ui/empty-state.tsx:76` | ✔ corretto (render JSX letto come chiamata) |
| 3 | `ExamDetailScreen()` —calls→ `TopicRow` (L208) | `src/app/exam/[examId].tsx:208` `<TopicRow`; definizione in `components/ui/topic-row.tsx:30` | ✔ corretto |
| 4 | `aurey-context.ts` —imports_from→ `sessions.service.ts` (L8) | `src/features/aurey/aurey-context.ts:8` `import { getSessions } from '@/services/sessions.service';` | ✔ corretto |
| 5 | `add/exam.tsx` —imports→ `FormSheetScaffold()` (L8) | `src/app/add/exam.tsx:8` `import { FormSheetScaffold } …`; definizione in `form-sheet-scaffold.tsx:45` | ✔ corretto |

**Esito: 5 archi corretti su 5**, con file, riga e destinazione esatti. Ho controllato anche l'arco segnalato come "sorprendente" `saveSessions()` → `writeJSON()`: è reale, ma `saveSessions` è codice morto (vedi §5). Il grafo lo collega a `writeJSON` pur non avendo nessun chiamante.
