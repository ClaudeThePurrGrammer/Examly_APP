# Porting artifact -> codice: passaggio di consegne (2026-10-10)

Scritto dal Team Lead (sessione Claude cloud) per riprendere il lavoro in Claude Code.
Regole: CLAUDE.md e docs/revamp/DECISIONI.md vincono. Niente commit/push senza richiesta.
Le righe senza etichetta sono verificate leggendo il codice; [Unverified]/[Inference] = non misurato.
Nessun file di codice e' stato modificato in questa fase (solo audit).

## Baseline
- `npx tsc --noEmit`: 0 errori in `src/`.
- Jest: 43/45. I 2 falliti sono in `src/features/home/home-summary.test.ts` solo perche' il TZ del sistema non e' Europe/Rome (con `TZ=Europe/Rome` passano). Fix: TZ nello script `test` o globalSetup.
- Lint: NON misurato (atteso 28 errori preesistenti). Lanciare `npx expo lint` a mano.

## Fonte di verita' del design
- Pagine artifact di riferimento (51 .dc.html, sola lettura) in `docs/design-v2/artifact/`, con `INDICE.md` (come leggerle + mappa pagina -> file del codice). Sono aggiornate al 2026-10-10 (artifact v90) e includono gli stati nuovi: HomeErrore, HomeVuota, EsamiErrore, EsamiVuoto, CalendarioErrore, ProfiloCaricamento, ImpostazioniCaricamento, CalendarioModificaCaricamento.
- `docs/design-v2/screens/*.md` e' l'export vecchio del 8 ott: in caso di conflitto vince `artifact/`.
- Riga "Personalizza Aurey" in Impostazioni: proposta nuova, non nel codice originale (vedi Impostazioni.dc.html).
- Non incluse: i Scuro-* (si rigenerano; dipendono dalla decisione 1) e gli stub da 4K gia' coperti da SceneState.
- Come usarle: aprire la pagina, leggere `<helmet>` (px, colori, durate), template (copy italiano esatto) e `class Component` (logica/timer/soglie). Tradurre in RN con i token di theme.ts; non copiare l'HTML.
- Per ogni schermata del piano: leggere PRIMA la pagina corrispondente (tabella in INDICE.md), poi il codice, poi correggere lo scarto elencato sotto.

## Decisioni ancora aperte (chiedere a Claudio)
1. Palette scura: theme.ts/DECISIONI #2 (bg #0c1310, card #17211c, accent #5fc795) vs pagine `Scuro-*` (bg #0a100d, card #151e19, accent #62c996, testate verdi scurite). Contrastare prima di scegliere.
2. Testata Profilo (alta, indietro+ingranaggio, niente titolo grande): DetailScaffold adattato?
3. Materiale "riordinato" quando gli si assegna esame/argomento (proposta) o tasto esplicito.
4. Nuovo `ConfirmSheet` (tasto warm pieno + Annulla) al posto degli Alert; ContextMenuSheet non basta.
5. Via libera a procedere con la Fase 2 (ordine sotto).

## Audit: conformita' codice vs artifact (elementi conformi / controllati, confronto statico)
Home 9/10 | Esami lista 3/9 | Dettaglio esame 8/16 | Dettaglio argomento 5/11 | Calendario 5/12 | Agenda 3/8 | Aggiungi 2/9 | Sessione 5/9 | Avvio 3/6 | Sposta 4/6 | Quiz 5/8 | Planner 5/9 | Aurey 4/8 | Personalizza 6/8 | Onboarding 8/14.

