# Examly — note per Claude Code

App di pianificazione dello studio per studenti universitari italiani: esami, argomenti,
piano giornaliero, calendario, e un'assistente (Aurey). Questo file è il contesto per
riprendere il lavoro: leggilo prima di toccare il codice.

## Stack e vincoli

- **Expo SDK 58**, React Native 0.88, **expo-router** (route tipizzate), Reanimated 4.7.1,
  react-native-svg, TypeScript.
- **Gira in Expo Go.** Niente moduli nativi fuori da quelli inclusi in Expo Go
  (per esempio `react-native-view-shot` non c'è): prima di aggiungere una dipendenza,
  verifica che funzioni in Expo Go o chiedi.
- **Backend in `server/`** (Vercel + Gemini). La chiave Gemini sta **solo** lato server,
  in `process.env.GEMINI_API_KEY`. Mai nel client, mai committata: è versionato solo
  `server/.env.example`, senza valori veri.
- Testi dell'interfaccia in **italiano**. Commenti nel codice in **inglese**, e spiegano
  il *perché* di una scelta, non il cosa.

## Comandi

- `npx tsc --noEmit` — deve dare **0 errori in `src/`**. Gli errori in `server/` vengono
  da dipendenze non installate (`cd server && npm install`), non dal codice.
- `npx expo lint` — ci sono **28 errori preesistenti** delle regole `react-hooks` del
  React Compiler (`use-countdown.ts` e altri). Non aggiungerne di nuovi.
- `cd server && npm test` — test del backend (node:test via `tsx`), `npx tsc --noEmit` lì
  deve dare 0 errori. Non toccare le migrazioni `supabase/migrations/0001–0004`: sono già
  applicate (le protegge l'hook `.claude/scripts/guard-edit.cjs`, come i file `.env`).
- Le route tipizzate stanno in `.expo/types/router.d.ts`, rigenerato da `npx expo start`.
  Dopo aver aggiunto una route, `tsc` può segnalarla come sconosciuta finché non riparte
  Expo.

## Formattazione

**Non c'è un `.prettierrc`.** Lanciare prettier con le impostazioni di default rovina i
file (virgolette doppie, righe a 80). Lo stile del progetto è:

```
npx prettier --single-quote --print-width 110 --bracket-same-line --trailing-comma all --arrow-parens always --write <file>
```

## Sistema di design

- Solo i token di `src/constants/theme.ts` (colori chiaro/scuro, spaziature, raggi,
  tipografia, `motion`). Niente colori scritti a mano nei componenti. Il riferimento
  è `docs/design-language.md`.
- Verde `accent` = azione e progresso. Famiglia `warm` (terracotta) = scadenze,
  "rimanda", "manca poco". I testi superano 4,5:1 di contrasto su ogni superficie:
  se cambi un colore, ricontrolla.
- Ogni animazione rispetta `useReducedMotion()`: con "Riduci movimento" attivo, niente
  transizioni.

## Regole imparate a caro prezzo

- **Mai `entering`/`exiting` di Reanimated.** Tolgono la vista dal flusso del layout e,
  su iPhone vero, le sezioni finivano sopra la barra di navigazione. Per le entrate si
  usa `FadeIn` (`components/ui/fade-in.tsx`); per riprodurla quando il contenuto cambia
  sul posto, le si dà una `key` che cambia (`<FadeIn key={selectedDate}>`). Per righe che
  si spostano o spariscono: `layout={LinearTransition…}`.
- **Mai annidare due `FadeIn`**: le entrate si sommano e la pagina sale il doppio.
  Mettile una accanto all'altra.
- **`<Link asChild>` rompe i Pressable che si stilizzano da soli** (es. `IconButton`):
  usa `router.push`.
- **Lo `style` di `Card` finisce sulla `Surface` interna**, non sul Pressable esterno:
  per `flex: 1` serve una `View` intorno.
- **Ogni schermata principale usa `ScreenScaffold`.** Le azioni dell'header
  (`headerActions`) stanno sulla riga del titolo, alla stessa altezza dei pulsanti
  della Home.
- **Le date si scelgono con `DateField` / `TimeField`**, mai scritte a mano. Sul web
  ripiegano da soli sull'inserimento testuale.
- **Dove compare la bolla di Aurey** si decide solo in `features/aurey/aurey-routing.ts`
  (`HIDDEN_EXACT` / `HIDDEN_PREFIXES`).
- **Cambio di tema**: `setThemeMode(mode, origin)` dove `origin` è il punto toccato. La
  transizione è in `features/theme/theme-context.tsx`, in due fasi: il disco copre,
  poi il buco SVG rivela. Lo scambio della palette avviene nel commit che monta la
  seconda fase, quindi non c'è mai un frame grezzo. Non riportare la seconda fase su
  un timer.
- **Regola del React Compiler**: modificare uno shared value o chiamare `setState`
  dentro il corpo di un `useEffect` viene segnalato. Gli schemi usati qui: animazione
  avviata al mount di un componente dedicato, oppure da un gestore di eventi o da un
  listener (es. `Appearance.addChangeListener`).
- **Git dall'ambiente remoto**: usa `git --no-optional-locks` per i comandi di sola
  lettura. Un `git status` normale crea `.git/index.lock` e, se poi non riesce a
  cancellarlo, blocca i commit successivi.

## Come lavorare con Claudio

- Rispondi in **italiano**. Distingui ciò che hai verificato da ciò che deduci: segna
  `[Unverified]` o `[Inference]` quello che non hai controllato, e se ti sbagli dillo
  apertamente.
- **Verifica misurando, non a occhio**: posizioni, colori, numero di fotogrammi di
  un'animazione, `tsc`. Una correzione non è fatta finché non l'hai misurata.
- Per i cambi grandi di interfaccia, prima **una preview** da guardare, poi il codice.
- **Non fare commit né push se non te lo chiede.** Prima di un commit controlla che
  non ci siano file sensibili e che `node_modules` e `.expo` siano esclusi.

## Dove siamo (revamp v2 — ondate)

Il revamp segue le ondate in `docs/revamp/ARCHITETTURA.md`. Le decisioni di design
stanno in `docs/revamp/DECISIONI.md`, la specifica visiva in `docs/revamp/DESIGN-SPEC.md`.

**Ondata 0 (prerequisiti): fatto**
- jest-expo aggiunto, test di unità su funzioni pure.
- Token v2: gruppo `hero`, `elevation`, `typeV2`, `radius.dateBox/hero/bar`, `spacing.section`.

**Ondata 1 (fondamenta + Home v2): fatto**
- Componenti condivisi: `HeroCard`, `HeroScene`, `HeroHeader` (`hero.tsx`), `SceneState`
  (`scene-state.tsx`), `Breathe` (`breathe.tsx`), `DetailScaffold` (`detail-scaffold.tsx`),
  `ExamDateRow` (`exam-date-row.tsx`).
- Home v2: hero con conto alla rovescia + `useCountUp`, bento Serie/Oggi/Materiali,
  "Prossimi esami" con riquadri data. Streak bars animate dal basso, bar di oggi respira.
- `IconButton` variante `glass`/`onHeader`; `Button` varianti `onHero`/`onHeroGhost`.
- `ProgressRing` prop `tone="onHero"`, `durationMs`, `delayMs`.

**Ondata 2 (Esami2 + dettaglio): fatto**
- Esami: lista con `NextExamCard` (hero verde), sezioni "Dopo"/"Passati" con `ExamListRow`.
- EsameDettaglio: `DetailScaffold` + `HeroHeader` (anello 96, conto giorni che sale,
  pillola "In ritardo" che respira, sintesi, bottone bianco). `SceneState` per errori.
- ArgomentoDettaglio (`topic/[topicId].tsx`) portato a v2: `DetailScaffold` + `HeroHeader` con ring padronanza, pillola status, "Studia"/"Fai il quiz". **Ondata 2 completa.**

**Ondata 3 (Calendario + Agenda + fogli evento + Aggiungi): fatto**
- RouteChart → `HeroCard` verde con barre bianche (`onHero` prop).
- `ErrorState` → `SceneState` in Calendario e Agenda.
- Pannello del giorno di Calendario → `AgendaTimeline`.
- Banner "Annulla" 4s in Agenda per moveSession e postponeTask.
- `HeroCard` + `ProgressRing` in cima a: CalendarioEvento create/edit, Aggiungi esame/corso/argomento/promemoria.
- Nota: ring live su ExamForm/TopicForm richiede refactor dei form — anello parziale (0→0.5→1) per ora.

**Ondata 4 (Sessione + Avvio + Sposta + Quiz + Planner): fatto, da verificare su device**
- Sessione: `HeroScene`, anello a 60 tacche (`features/session/session-focus.tsx`, `session-done.tsx`).
- Avvio/Sposta: fogli con `start-duration-picker.tsx` e `move-day-picker.tsx`.
- Quiz: `features/quiz/quiz-parts.tsx`; header nativo spento in `_layout.tsx`.
- Planner: `DetailScaffold` + `HeroHeader`, stati con `SceneState`.
- Aperti: `SceneState` `notFound` non gestisce il genere ("Sessione non trovata"; per ora `kind="empty"`) e ha la freccia, non la X;
  la conferma "Esci" della Sessione usa ancora `Alert` (ARCHITETTURA vuole un foglio);
  `AureySessionPanel` è chiaro sulla scena verde (contrasto da controllare);
  Avvio/Sposta hanno Annulla/Salva sia nella barra sia in basso;
  token mancanti: tessera vetro, `hero.barOnHero`, fontSize 10 di `route-chart`.

**Ondata 5 (Aurey + Personalizza + Onboarding a 5 passi): fatto, da verificare su device**
- `assistant.tsx` con `HeroHeader`; `assistant-style.tsx` (nuova, 4 aspetti Filo/Scintilla/Fumetto/Alba, `features/aurey/style-*`).
- Onboarding: benvenuto con logo che si disegna, passo Aurey (`aurey.tsx`), "Pronto" con bottone "Apri Examly" (lo status passa a onboarded solo lì). `ONBOARDING_STEPS = 5`.
- `SceneState` ora ha `feminine` e `closeIcon`.
- Aperti: la variante scelta in Personalizza è salvata ma `AureyMark`/orb/chat non la leggono (la schermata promette dove la si vedrà);
  `AureyThreadScope` non ha lo scope `topic` (usato da "Chiedi ad Aurey" in topic/esame, ricade nel thread globale);
  domande/risposte di esempio del passo Aurey sono testi inventati da confermare; token `hero.haloMintSoft` mancante.

**Ondate 6–7: non ancora avviate**
- Progressi/Profilo/Impostazioni/Materiali (6), tema scuro e verifica (7).

**Note sulle schermate attuali:**
- **Ogni schermata principale usa `ScreenScaffold`** tranne quelle di dettaglio v2
  (`exam/[examId].tsx`, futuro `topic/[topicId].tsx`) che usano `DetailScaffold`.
- Il colore warm dipende dal ritmo, non dai giorni: `features/exams/exam-pace.ts`,
  `PACE_LIMIT_PER_WEEK = 3` argomenti da consolidare a settimana.
- `components/ui/exam-card.tsx`, `exam-preview-sheet.tsx`, i vecchi file Home
  (`home-add-menu.tsx`, `what-to-study-card.tsx`, `use-today-plan.ts`, `milestones.ts`,
  `use-opening-moment.ts`) sono stati eliminati.

**Backend: identità, piano e limiti (`server/`)**
- Il server legge l'utente dal token Supabase (`Authorization: Bearer`, `server/lib/auth.ts`)
  e il piano dalla tabella `subscriptions` (migrazione `0005`, **scritta ma non ancora
  applicata**). `plan` e `installId` nel body non contano: mai fidarsi del client.
  Riga assente, scaduta o database in errore = Free. Token presente ma non verificabile = 503.
- Limiti al giorno: Aurey anon 10 / Free 30 / Pro 100 (`PRO_MESSAGES_PER_DAY` in
  `paywall/plans.ts` deve restare uguale); altri endpoint 20 / 200 / 200. Tutti in
  `server/lib/aurey/limits.ts`.
- `AUTH_REQUIRED` è **spento** di default: le app già installate non mandano il token.
  Si accende (`=1`) solo quando la maggior parte degli utenti si è aggiornata. Il livello
  "anon" è solo un ponte: la decisione di prodotto è login sempre obbligatorio
  (`docs/revamp/PORTING-HANDOFF.md`).
- Senza `UPSTASH_REDIS_REST_*` in produzione l'AI risponde 503 (fail-closed, voluto).
- `subscriptions` non va mai nel sync del client (`TABLE_ORDER`): la scrive solo il server
  con la service role, che sta solo su Vercel.
- Il sync è "il telefono vince": non c'è merge tra due dispositivi né tombstone (decisione
  di prodotto aperta). `account_providers` è chiamabile da anon e permette di scoprire le
  email registrate: serve una route sul server.

**In sospeso (decisioni di prodotto):**
- Prezzi e durata della prova; limite 30 messaggi piano Free; `topic.weight` nella %.
- Onboarding con lettura del programma del corso.
- Formati del materiale (PDF, audio, video, link).

# Agent Team Protocol & Work Delegation

All'avvio o alla ricezione di una richiesta, opera come **Main Agent (Team Lead)** ed esegui questa sequenza:

## 1. Analisi & Shared Task List
Crea una lista di task organizzata per dipendenza:
1. **Design & Architettura**: Assegna a `@Designer` e `@Architect`.
2. **Database & Schema**: Assegna a `@DBSpecialist`.
3. **Sviluppo Backend**: Assegna a `@BackendDev`.
4. **Sviluppo Frontend**: Assegna a `@FrontendDev`.
5. **Integrazione & Supporto**: Assegna a `@Coder`.
6. **Testing & QA**: Assegna a `@Tester`.

## 2. Flusso di Esecuzione Parallelo / Sequenziale
- **Fase 1 (Design & DB)**: `@Designer` definisce l'interfaccia mentre `@DBSpecialist` crea le tabelle.
- **Fase 2 (Backend & Frontend)**: `@BackendDev` e `@FrontendDev` lavorano in parallelo basandosi sulle specifiche di Fase 1.
- **Fase 3 (Verifica)**: `@Tester` esegue la suite di test e valida l'output complessivo.

I subagents comunicano le dipendenze tra loro tramite il canale condiviso e aggiornano lo stato dei task prima di passare alla fase successiva.
## PM2 Services

| Port | Name | Type |
|------|------|------|
| 8081 | examly-8081 | Expo (Metro + web) |
| 3000 | examly-api-3000 | Vercel dev (server/) |

**Terminal Commands:**
```bash
pm2 start ecosystem.config.cjs   # First time
pm2 start all                    # After first time
pm2 stop all / pm2 restart all
pm2 start {name} / pm2 stop {name}
pm2 logs / pm2 status / pm2 monit
pm2 save                         # Save process list
pm2 resurrect                    # Restore saved list
```
