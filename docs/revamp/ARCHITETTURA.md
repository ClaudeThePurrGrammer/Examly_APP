# Revamp v2 — architettura

Fonti: `docs/design-v2/NOTE.md`, `docs/design-v2/screens/*.md`, le tavole `*.dc.html` dell'artifact,
`docs/analisi/ANALISI.md`, il codice in `src/`. Regole vincolanti: `CLAUDE.md`.
Decisioni del proprietario: v2 esattamente come l'artifact (Home v2 compresa), un database (schema
del DBSpecialist), test di unità.

Legenda: **R** = riscrittura della schermata, **M** = modifica di una schermata che resta,
**N** = route nuova. `[Inference]` = dedotto, non verificato.

---

## 1. Tavole v2 → route

| Tavola v2 (+ stati) | Route | Tipo | Note |
|---|---|---|---|
| Home2 | `src/app/(tabs)/index.tsx` | **R** | Hero verde, bento (Serie / Oggi / Materiali), "Prossimi esami". Spariscono header con `+`/profilo/impostazioni, QuickActions, piano di oggi, ElsewhereRows. |
| Calendario | `src/app/(tabs)/calendario.tsx` + `features/calendar/route-chart.tsx` | **M** | La rotta passa nell'hero verde (barre bianche); il pannello del giorno diventa linea del tempo. |
| Agenda, AgendaErrore | `src/app/agenda.tsx` | **M** | Aggiunti "3 sessioni" raggruppate e "Annulla" 4 s dopo lo swipe. Errore = stato a scena verde. |
| CalendarioEvento, …Lezione, …LezioneVuota | `src/app/calendar-event/create.tsx` | **M** | Testata verde, anello di avanzamento, anteprima viva. |
| CalendarioModifica{Scadenza,Lezione,Promemoria} | `src/app/calendar-event/edit/[refId].tsx` | **M** | Come sopra, senza selettore; "Salva modifiche" attivo solo se cambia qualcosa. |
| Esami2 | `src/app/(tabs)/esami.tsx` | **M** | Prossimo esame nell'hero verde (`next-exam-card.tsx`), menu a tre puntini sulle righe. |
| EsameDettaglio, …Vuoto, EsameNonTrovato, EsameErrore | `src/app/exam/[examId].tsx` | **R** | Hero verde con anello, pillola "In ritardo", "Da riprendere" (6 righe + "Mostra tutti"). |
| ArgomentoDettaglio, …Vuoto, ArgomentoNonTrovato, ArgomentoErrore | `src/app/topic/[topicId].tsx` | **R** | Hero con "Studia"/"Fai il quiz"; quiz e materiale in una scheda. |
| Progressi, ProgressiVuoto, ProgressiErrore | `src/app/(tabs)/progressi.tsx` | **R** | Tre sezioni; "Tempo di studio" esce da qui e va nel Profilo. |
| Profilo, ProfiloErrore | `src/app/profile.tsx` | **R** | Hero basso con monogramma, capsula, Obiettivi modificabili (foglio), barre della settimana. |
| Impostazioni | `src/app/settings.tsx` | **M** | Stesse sezioni; gli `Alert` diventano fogli dal basso. |
| SessioneAvvio | `src/app/session/start/[topicId].tsx` | **R** | Foglio con 15/25/45 min/1h. |
| Sessione, SessioneNonTrovata, SessioneErrore, SessioneSpostata | `src/app/session/[sessionId].tsx` | **R** | Scena verde a tutto schermo, anello a 60 tacche, linguetta Aurey, valutazione, riepilogo. |
| SessioneSposta | `src/app/session/move/[sessionId].tsx` | **R** | Striscia di 5 giorni al posto del selettore data. |
| Quiz, QuizDomanda, QuizErrore, QuizNonTrovato | `src/app/quiz/[topicId].tsx` | **R** | X in alto (non più `BackButton` nell'header nativo). |
| Pianificatore, …Vuoto, …Errore | `src/app/planner.tsx` | **R** | Testata verde, sei punti "Cosa considera Examly". |
| Aurey, AureyErrore | `src/app/assistant.tsx` | **R** | Testata verde con indietro in vetro; in `_layout.tsx` l'header nativo va spento. |
| AureyPersonalizza | `src/app/assistant-style.tsx` | **N** | Quattro aspetti. Va aggiunta a `parseAureyScreenContext` e a `HIDDEN_EXACT` [Inference]. |
| Materiali, …Analisi, …Risultato, …Errore | `src/app/materials.tsx` | **M** | Stessa schermata; il risultato va salvato (vedi §4). |
| AggiungiEsame, …NoCorsi | `src/app/add/exam.tsx` | **M** | Testata verde, anello, anteprima, conferma con segno disegnato. |
| AggiungiCorso | `src/app/add/course.tsx` | **M** | Come sopra. |
| AggiungiArgomento, …Vuoto | `src/app/add/topic.tsx` | **M** | Come sopra; aggiunge lo stato vuoto che oggi manca (ANALISI §5). |
| AggiungiPromemoria | `src/app/add/task.tsx` | **M** | Come sopra. |
| Onboarding (Benvenuto) | `src/app/onboarding/index.tsx` | **R** | Scena verde, logo che si disegna. |
| OnboardingSemestre | `src/app/onboarding/semestre.tsx` | **M** | |
| OnboardingStudio | `src/app/onboarding/studio.tsx` | **M** | Scheda "Il tuo ritmo". |
| OnboardingAurey | `src/app/onboarding/aurey.tsx` | **N** | Quinto passo, tra `studio` e `pronto`. |
| OnboardingPronto, …ProntoDati | `src/app/onboarding/pronto.tsx` | **M** | Avanzamento e "Il tuo piano è pronto". |
| Piece-29j1 ("Box") | — | — | Tavola vuota (nessun testo né logica): da ignorare. |
| Ingresso globale Aurey (in Home2, Calendario, Esami2, Progressi) | `components/layout/floating-tab-bar.tsx` | **M** | Orb 62 px a destra della barra (vedi §2). |

Tutte le versioni `Scuro-*` sono le stesse route con il tema scuro.

---

## 2. Componenti condivisi v2 (da fare una volta)

Prima la regola della scala: si modifica ciò che c'è, si crea solo ciò che manca.

| Cosa | File | Tipo | Dettagli dall'artifact |
|---|---|---|---|
| Token v2 | `src/constants/theme.ts` | modifica | Nuovo gruppo `hero`: carta `145deg #1e6f4c → #14513a`; scena `160deg #23805a / #1e6f4c / #14513a / #0f3f2d`; orb `150deg #34a577 / #1e6f4c / #14513a`; `onHero` (`#ffffff`, testo secondario `rgba(255,255,255,0.78–0.8)`); `glass` (fondo `rgba(255,255,255,0.12)`, bordo `0.2`, riflesso `0.18`); `onHeroAccent` `#14513a` (testo dei pulsanti bianchi). `motion`: curve `out` `bezier(0.22,1,0.36,1)`, `press` `bezier(0.23,1,0.32,1)`, `drawer` `bezier(0.32,0.72,0,1)`; durate 160/240/300/420/560. Le testate verdi restano uguali in scuro (NOTE §scuro). |
| Fondo verde (carta + scena) | `src/components/ui/hero.tsx` (**nuovo**) | nuovo | `HeroCard` (raggio 20, ombra verde) e `HeroScene` (schermo intero, due bagliori radiali). Gradienti con `react-native-svg` (`LinearGradient`/`RadialGradient`), già installato: niente `expo-linear-gradient`. |
| Pressione 0.97 | `src/components/ui/pressable-scale.tsx` | modifica | Default già 0.97. Passare da `withSpring(snappy)` a `withTiming`: entrata 100 ms, ritorno 160 ms, curva `press`, nessun rimbalzo. Con Riduci movimento nessuna scala. Così cambia anche `Card`, `Button`, `ExamListRow`. |
| Bottone vetro (indietro, tre puntini, ingranaggio) | `src/components/ui/icon-button.tsx` | modifica | `variant="glass"`: 44 px, fondo/bordo `hero.glass`, icona bianca. `BackButton` riusa `IconButton` con quella variante sulle testate verdi. |
| Bottone bianco e trasparente su verde | `src/components/ui/button.tsx` | modifica | Varianti `onHero` (fondo bianco, testo `onHeroAccent`, altezza 52) e `onHeroGhost` (trasparente, bordo vetro). |
| Anello su verde, che si disegna | `src/components/ui/progress-ring.tsx` | modifica | Prop `tone="onHero"` (traccia `rgba(255,255,255,0.2)`, tratto bianco, `linecap round`) e `durationMs` (Home 1100 ms con 300 ms di ritardo; dettagli 800 ms). Oggi è fisso a 600 ms. |
| Numero che sale una volta | `src/components/ui/use-count-up.ts` | riuso | Già rispetta Riduci movimento. Home: 900 ms, ritardo 250 ms. |
| Stato a scena (errore / non trovato / vuoto a pagina intera) | `src/components/ui/scene-state.tsx` (**nuovo**) | nuovo | `HeroScene` + indietro in vetro + icona in cerchio di vetro 76 px che entra con `pop` (420 ms, scala 0.9→1) + titolo 26/32 + testo + bottone `onHero`. Tipi: `error` ("Qualcosa non ha funzionato" / "Riprova…" / "Riprova"), `notFound` ("{Esame} non trovato" / "Potrebbe essere stato rimosso." / "Torna indietro"), `empty`. Usato da Esame, Argomento, Sessione, Quiz, Planner, Profilo, Aurey, Agenda, Materiali. `ErrorState` resta per gli errori dentro le tab. |
| Barra delle tab v2 | `src/components/layout/floating-tab-bar.tsx` | modifica | Capsula larga 266 px (sinistra 24, basso 22), solo icone, pillola 54,5×48 a 6 px. Pillola: scorre in 300 ms (oggi 420), l'icona passa al verde in 260 ms. Fondo `rgba(255,255,255,0.88)` (in RN niente blur in Expo Go: si usa `materials.barOpacity`). Icone: le quattro SVG dell'artifact, aggiunte a `src/components/ui/icon.tsx`. Accanto, l'orb. |
| Orb di Aurey (62 px) | `src/features/aurey/aurey-orb.tsx` (**nuovo**) | nuovo | Cerchio 62 px con gradiente orb, `AureyMark` 34 px, puntino caldo che respira (2,4 s). Tocco = `AureySheet` a metà. Pressione 450 ms = anello che si riempie (lineare), poi menu 236 px ("Apri a schermo intero" → `/assistant`, "Personalizza Aurey" → `/assistant-style`) che nasce dal cerchio in 240 ms. Gesture con `Gesture.LongPress().minDuration(450)` + `Tap`, già installati. |
| Stato aperto del foglio di Aurey | `src/features/aurey/aurey-presence.tsx`, `aurey-bubble.tsx` | modifica | Oggi `open` è uno `useState` dentro `AureyBubble`: va spostato nel provider (`openSheet()`, `closeSheet()`, `sheetOpen`) così bolla e orb aprono lo stesso foglio. La bolla resta nascosta sulle tab (già in `HIDDEN_EXACT`). |
| Foglio dal basso | `src/components/ui/bottom-sheet.tsx`, `features/aurey/aurey-sheet.tsx` | modifica | Salita 420 ms curva `drawer` al posto della molla. Le stesse costanti nei due file (duplicato noto, ANALISI §5): si estraggono in `theme.motion`, non si fondono adesso. |
| Conferme come fogli (non `Alert`) | `src/components/ui/context-menu-sheet.tsx` | riuso/modifica | Aggiungere una voce `destructive` con pulsante caldo. Usato da Impostazioni e Sessione ("Esci"). |
| Entrata a cascata | `src/components/ui/fade-in.tsx` | riuso | `rise` dell'artifact = 560 ms, 12 px, curva `out`, ritardi 0/60/120/160/200/240. Sezioni affiancate, mai annidate. |
| Riga esame con riquadro data | `src/features/exams/exam-date-row.tsx` (**nuovo**) | nuovo | Riquadro 46×46 raggio 12 (giorno 17 bold + mese 10 maiuscolo), nome, riga secondaria (CFU), "tra N gg" a destra. Lo usano Home e (se il proprietario lo vuole) Calendario. |

Scartato: una libreria di gradienti, un componente "GlassButton" separato, la fusione di `BottomSheet` e `AureySheet`. Si aggiungono quando un secondo uso lo richiede.

---

## 3. Ondate di lavoro

```
Ondata 0  test di unità + contratto dati + token        (Tester/Coder, DBSpecialist, FrontendDev)
   │
Ondata 1  fondamenta v2 + Home v2                         ← dipende da 0
   │
Ondata 2  Esami2 + Dettaglio esame + Scheda argomento     ← usa hero, scene-state, exam-date-row
Ondata 3  Calendario + Agenda + fogli evento + Aggiungi   ← usa hero, bottom-sheet
Ondata 4  Sessione + Avvio + Sposta + Quiz + Planner      ← scene a tutto schermo
Ondata 5  Aurey a schermo intero + Personalizza + Onboarding (5 passi)
Ondata 6  Progressi + Profilo + Impostazioni + Materiali (salvataggio)
Ondata 7  passata sul tema scuro e verifica (Tester)
```

Le ondate 2–6 sono indipendenti tra loro dopo la 1 e possono andare in parallelo, salvo i
file condivisi: chi tocca `theme.ts` o un componente di §2 lo annuncia sul canale prima.

### Ondata 0 — prerequisiti

- **Coder/Tester**: aggiungere `jest-expo` (`~57`) e `@types/jest` alle devDependencies, `"test": "jest"`
  in `package.json`, preset `jest-expo` in `package.json`. Solo test di funzioni pure: niente
  rendering di componenti in questa fase.
- **DBSpecialist**: implementa il contratto di §4 dietro le firme dei servizi esistenti.
- **FrontendDev**: token v2 in `theme.ts` (prima voce della tabella in §2).

### Ondata 1 — fondamenta v2 + Home v2 (FrontendDev)

1. **Token** — `src/constants/theme.ts`: gruppo `hero`, curve e durate in `motion`. Ricontrollare il
   contrasto del testo bianco su `#1e6f4c` e su `#14513a` (≥ 4,5:1) e di `textMuted` sulle carte.
2. **Pressione** — `src/components/ui/pressable-scale.tsx`: timing 100/160 ms, curva `press`.
3. **Hero** — nuovo `src/components/ui/hero.tsx` (`HeroCard`, `HeroScene`).
4. **Anello** — `src/components/ui/progress-ring.tsx`: `tone="onHero"`, `durationMs`, `delayMs`.
5. **Bottoni** — `src/components/ui/icon-button.tsx` (`glass`), `src/components/ui/button.tsx`
   (`onHero`, `onHeroGhost`).
6. **Stato a scena** — nuovo `src/components/ui/scene-state.tsx`.
7. **Foglio** — `src/components/ui/bottom-sheet.tsx`, `src/features/aurey/aurey-sheet.tsx`: 420 ms,
   curva `drawer`.
8. **Barra + orb** — `src/components/layout/floating-tab-bar.tsx`, `src/components/ui/icon.tsx`
   (quattro icone), nuovo `src/features/aurey/aurey-orb.tsx`, `src/features/aurey/aurey-presence.tsx`
   e `src/features/aurey/aurey-bubble.tsx` (stato del foglio nel provider). Il padding in fondo delle
   schermate continua a venire da `useBottomTabBarHeight()`.
9. **Dati Home** — `src/features/home/use-home-data.ts`: aggiungere `streak`, `today`,
   `materials`, `upcomingExams` secondo §4. La logica sta in funzioni pure in
   `src/features/home/home-summary.ts` (nuovo), che il Tester copre con
   `src/features/home/home-summary.test.ts`.
10. **Home** — riscrivere `src/app/(tabs)/index.tsx`:
    - saluto (data 13 px `textMuted`, "Ciao {nome}" 28/34) + cerchio 44 px con l'iniziale → `/profile`;
    - `HeroCard` "Prossimo esame": numero dei giorni 76/80 bold che sale una volta, "giorni",
      "{esame} · {data}", anello 84 px con la percentuale → `/exam/[examId]`;
    - bento a due colonne (righe 82+82, spazio 12): "Serie di studio" alta due righe (numero 44 in
      `accent`, sette barre 12 px che crescono dal basso sfasate di 40 ms, quella di oggi respira
      2,4 s); "Oggi" ("3 h 10 min", "2 sessioni pianificate"); "Materiali" ("4 nuovi", "da riordinare");
    - carta "Prossimi esami" con "Vedi tutti" → `/(tabs)/esami` e tre `ExamDateRow` →
      `/exam/[examId]`;
    - stati: scheletro (hero + bento + lista), `ErrorState`, `EmptyState` corsi (non disegnati in v2:
      restano quelli di oggi);
    - entrate con `FadeIn` affiancati, ritardi 0/60/120/160/200/240.
11. Nuovi componenti Home: `src/features/home/streak-tile.tsx`, `src/features/home/bento-tile.tsx`,
    `src/features/exams/exam-date-row.tsx`.
12. **Da togliere** dopo la riscrittura (importati solo da `index.tsx`, verificato con grep):
    `features/home/home-add-menu.tsx`, `what-to-study-card.tsx`, `use-today-plan.ts`,
    `use-opening-moment.ts`, `milestones.ts` (+ le due chiavi in `storage.ts`). Solo dopo la
    decisione 1 di §5: se il piano di oggi si sposta altrove, `use-today-plan.ts` resta.
13. Verifica: `npx tsc --noEmit` (0 errori in `src/`), `npx expo lint` (non oltre 28), `npm test`,
    e misure su device: posizioni della barra e dell'orb, frame della pillola, contrasto.

Preview prima del codice per i punti 8 e 10 (CLAUDE.md: cambi grandi di interfaccia).

---

## 4. Contratto dati

Il codice oggi non ha un database: AsyncStorage tramite `src/services/storage.ts`, un servizio per
entità. **Contratto**: le schermate leggono solo dalle funzioni dei servizi (`src/services/*`) e dagli
hook di feature; il DBSpecialist sostituisce l'implementazione sotto le stesse firme. Nessuna
schermata importa il client del database. Le firme nuove sotto sono quelle da aggiungere.

### Home v2: cosa serve e da dove viene

| Dato | Fonte oggi | Stato |
|---|---|---|
| Nome (iniziale, saluto) | `getProfile()` (`semester.service.ts`) | c'è |
| Prossimo esame, giorni, % | `selectFocusExam()` + `computeExamProgress()` | c'è |
| Prossimi esami (3), data, "tra N gg" | `getExams()` + `computeExamProgress().daysLeft` | c'è (oggi `examProgressList.slice(0,3)`) |
| CFU | `Exam.credits?: number` (`types/index.ts:30`, `addExam` lo accetta) | **il campo c'è, ma nessun modulo lo chiede**: tutti gli esami reali lo hanno vuoto |
| Serie di studio (giorni consecutivi) | `getSessions()` → `status === 'done'` | **manca la data di completamento**: oggi c'è solo `date` (giorno pianificato, cambia con gli spostamenti) |
| Barre della serie (7 giorni) | come sopra, minuti per giorno | manca `completedAt` e i minuti effettivi |
| Oggi: minuti e sessioni pianificate | `getSessions()` filtrate su oggi | parziale: il piano di oggi della Home attuale è calcolato (`buildStudyPlan`) e **non salvato**; le sessioni esistono solo se create dal Planner, da un'azione di Aurey o dalla spunta |
| Materiali: "4 nuovi", "da riordinare" | — | **manca tutto**: `materials.tsx` analizza il testo e non salva nulla |

### Funzioni pure (test di unità) — `src/features/home/home-summary.ts`

```ts
/** Consecutive days, ending today (or yesterday if nothing is done yet today), with ≥1 done session. */
computeStudyStreak(sessions: StudySession[], today: ISODate): number;
/** Minutes studied per day for the 7 bars; index of today included. */
lastDaysMinutes(sessions: StudySession[], today: ISODate, days: number): { date: ISODate; minutes: number }[];
/** Today's tile: stored sessions for today; if none, falls back to the computed plan of the focus exam. */
summarizeToday(sessions: StudySession[], fallbackPlan: StudyPlanResult | null, today: ISODate): { minutes: number; plannedCount: number };
/** Next N exams from today, nearest first, past ones excluded. */
selectUpcomingExams(exams: Exam[], today: ISODate, limit: number): Exam[];
```

`[Inference]` dalla tavola: sette barre, la sesta è oggi (piena, respira), la settima è più chiara e
bassa, quindi domani. Da confermare (decisione 2).

### Campi da chiedere al DBSpecialist

1. **`StudySession.completedAt: string | null`** (ISO datetime) — la serie si conta sul giorno di
   completamento, non su quello pianificato. Scritto da `completeSession`, azzerato da `reopenSession`.
2. **`StudySession.actualMinutes: number | null`** — minuti effettivi dal timer; senza, le barre usano
   `durationMinutes`.
3. **`Exam.credits`** — c'è già; serve solo che lo schema lo tenga (intero 1–30, nullable).
   Il modulo che lo chiede è una decisione (5).
4. **Nuova entità `Material`**: `id`, `examId?`, `topicId?`, `title`, `kind` (`'text'` oggi; `'pdf' | 'audio' | 'video' | 'link'` più avanti, CLAUDE.md), `sourceText?`, `analysis?` (`summary`, `keyPoints`, `difficulty` come `MaterialAnalysis` in `AIService.ts:88`), `createdAt`, `organizedAt: string | null`.
   "Nuovi / da riordinare" = `organizedAt === null` `[Inference]`. Servizio: `materials.service.ts`
   con `getMaterials()`, `addMaterial(input)`, `markMaterialOrganized(id)`, `countUnorganizedMaterials()`.
5. **Indice** per data sulle sessioni (`date`, `completedAt`): la Home e il Calendario filtrano per giorno.

**Applicato dal DBSpecialist** in `supabase/migrations/0001_init.sql` (dettagli in
`docs/revamp/DATABASE.md`). Vincoli che toccano il client:
- `completed_at` è null se e solo se `status != 'done'` (CHECK): `reopenSession` deve azzerare
  insieme `completedAt` e la valutazione.
- Il giorno della serie si calcola nel **fuso del telefono**, non in UTC: `computeStudyStreak` e
  `lastDaysMinutes` convertono `completedAt` con `toISODate(new Date(completedAt))`, e i test lo
  coprono con un completamento alle 00:30 locali.
- `MaterialAnalysis.estimatedDifficulty` oggi va da 0 a 4, lo schema e la v2 usano 1–5: il tipo in
  `AIService.ts` va allineato (+1 alla lettura dall'AI).
- `source_text` deve avere almeno 20 caratteri se `kind = 'text'` (coincide con il controllo che
  `materials.tsx` già fa). L'analisi si salva tutta insieme oppure resta tutta null.

Le chiavi di sola interfaccia (`homeMilestones`, `homeLastOpenedOn`, stato della bolla) non vanno nel
database se la Home v2 le elimina.

---

## 5. Da far decidere al proprietario

1. La Home v2 toglie il piano di oggi con i chip del tempo, "Inizia sessione", le scorciatoie (Pianifica, Aurey, Materiale) e il "+": dove finiscono, e da dove si apre il Planner ("si apre dalla Home", ma in Home2 non c'è un ingresso)?
2. "Serie di studio" contraddice la regola scritta nel codice ("never a streak", `milestones.ts:14`, `progressi.tsx:346`): si tiene la serie, e la settima barra è domani?
3. In Home i riquadri data degli esami sono colorati per corso (rosa, terracotta, blu), mentre in Esami v2 sono verdi neutri e il caldo vale solo per "in ritardo"; il modello non ha un colore per corso. Quale regola vale?
4. "Oggi · 3 h 10 min · 2 sessioni pianificate": sono minuti pianificati o studiati, e contano solo le sessioni salvate o anche il piano calcolato?
5. I CFU compaiono in Home, Calendario e Agenda, ma nessun modulo v2 (Aggiungi esame, Onboarding) li chiede: si aggiunge il campo o si nasconde la riga quando manca?
6. "Materiali · 4 nuovi · da riordinare": oggi il materiale non si salva. Cosa vuol dire "nuovo" e "riordinare", e dove porta il tocco su Serie, Oggi e Materiali (la tavola non lo dice)?
7. La barra v2 ha solo icone, senza etichette, e icone SVG nuove al posto dei PNG ufficiali in `assets/images/tabIcons`: confermi?
8. Il tema scuro v2 (`#0c1310`, `#17211c`, `#e9f1ec`, verde `#5fc795`) è diverso da `theme.ts` (`#0b1512`, `#101c17`, `#f1f5f2`, `#2fa876`): si adotta la palette v2, e le testate verdi restano non scurite?