### Divergenze piu' gravi (file)
1. Esami lista NON e' v2: `src/app/(tabs)/esami.tsx`, `next-exam-card.tsx` (Card legacy), `exam-list-row.tsx` (niente riquadro data, niente menu). CLAUDE.md dice "Ondata 2 fatta": e' falso nel codice. Titolo senza `titleStyle`/eyebrow.
2. Onboarding passi 2-5 senza testata verde: `step-layout.tsx:28-52` (solo il passo 1 usa HeroScene).
3. Scope Aurey `topic` ignorato: `aurey.types.ts:57` (AureyThreadScope senza topic), `aurey-store.ts:12`, `assistant.tsx:33-38`, `aurey-routing.ts:84-88`; chiamanti `exam/[examId].tsx:137`, `topic/[topicId].tsx:183`.
4. Aspetto Aurey (Personalizza) salvato ma non letto: `getAureyMarkVariant` solo in `assistant-style.tsx:31`; AureyMark/orb(`aurey-orb.tsx:216`)/bubble(`aurey-bubble.tsx:283`)/chat(`aurey-chat-view.tsx:694`) non lo usano.
5. Aggiungi: Salva in basso con motivo disabilitato, conferma "Esame aggiunto" con passi successivi, anteprima live, anello che si chiude (`add/exam.tsx:38-66`; `calendar-event/create.tsx:127` anello fisso a 0), shake campo con errore.
6. Alert dove il design ha fogli: `calendario.tsx:157`, `session/[sessionId].tsx:132`, `settings.tsx:81,91`, `aurey-message-bubble.tsx:49`.
7. Planner: `planner.tsx:197-217` ActivityIndicator + lista statica; design = sei punti "Cosa considera Examly" che si accendono ogni 240 ms.
8. `features/aurey/aurey-session-panel.tsx:56` anima senza `useReducedMotion` (violazione); inoltre pannello chiaro su scena verde.
9. Dettaglio esame (`exam/[examId].tsx`): mancano etichetta "pronto" (:233-242), frase ritmo `computeExamPace().line`, tetto 6 righe + "Mostra tutti" (:361), menu ⋯ per riga, "Aggiungi" con icona; stagger 60/120 vs 120/180.
10. Dettaglio argomento (`topic/[topicId].tsx`): Card legacy (:395,:511), SectionHeader con icona, bottoni impilati (:345-348), nessun "Salvato" (:445), manca etichetta "padronanza".
Altre: Calendario senza titleStyle/eyebrow, barre senza bandierina/numero giorno/animazione ingresso, pannello giorno senza card, giorno vuoto = "Niente in programma." invece della scena `EMPTY` (copy.ts:212); Agenda senza sessioni raggruppate; Quiz cambio domanda 560 ms/12 px vs 240 ms/6 px.

### Stati errore/vuoto
- Home/Esami errore: usano `ErrorState` (`index.tsx:81`, `esami.tsx:134`) invece di SceneState verde con titolo di pagina visibile e tab bar. SceneState ha sempre il back (`scene-state.tsx:62-70`): servono prop `title`/`hideBack` per le tab.
- Calendario/Agenda errore: SceneState dentro ScreenScaffold (`calendario.tsx:222`, `agenda.tsx:205-209`): probabile doppio indietro, titolo mancante, `flex:1` in ScrollView [Inference]. Fix: renderlo a livello schermata (come `exam/[examId].tsx:80`) con la variante tab.
- Home/Esami vuoto: copy identica, ma EmptyState usa logo libro 76 px + bottone con icona `plus`; design: cerchio 56 + icona 24, titolo 17, testo 14, bottone h48 senza icona, centrato (padding-bottom 140). Esami: sottotitolo "0 esami" nel vuoto da verificare.

### Open item wave 4/5 (CLAUDE.md)
- RISOLTO: SceneState notFound (genere + X): aggiornare la riga in CLAUDE.md.
- APERTI: Alert "Esci" Sessione; contrasto AureySessionPanel (variante hero: glassFill + hero.on); Annulla/Salva duplicati in Avvio (`session/start/[topicId].tsx:55,91`) e Sposta (`session/move/[sessionId].tsx:65,120-121`); token `hero.barOnHero`/`barOnHeroMuted` (route-chart.tsx:113,206), `hero.haloMintSoft`, token per fontSize 10 (`route-chart.tsx:216`, `day-strip.tsx:143`), tessera vetro; Personalizza non letta; scope `topic`.

## Wave 6 (non avviata): Progressi / Profilo / Impostazioni / Materiali
### Progressi (`src/app/(tabs)/progressi.tsx`, `src/features/progress/use-progress-data.ts`)
eyebrow "N esami · M argomenti" + `titleStyle={typeV2.pageTitle}`; gap sezioni 18; hero verde "Preparazione media" (HeroCard shadow hero, ProgressRing tone="onHero" 800 ms delay 260, useCountUp 800 ms) con barra segmentata 3 segmenti (8 px, gap 3) + legenda toccabile che filtra (soglie m<=1 attenzione, 2 in corso, >=3 consolidato: verificare `topicStatus`); sezione Esami (ProgressBar tono warm + height 6 + chevron + "in ritardo" da `exam-pace.ts`); chip filtro per esame (nomi corti: regola da decidere); `TopicRow` variante a 4 tacche 18x5 + puntini (variante, non sostituzione); primi 5 + "Mostra tutti (N)"; togliere "Tempo di studio" (va nel Profilo); scheletro e errore SceneState variante tab; entrate 0/60/120.
### Profilo (`src/app/profile.tsx`)
HeroHeader alta con libro in rilievo (6 path icona Home), monogramma 64x64 raggio 22, matita glass 40, indietro + ingranaggio (-> `/settings`, oggi Impostazioni e' irraggiungibile dalla UI), capsula Sessioni/Studiate/Preparazione sovrapposta (-34), Obiettivi modificabili (foglio con priorita' radio, stepper ritmo 15 min 30m-6h, `DateField`; serve scrittura preferenze in `preferences.service.ts` [Unverified esista]), Tempo di studio con 7 barre Lun-Dom (serve dato minuti pianificati per giorno), scheletro, errore SceneState.
### Impostazioni (`src/app/settings.tsx`)
HeroHeader (titolo 32/38: nuovo token), tessere Aspetto Chiaro/Scuro/Automatico con `setThemeMode(mode, origin)`, `Toggle` Reanimated 51x31 al posto di Switch nativo (`list-row.tsx:111`), righe v2 icona 36/12 con gradiente, riga "Personalizza Aurey" -> `/assistant-style`, `ConfirmSheet` al posto degli Alert (:81,:91), "Cancella dati" in warm non danger, try/catch nel load (:44-58) + SceneState errore, scheletro.
### Materiali (`src/app/materials.tsx`, `src/services/materials.service.ts`)
Gia' ok: tipi `Material`, difficolta' 1-5 (client somma +1 alla risposta server 0-4), addMaterial/getMaterials/markMaterialOrganized, `countUnorganizedMaterials` in home-summary.ts, completeSession/reopenSession. Nessuna migrazione Supabase necessaria (storage locale).
Da fare: nessun chiamante di `markMaterialOrganized`; `examId`/`topicId` mai valorizzati (passarli da `exam/[examId].tsx:417`, `topic/[topicId].tsx:429` via useLocalSearchParams); bug `materials.tsx:76-85`: setResult prima di addMaterial, errore di salvataggio mescolato all'analisi, duplicati a ogni "Analizza" -> salvare una volta per risultato, errore salvataggio non bloccante; UI v2 (contatore caratteri, "Prova con un esempio", "Materiale analizzato" + "Modifica", 5 segmenti `i < difficulty`, "Analizza un altro testo", SceneState); aggiungere getMaterialById/updateMaterial/deleteMaterial/getMaterialsForTopic + `materials.service.test.ts`; `completeSession` non passa `actualMinutes` (`progressi.tsx:340`, `session/[sessionId].tsx:186`).

## Token da aggiungere in theme.ts (annunciare prima di lavorare in parallelo)
hero.emboss*, hero.backOnHeaderStrong (0.72), hero.barOnHero/barOnHeroMuted, hero.haloMintSoft, themePreview.*, toggleOff track, elevation.capsule, typeV2.settingsTitle 32/38, typeV2.micro (10), eventuali accentWash 0.08 e barre 0.38/0.62.

## Piano suggerito (ruoli in .claude/agents/, insiemi di file disgiunti)
0. Token + componenti condivisi (progress-bar warm, topic-row ticks, scene-state variante tab, list-row v2, toggle, confirm-sheet, skeleton).
1. Esami lista + Onboarding 2-5.
2. Aggiungi (gate Salva, conferma, anteprima) + Aurey (scope topic, lettura Personalizza).
3. Calendario + Agenda (+ stati errore/vuoto).
4. Progressi, Profilo, Impostazioni, Materiali.
5. Wave 7: dark pass (dopo decisione 1) + Tester: tsc 0 errori in src/, lint <= 28, jest verde, reduced motion, contrasti >= 4.5:1, verifica su dispositivo.
Verifica = misurare, non a occhio. Formattazione: prettier con le opzioni di CLAUDE.md.

## Aggiornamento 2026-10-12 (Team Lead): Wave 6 scritta, da provare su device
Fatto su disco (non committato): Progressi (`src/app/(tabs)/progressi.tsx` + `src/features/progress/*`), Profilo (`src/app/profile.tsx` + `src/features/profile/*`, `updatePreferences` in preferences.service.ts), Impostazioni (`settings.tsx` + `src/features/settings/*`, token `themePreview`/`elevation.avatar` in theme.ts), Materiali (`materials.tsx`, `materials.service.ts` + test, `src/features/materials/*`, parametri examId/topicId da exam/topic), Sessione (ConfirmSheet al posto di Alert, Avvio/Sposta senza barra duplicata, AureySessionPanel chiaro).
Verificato: `tsc` 0 errori in src/; jest progress 17/17; prettier applicato. NON verificato: expo lint, jest completo (non termina su questo mount: lanciare `npm test` a mano con TZ=Europe/Rome), tutto il visivo.
Bug trovato su iOS: `transformOrigin` stringa con z ("50% 50% 0") lancia "Transform origin must have exactly 3 values": usare l'array `['50%','50%',0]` (corretto in style-mark.tsx, progress-hero.tsx, profile-motion.tsx).
Ancora aperti: SessionFocus senza transizione 400 ms delle tacche; useEffect di aurey-session-panel.tsx scrive shared value/setState nel corpo (regola React Compiler); Materiali senza UI per assegnare esame/argomento dopo l'analisi (non nel design); toast di conferma in Impostazioni; Wave 7 (palette scura, contrasti, reduced motion, device).

## Round 12 Oct (Aggiungi header, Sessione, Planner, Aurey quick sheet)
- Aggiungi evento: "Annulla" as absolute overlay + fade, ScrollView paddingTop 68 (`add-sheet.tsx`).
- Sessione: countdown clipping fix, tick/arc timing, no useEffect (`session-focus.tsx`, `aurey-session-panel.tsx`). Open: align `typeV2.countdown` in `theme.ts` (64/68 semibold -0.04em) and drop the local override.
- Planner: six "considers" rows lit every 240 ms (`considers-card.tsx`); min hold 6x240 ms is a decision to confirm.
- Aurey quick sheet: rounded background layer clips, content is an unclipped sibling; chip not clipped; retry no longer duplicates the user message (`aurey-retry.ts`, used by chat view and service); copy menu now `ContextMenuSheet`.
- Checks: full `tsc --noEmit` has 0 errors in `src/` (only `server/` errors: missing `@vercel/node` / node types); prettier --check OK on the Aurey files. Not run: jest (mount too slow), `expo lint`, any device test.
- To do by hand: delete `tsconfig.tmpcheck.json`; run `npm test` (TZ=Europe/Rome) and `npx expo lint`; test `ContextMenuSheet` inside the Aurey Modal on iOS and Android.

## Ondata 7 (12 Oct): chiusa lato codice, da provare su device
- Palette scura: DECISO di tenere `theme.ts` (non le Scuro-*). Contrasti misurati (WCAG): theme.ts testo secondario `textSubtle` 5.10:1 sul worst case (muted), Scuro 4.69:1; tutti >= 4.5:1 in entrambe; differenze di colore minime ([Inference] non percepibili). Nessun cambio ai colori.
- Reduced motion: controllato per grep; i file senza hook diretto passano da `FadeIn`, `Skeleton`, `QuickReveal`/`QuickLeave`, `AureyMark` (spin spento), che lo rispettano. Nessun `entering`/`exiting`. Unici hex fuori da theme.ts: maschera SVG bianco/nero in `theme-context.tsx` (funzionale, non colore UI).
- Sessione: nuovo token `typeV2.dialCountdown` (64/68 semibold -2.56); `typeV2.countdown` (76/80 bold) resta per la Home. Override locale rimosso da `session-focus.tsx`.
- NON verificato: jest, `expo lint`, device (iOS/Android), `ContextMenuSheet` nel Modal di Aurey.
- Aperti non-Wave-7: Materiali (assegnare esame/argomento), toast Impostazioni, stati vuoti Home/Esami, errore Calendario/Agenda, Quiz 560ms/12px vs 240ms/6px, Aggiungi vs altre pagine Aggiungi*.

## Foto profilo (12 Oct) — scritta, da provare su device

- Dipendenze: `expo-image-picker ~57.0.20`, `expo-file-system ~57.0.7` (copiate in `node_modules` da una installazione su disco locale; eseguire `npx expo install expo-image-picker expo-file-system` per allineare lockfile). Plugin `expo-image-picker` in `app.json` (solo permesso foto).
- `src/features/profile/avatar-photo.ts`: `pickAvatarPhoto` (galleria, ritaglio quadrato, copia in `Paths.document` come `avatar-<timestamp>.jpg`), `avatarPhotoUri`, `removeAvatarPhoto`. Nel profilo si salva solo il NOME del file (`AvatarChoice.photo`): il percorso assoluto non è stabile tra aggiornamenti.
- `Avatar` disegna la foto se il file esiste, altrimenti ricade su colore/simbolo/iniziali. `ProfileEditSheet`: sezione "Foto" (Scegli/Cambia/Rimuovi); colore e simbolo si nascondono con una foto.
- Pulizia file: foto scelta e non salvata → cancellata alla chiusura dello sheet o alla sostituzione; foto sostituita dopo il salvataggio → cancellata; "Cancella i dati e ricomincia" (`resetOnboarding`) cancella anche il file.
- Non verificato: API `File.copy/delete/exists` di expo-file-system 57 (confermata solo dai `@deprecated` in `legacyWarnings.d.ts` + tipi), comportamento del picker su Android/iOS, Expo Go, jest/lint.

## #51 Accesso con Supabase (12 Oct) — scritto, da provare su device

- Decisioni dell'utente: login SEMPRE obbligatorio (Free e Pro), provider Supabase Auth, Google + Apple + email con verifica, migrazione dei dati locali sull'account (NON ancora fatta).
- Dipendenze: `@supabase/supabase-js ^2.117.3`, `expo-web-browser ~57.0.3`, `react-native-url-polyfill ^4.0.0` (copiate in `node_modules` da installazione su disco locale: lanciare `npm install`). Variabili: `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` (vedi `.env.example`).
- `src/services/supabase.ts` (client, null se mancano le variabili), `src/features/auth/` (`auth-store` stato sessione come lo store onboarding, `auth-actions` signIn/signUp/resend/OAuth/signOut con messaggi italiani, `auth-logic` + test), `src/app/auth/{_layout,index,callback}.tsx`.
- `_layout.tsx`: guardie in ordine auth → onboarding → app; splash tenuto finché la sessione non è letta.
- Flusso: email = registrazione → schermata "Controlla la tua email" → link `examly://auth/callback?code=…` → scambio PKCE. Google/Apple = OAuth web con `WebBrowser.openAuthSessionAsync`.
- In sviluppo senza variabili: pulsante "Continua senza account (solo sviluppo)" (solo `__DEV__`).
- Da fare lato Supabase (dashboard, non codice): creare il progetto, applicare `supabase/migrations/0001_init.sql`, URL Redirect `examly://auth/callback` (e quello di Expo Go `exp://…/--/auth/callback`), attivare "Confirm email", configurare provider Google e Apple.
- NON fatto: reset password (serve una schermata per la nuova password), Sign in with Apple nativo (`expo-apple-authentication`, richiede dev build), logout/cancellazione account (#53), sync e migrazione dati locali → account, scelta di cosa succede ai dati locali quando entra un altro utente sullo stesso telefono.
- Non verificato: tutto il flusso su device, tsc pulito in `src/`, jest/lint non eseguiti.
- Formattazione: usare SEMPRE le opzioni di CLAUDE.md (senza, prettier mette virgolette doppie).

## Login nell'onboarding, grafica e logout (12 Oct) — scritto, da provare su device

- Il login è ora il passo 2 dell'onboarding (6 passi: Benvenuto, Accesso, Semestre, Studio, Aurey, Pronto). `ONBOARDING_STEPS = 6`; `semestre/studio/aurey/pronto` rinumerati 3/4/5/6; l'alone verde "aurey" ora è a `step === 5`.
- `StepLayout.step` è opzionale: senza `step` niente progresso, niente "Passo n di N", niente tasto indietro (usato dal login per chi ha già fatto l'onboarding e ha fatto "Esci").
- `src/features/auth/auth-flow.tsx` (`AuthFlow`): intestazione verde + foglio bianco; Accedi/Registrati con `SegmentedControl`, Google/Apple, divisore, email+password, pulsante grande fissato in basso; stati "Sei dentro" (già con sessione, onboarding) e "Controlla la tua email". Haptics success/error. `src/app/onboarding/accesso.tsx` (step 2) e `src/app/auth/index.tsx` (senza step).
- Guardie in `_layout.tsx`, nell'ordine: `onboarding` (!onboarded), `auth` (!signedIn), app (signedIn && onboarded). L'ordine decide la prima schermata; `auth` resta raggiungibile senza sessione perché il link di conferma email (`examly://auth/callback`) funzioni anche a metà onboarding.
- Logout: Impostazioni → Account → "Esci dall'account" (con email) + `ConfirmSheet`. Esce solo dalla sessione: i dati locali RESTANO sul telefono (nessuna separazione per utente finché non c'è la sincronizzazione).
- I pulsanti Google/Apple sono testuali, senza logo: per la pubblicazione vanno messi i marchi ufficiali dei provider scaricati dai loro brand kit [Unverified: requisiti degli store].
- Non verificato su device: tutto, in particolare l'ordine delle guardie al primo avvio e il rientro dal link email in onboarding.

## Login: logo, animazioni, segnaposto marchi (13 Oct) — scritto, da provare su device

- `AuthFlow` ora ha `DrawnLogo` (il marchio che si disegna a tratti, lo stesso del benvenuto) come `visual` dell'intestazione verde, anche negli stati "Controlla la tua email" e "Sei dentro".
- Scossa laterale del modulo (≈250 ms, `withSequence`) + haptic di errore quando i dati non sono validi o il server rifiuta; saltata con "Riduci movimento".
- Marchi Google/Apple: NON disegnati nel codice. `src/features/auth/provider-marks.tsx` ha due costanti (`GOOGLE_MARK`, `APPLE_MARK`) a `null`: scaricare gli asset ufficiali dai brand kit, metterli in `assets/images/auth/` e puntarle con `require`. Finché sono `null` i pulsanti sono solo testo.
- `signInWithProvider` stampa in console (solo `__DEV__`) `[auth] redirectTo = …`: quel valore va nei Redirect URLs di Supabase; se manca, il browser finisce su `localhost` (Site URL di default).
