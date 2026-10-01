# Examly — Design Language

Documento di sola progettazione. Nessun codice è stato modificato per produrlo: è
il risultato della lettura di tutte le schermate in `src/app`, di tutti i
componenti in `src/components/ui` e di `src/constants/theme.ts` così come sono
oggi (SDK 57, Expo Router, React Native 0.86, Reanimated 4, Gesture Handler
2.32, target Expo Go su dispositivo reale).

---

## 1. Principi

Examly deve **sentirsi organizzata e fluida come le app di sistema Apple**
(Salute, Promemoria, Fitness, Impostazioni) — gerarchia chiara, una sola cosa
grande per schermata, liste "inset grouped", transizioni che rispondono al
tocco invece di limitarsi a comparire — ma **senza travestirsi da app Apple**.

Questo significa, in ordine di priorità:

1. **Identità cromatica non negoziabile.** Il verde "maturità" (`#1e6f4c`
   chiaro / `#2fa876` scuro) resta l'unico colore di accento in tutta l'app.
   Non introduciamo il blu di sistema iOS, non usiamo SF Symbols, non copiamo
   icone o glifi Apple: il set di icone resta quello disegnato a tratto unico
   in `src/components/ui/icon.tsx`.
2. **Tipografia Inter, non San Francisco.** Adottiamo la *scala* tipografica
   in stile iOS (i rapporti dimensione/line-height/peso), non il font. Inter è
   già la voce di Examly e resta tale.
3. **Struttura prima della decorazione.** Le app Apple citate comunicano
   gerarchia con spaziatura, raggruppamento e tipografia — quasi mai con
   ombre pesanti o gradienti. Examly resta su questa disciplina, ma la
   separazione ora la fa la **profondità** (ombra verde larga e bassa su
   pagina appena tinta), non il bordo hairline, e i raggi sono quelli della
   scala §2 rivista: si preme → pillola, contiene → 14 / 20 / 28. Il vecchio
   base da 6px faceva leggere ogni controllo come un rettangolo con gli
   angoli limati.
4. **Un'azione primaria per schermata.** Ogni schermata deve avere un solo
   invito all'azione visivamente dominante; tutto il resto è secondario o
   testuale.
5. **Aggiungere e modificare non aprono mai una pagina piena.** Sono sempre
   uno sheet che sale dal basso, con manico, titolo e chiusura esplicita —
   mai una nuova rotta a schermo intero (eccetto i flussi immersivi:
   sessione di studio e quiz, che sono *esperienze*, non moduli di dati).
6. **Niente asset o glifi Apple.** ~~Blur e Liquid Glass (dove verificati per
   Expo Go, vedi §7) si usano come *materiale*~~ — **superato**: il materiale
   traslucido è stato rimosso (vedi §9). Le barre e gli sheet sono superfici
   piene in `colors.card`; la profondità la danno ombra e tono dello sfondo,
   non il blur.

---

## 2. Mappa di navigazione — attuale e proposta

### 2.1 Struttura attuale

```
Stack radice (headerShown: true di default, header nascosto per (tabs))
├─ onboarding/*              stack senza header, 4 step (proprio, non toccato in questa fase)
└─ (protetto, post-onboarding)
   ├─ (tabs)  — Tabs, headerShown:false ovunque
   │   ├─ index        Home
   │   ├─ calendario    Calendario
   │   ├─ esami         Esami
   │   └─ progressi     Progressi
   ├─ exam/[examId]              stack, header nativo con titolo
   ├─ topic/[topicId]            stack, header nativo con titolo
   ├─ session/[sessionId]        stack, presentation: fullScreenModal
   ├─ quiz/[topicId]             stack, presentation: fullScreenModal
   ├─ planner                    stack, header nativo "Planner AI"
   ├─ assistant                  stack, header nativo "Assistente"
   ├─ materials                  stack, header nativo "Materiale di studio"
   ├─ settings                   stack, header nativo "Impostazioni"
   ├─ profile                    stack, header nativo "Profilo"
   └─ add/exam, add/course, add/task
                                 stack, presentation: modal (pagina intera che scorre dal basso)
```

Punto debole strutturale: **le 4 tab non rappresentano l'intera IA
dell'app**. Planner AI, Assistente e Materiale di studio — tre feature che il
brief prodotto tratta come portanti (l'AI è il differenziatore di Examly) —
sono raggiungibili solo da una lista "Altro" in fondo alla Home, allo stesso
livello di "Aggiungi corso" o "Aggiungi task". Sono trattate come utility,
non come prodotto.

### 2.2 Proposta

**Tab bar — lasciare a 4, ma cambiare cosa rappresentano.** Aggiungere una
quinta tab romperebbe la fluidità (5 è già il tetto Apple prima che la barra
si affolli su schermi stretti) e Home/Calendario/Esami/Progressi restano i
quattro assi con cui uno studente pensa al proprio semestre. La correzione è
*dentro* la Home, non nella tab bar:

| Oggi | Proposta |
|---|---|
| Tab bar: Home · Calendario · Esami · Progressi | **Invariata** — è già corretta, rispecchia Salute/Fitness (poche tab, ciascuna un dominio di dati) |
| Planner AI, Assistente, Materiale: voci nella lista "Altro" in fondo alla Home | **Sezione propria in cima alla Home**, subito sotto l'header, come una riga di scorciatoie in stile "widget" (icona + etichetta, 3 riquadri affiancati) — non più mescolate con "Aggiungi corso"/"Aggiungi task" |
| "Altro" in fondo alla Home | Ridotta alle sole azioni di gestione dati: **Aggiungi esame, Aggiungi corso, Aggiungi task** — coerente col nome "Altro" |

**Stack → resta stack** per le schermate di navigazione profonda e lettura:
`exam/[examId]`, `topic/[topicId]`, `planner`, `assistant`, `materials`,
`settings`, `profile`. Sono destinazioni, si naviga *verso* di esse e si
torna indietro: il pattern nativo a pila è corretto e va mantenuto.

**Full screen modal → resta full screen modal** per `session/[sessionId]` e
`quiz/[topicId]`: sono esperienze immersive a tempo (timer, domanda per
domanda), esattamente come una sessione di allenamento in Fitness o un
timer in Salute occupano tutto lo schermo. Non sono form, non diventano
sheet.

**→ Sheet, mai pagina piena** per ogni creazione/modifica:

| Oggi | Diventa |
|---|---|
| `add/exam.tsx`, `add/course.tsx`, `add/task.tsx` — rotte stack separate, `presentation: 'modal'` (pagina intera) | **`BottomSheet`** aperto sopra la schermata chiamante, stesso componente già usato in `calendario.tsx` per creare/modificare scadenze, lezioni e task |
| Modifica profilo (`profile.tsx`) — uso corretto di `Modal` (dialogo centrato) | Invariato concettualmente, ma valutare `BottomSheet` per coerenza: un dialogo centrato per 3 campi di testo è cognitivamente un caso diverso da uno sheet-form; **è l'unica eccezione accettabile** perché è breve e non ha liste annidate |
| Sheet di dettaglio/modifica evento in Calendario | **Già corretto** — è il modello da replicare ovunque |

Il risultato: Examly ha **un solo pattern di "aggiungi/modifica"** in tutta
l'app (lo sheet con manico, titolo, chiusura in alto a destra), invece di tre
varianti (sheet in Calendario, pagina modale per esami/corsi/task, dialogo
centrato per il profilo).

---

## 3. Problemi per schermata

| Schermata | Problema attuale | Correzione |
|---|---|---|
| **Home** (`(tabs)/index.tsx`) | Planner AI, Assistente, Materiale — le feature AI portanti — vivono in una lista "Altro" indistinguibile da "Aggiungi corso" | Sezione propria in alto, vedi §2.2 |
| **Home** | La Home disegna il proprio inset (`insets.top + spacing.xl`) e un titolo `variant="title"` (24px) mentre altre schermate stack usano l'header nativo per lo stesso ruolo — due sistemi di "titolo pagina" nell'app | Adottare il pattern "Large Title che si riduce allo scroll" per **tutte** le schermate senza header nativo (Home, Calendario, Esami, Progressi), vedi §5 |
| **Home** | 5 `FadeIn` in sequenza (focus, cosa studiare, prossimi, progressi, altro) con delay 0/50/100/150/200ms: la cascata è corretta ma la card "Cosa devo fare?" (la feature differenziante, per commento del codice stesso) ha lo stesso peso visivo delle altre tranne un bordo accent — rischia di perdersi in uno scroll lungo | Mantenere l'enfasi del bordo accent ma valutare di **fissarla appena sotto l'header**, prima del "Focus" — è la prima domanda che uno studente si fa aprendo l'app |
| **Calendario** | Header composto a mano (`Text variant="title"` + `IconButton`) diverso dal pattern Home (stesso ruolo, markup diverso) | Uniformare sotto lo stesso pattern di pagina (§5) |
| **Calendario** | `SegmentedControl` Mese/Settimana + doppia riga di navigazione mese (`IconButton` sx/dx) creano **3 righe di controlli** prima di vedere un solo evento | Valutare di unire "nome del mese" e le frecce prev/next nella stessa riga del segmented control (pattern Calendario di Fitness/Salute: mese e frecce sulla stessa riga della vista) |
| **Calendario** | Il titolo del giorno selezionato è un `label` maiuscolo (12px) mentre altrove i titoli di sezione usano `SectionHeader` — variante isolata, non riusa il componente esistente | Sostituire con `SectionHeader` (senza icona) per coerenza |
| **Esami** | Corretto: `FlatList`, header con `IconButton`, `ExamCard` con stagger — è la schermata più vicina al pattern proposto già oggi | Nessuna correzione strutturale; solo allineare il titolo al pattern comune (§5) |
| **Progressi** | 4 sezioni impilate (Generale, Esami, Argomenti, Tempo di studio) sono concettualmente 4 "gruppi inset" ma sono rese con `Card` (bordo + ombra sm) invece che come vero **inset grouped** (righe unite in un solo blocco, separate da hairline) — l'effetto visivo oggi è "4 card" non "1 lista a sezioni" | Applicare il pattern inset-grouped (§5) in modo coerente: `Card padded={false}` con righe interne, come già fatto per "Argomenti" ma non per "Esami" |
| **Progressi** | `ArgomentiSection` usa già `Card padded={false}` (inset grouped corretto); `EsamiSection` nella stessa schermata usa `Card` pieno con divider fatti a mano — due stili di lista nella stessa pagina | Convergere entrambe le sezioni sullo stesso stile di riga (quello di `TopicRow`/`ArgomentiSection`) |
| **Esame · dettaglio** (`exam/[examId].tsx`) | **Titolo duplicato**: l'header nativo dello Stack mostra già `exam.name` (`Stack.Screen options={{ title: exam.name }}`), e subito sotto il corpo ripete `<Text variant="title">{exam.name}</Text>` più il nome del corso | Rimuovere il titolo duplicato dal corpo quando l'header nativo è presente; lasciare nel corpo solo ciò che l'header non mostra (corso, in questo caso, come sottotitolo dell'header o riga separata) |
| **Argomento · dettaglio** (`topic/[topicId].tsx`) | Stesso problema: header nativo con `topic.title` + corpo che ripete `<Text variant="title">{topic.title}</Text>` | Stessa correzione |
| **Argomento · dettaglio** | 5 sezioni (`Section` con icona+titolo) tutte renderizzate come `Card` piena con bordo — per una pagina di dettaglio così densa (sessioni, materiale, note, quiz) il pattern inset-grouped con righe separate da hairline (invece di 5 card distinte con 5 bordi e 5 ombre) ridurrebbe il rumore visivo | Passare a un'unica lista inset-grouped con intestazioni di sezione leggere, sul modello di Impostazioni di iOS |
| **Sessione di studio** (`session/[sessionId]`) | Corretta: full screen, un timer, azioni minime. La vista "rescheduled" apre un `BottomSheet` per la nuova data — già il pattern giusto | Nessuna correzione |
| **Quiz** (`quiz/[topicId]`) | Corretta nella struttura; la scelta del numero di domande usa `Chip` in una riga centrata — coerente con lo stile "opzioni rapide" già visto in Planner | Nessuna correzione strutturale |
| **Planner AI** (`planner.tsx`) | La card "Cosa considera Examly" (6 righe icona+testo) occupa molto spazio verticale *prima* di poter fare qualunque cosa — è informativa, non azionabile | Comprimere in una singola riga di badge/chip informativi o renderla collassabile, per arrivare più in fretta alla domanda "Quanto tempo hai oggi?" |
| **Assistente** (`assistant.tsx`) | Corretta come chat: bolle, quick prompt, composer in basso. Il composer usa `TextField` senza etichetta (già previsto) | Nessuna correzione strutturale; verificare che l'altezza del composer multiline non "salti" bruscamente aprendo la tastiera — micro-motion, vedi §6 |
| **Materiale di studio** (`materials.tsx`) | Corretta e già minimale | Nessuna correzione |
| **Impostazioni** (`settings.tsx`) | **Il modello di riferimento più vicino a Impostazioni di iOS** già oggi: sezioni con `label` maiuscolo + `Surface` raggruppata | Estendere questo stesso pattern (etichetta di sezione + gruppo unico) alle altre schermate stack, invece di "Card per ogni blocco" |
| **Profilo** (`profile.tsx`) | Corretto; le `StatCard` in griglia 2×2 (`flexBasis: '47%'`) sono l'unico punto dell'app con card "a griglia" invece che "a lista" — intenzionale (sono metriche, non righe navigabili) | Nessuna correzione, ma documentare questo come pattern a parte: "griglia di metriche" (§5) |
| **Onboarding** (4 step) | Fuori scope di correzione in questa fase (già un pattern coerente, progress bar + un CTA), ma nota: `StepLayout` usa `KeyboardAvoidingView` + footer fisso — pattern corretto e riusabile per gli sheet-form (§5) | — |
| **Aggiungi esame/corso/task** (`add/*.tsx`) | Pagine intere con `presentation: 'modal'`, mentre lo stesso tipo di azione in Calendario è già uno `BottomSheet` | Convertire in `BottomSheet` invocati dalla schermata di provenienza (Esami → sheet; Home → sheet), vedi §2.2 |
| **Tutte le schermate senza header nativo** (Home, Calendario, Esami, Progressi) | Ciascuna reinventa `paddingTop: insets.top + theme.spacing.xl` e un `Text variant="title"` manuale — 4 implementazioni leggermente diverse dello stesso concetto ("titolo grande di pagina") | Un unico componente di pattern (`PageHeader` o simile, da progettare in fase di implementazione — non creato qui) che gestisca inset, titolo grande-che-si-riduce e azione opzionale a destra |

---

## 4. Scala tipografica

Adattiamo i sette livelli in stile iOS a Inter, mantenendo i pesi già
disponibili (`Inter_400/500/600/700`). Dove iOS userebbe San Francisco a un
certo peso, il peso Inter più vicino percettivamente è indicato accanto.

| Livello iOS | Size/Line-height iOS | Peso iOS | Inter equivalente |
|---|---|---|---|
| Large Title | 34/41 | Bold (700) | `Inter_700Bold`, 34/41 |
| Title 1 | 28/34 | Bold (700) | `Inter_700Bold`, 28/34 |
| Title 2 | 22/28 | Bold (700) | `Inter_600SemiBold`, 22/28 — Inter SemiBold a 22px legge già "pesante" quanto SF Bold, evitare Bold per non appesantire troppo su corpi di testo brevi |
| Title 3 | 20/25 | SemiBold (600) | `Inter_600SemiBold`, 20/25 |
| Headline | 17/22 | SemiBold (600) | `Inter_600SemiBold`, 17/22 |
| Body | 17/22 | Regular (400) | `Inter_400Regular`, 17/22 |
| Callout | 16/21 | Regular (400) | `Inter_400Regular`, 16/21 |
| Subhead | 15/20 | Regular (400) | `Inter_400Regular`, 15/20 |
| Footnote | 13/18 | Regular (400) | `Inter_400Regular`, 13/18 |
| Caption | 12/16 | Regular (400) | `Inter_400Regular`, 12/16 |

### Come mappare sui token esistenti senza rompere le schermate

`src/constants/theme.ts` ha oggi 6 varianti (`display`, `title`, `heading`,
`body`, `bodyMedium`, `caption`, più `label`). Ogni schermata esistente
referenzia queste chiavi per **nome** (`variant="title"`, `variant="body"`,
...), non per valore — quindi la scala si può avvicinare a quella iOS
**senza toccare una sola schermata**, semplicemente aggiornando i numeri
dentro ai token esistenti più avanti in fase di implementazione:

| Token Examly attuale | Oggi | Ruolo che ricopre nelle schermate | Target iOS più vicino |
|---|---|---|---|
| `display` | 34/40, Bold | Timer a schermo intero (`Timer`), poche altre occorrenze | **Large Title** (34/41) — quasi identico già oggi, solo +1 di line-height |
| `title` | 24/30, SemiBold | Titolo di pagina "grande" (Home, Calendario, Esami, Progressi, dettaglio esame/argomento, planner…) | **Title 2** (22/28) se si vuole restare compatti, oppure **Title 1** (28/34) se il titolo grande-che-si-riduce (§5) deve avere più presenza da espanso — **scegliere Title 1** per dare aria al pattern a comprimersi |
| `heading` | 18/24, SemiBold | Titoli di card, sezioni (`Card`, `EmptyState`, `ErrorState`, `Section`…) | **Headline** (17/22) |
| `bodyMedium` | 16/24, Medium | Testo enfatizzato in righe (`TaskCard`, `TopicRow`, percentuali) | **Callout**-peso-Medium: 16/21 (tenere 16 come oggi, stringere il line-height da 24 a 21) |
| `body` | 16/24, Regular | Corpo testo standard | **Callout** (16/21) — non Body iOS (17/22): Inter a 16 è già leggermente più largo di San Francisco a parità di size, 17 risulterebbe sovradimensionato nei form fitti dell'app |
| `caption` | 14/20, Regular | Metadati, sottotitoli, didascalie | **Subhead** (15/20) — quasi invariato, +1px |
| `label` | 12/16, Medium, tracking 0.8 | Eyebrow di sezione, badge | **Caption** (12/16) — già coincide esattamente |

**Non aggiungere `Title 3` e `Footnote` come nuovi token distinti**: nessuna
schermata oggi ha un buco a metà tra `heading` (17/22) e `bodyMedium`
(16/21) abbastanza ampio da giustificarli, e introdurre due varianti in più
aumenterebbe le decisioni per ogni nuova schermata senza un problema reale
da risolvere. Se in futuro comparisse un caso d'uso reale (es. un
sottotitolo di sezione più piccolo dell'heading ma più marcato del body),
allora si aggiungono.

Risultato pratico: **zero modifiche a `src/app` o `src/components/ui`** per
adottare la scala — solo un aggiornamento dei numeri in `Typography` dentro
`theme.ts`, quando si passerà all'implementazione.

---

## 5. Pattern di pagina standard

Tre pattern coprono tutte le schermate dell'app.

### A — Pagina con titolo grande che si riduce allo scroll

Per: Home, Calendario, Esami, Progressi (le 4 tab), e ogni futura schermata
di primo livello senza necessità di header nativo con back.

- Il titolo (**Title 1**, 28/34, Bold) occupa la sua riga piena appena sotto
  la safe area quando lo scroll è a `0`.
- Allo scroll, il titolo si riduce fino a un titolo compatto (**Headline**,
  17/22) ancorato in una barra che diventa sticky — lo stesso comportamento
  di `UINavigationBar.prefersLargeTitles`. Su Reanimated 4 questo si ottiene
  interpolando `fontSize`/`opacity` sullo `scrollY` con `useAnimatedScrollHandler`
  + `useAnimatedStyle`, nessuna libreria aggiuntiva necessaria.
- L'azione primaria della pagina (es. "Aggiungi esame" in Esami, "Aggiungi
  evento" in Calendario) resta **in alto a destra**, accanto al titolo
  compatto quando la barra collassa — non fluttuante, non in basso: è già
  così oggi con `IconButton`, va solo reso coerente su tutte e 4 le tab (oggi
  manca su Home e Progressi).

### A-bis — La barra delle tab

La barra non è quella di serie: è `components/layout/floating-tab-bar.tsx`.

- Capsula staccata dal bordo: 62pt di altezza, 16pt d'aria ai lati, raggio
  `pill`, `shadows.md`, e sotto l'aria della safe area (minimo 12pt). In
  scuro torna l'hairline, per la stessa ragione delle card.
- La tab attiva è marcata da una **pillola che scorre** fra gli slot (420ms,
  `bezier(0.22, 1, 0.36, 1)`), non da un fondo che appare sotto la nuova
  tab. Con "Riduci movimento" la pillola si sposta senza animazione.
- Le schermate scorrono **sotto** la barra. L'altezza reale (capsula + aria)
  viene riportata dal componente a `BottomTabBarHeightCallbackContext` di
  **expo-router** — non a quello di `@react-navigation/bottom-tabs`: sono due
  context distinti, e sbagliarlo lascia ogni schermata con la spaziatura
  della barra vecchia senza che nulla segnali l'errore.
- Un'azione fissa sopra la barra (es. "Inizia sessione" in Home) galleggia
  anch'essa, senza fascia dietro: una fascia traslucida lascia una striscia
  di contenuto visibile fra sé e la capsula, e si legge come un difetto di
  rendering.

### B — Sezioni "inset grouped"

Per: qualunque lista di righe correlate (argomenti, esami, eventi del
giorno, righe di impostazioni).

- Contenitore: `Card padded={false}` (già esiste), sfondo `colors.card`,
  raggio `radius.card` (20), nessun bordo in chiaro — la card si stacca con
  `shadows.sm`; il tema scuro tiene l'hairline, perché su una pagina quasi
  nera l'ombra non si legge.
- Ogni riga: padding orizzontale `spacing.lg`, verticale `spacing.md`,
  separata dalla precedente da un hairline **interno** (`borderTopWidth`),
  mai da un gap tra card distinte.
- Il gruppo intero siede sulla pagina (`colors.background`), mai
  direttamente sullo sfondo bianco/nero puro — è già il comportamento di
  `Surface`/`Card`, va solo applicato dove oggi si usano `Card` piene con
  contenuto libero invece di righe (vedi tabella §3: Progressi→Esami,
  Argomento→tutte le Section).
- Etichetta di gruppo: `SectionHeader` senza icona, maiuscolo, sopra il
  gruppo — mai dentro.

### C — Sheet per i form

Per: ogni creazione o modifica (esami, corsi, task, scadenze, lezioni,
profilo).

- Componente: `BottomSheet` esistente (manico, titolo, chiusura in alto a
  destra, `ScrollView` interno con `keyboardShouldPersistTaps`).
- Altezza: `maxHeight: '85%'` come oggi — non full screen.
- Azione primaria del form: un `Button` a piena larghezza, ultimo elemento
  dello sheet, mai in una barra separata.
- Aprire lo sheet: nessuna navigazione (`router.push`), sempre `useState`
  nella schermata chiamante — esattamente come fa già `calendario.tsx`.

### D — Eccezioni esplicite (non toccare)

- **Sessione di studio** e **Quiz**: full screen, immersive, senza tab bar
  visibile — restano così.
- **Onboarding**: flusso a passi con progress bar propria — resta così,
  fuori scope.
- **Griglia di metriche** (Profilo, `StatCard`): 2 colonne, per numeri non
  navigabili — resta così, non va trasformata in lista.

---

## 6. Motion

Principio: **le molle sostituiscono i timing lineari ovunque un elemento
risponda a un tocco o a un cambio di stato**; i timing (`withTiming`)
restano solo per barre di avanzamento e anelli, dove un valore che si
allinea in modo prevedibile (non rimbalzante) comunica meglio "questo è un
dato che converge", non "questo è un oggetto fisico".

| Cosa | Oggi | Target |
|---|---|---|
| Ingresso di sezioni (`FadeIn`) | `FadeInUp.duration(420)` con `Easing.out(Easing.cubic)` — un timing, non una molla | **Convertire a `withSpring`** (`damping` alto, ~20, `stiffness` media, ~180) su `opacity`+`translateY`. Una molla con damping alto e stiffness media produce un assestamento praticamente indistinguibile da un ease-out nella durata, ma resta interrompibile: se lo scroll dell'utente muove l'elemento a metà animazione, la molla lo raggiunge in modo naturale invece di ripartire da un `duration` fisso |
| Apertura/chiusura `BottomSheet`, `Modal` | `Modal` nativo di RN, `animationType="slide"`/`"fade"` — gestito dal sistema operativo, non da Reanimated | **Lasciare al sistema operativo** per lo sheet/dialog stesso (è già il comportamento nativo iOS/Android, corretto). Applicare una molla solo al contenuto interno se in futuro si aggiunge un'animazione di conferma (es. un check che appare dopo il salvataggio) |
| `ProgressBar`, `ProgressRing` | `withTiming(value, { duration: 600, easing: Easing.out(Easing.cubic) })` | **Restano `withTiming`** — sono dati che convergono a un valore noto (percentuale), non oggetti manipolati dal tocco. Una molla qui comunicherebbe "sto rimbalzando", sbagliato per un indicatore di progresso |
| Pressione di `Button`, `Chip`, `Card` pressabili | `opacity` istantanea su `pressed` (stile Pressable, nessuna animazione) | Introdurre uno `scale` leggero (0.97) via `withSpring` (damping alto, stiffness alta, quasi rigida — risposta immediata) sul press-in, per dare peso fisico al tocco senza ricorrere a `android_ripple` come unico feedback su Android. Su iOS, dove non c'è ripple, oggi manca *qualunque* feedback di scala — priorità alta |
| Timer countdown (`Timer`/`ProgressRing` in sessione) | `withTiming` per-tick | Resta `withTiming`: è un orologio, deve essere prevedibile al secondo, mai "elastico" |
| Cambio tab | Gestito da `Tabs` nativo | Nessun intervento: è già animazione di sistema |

### Riduci movimento

Nessuna schermata oggi controlla `AccessibilityInfo.isReduceMotionEnabled()`
o l'hook equivalente di Reanimated (`useReducedMotion`, disponibile in
Reanimated 3+). Da introdurre come **livello unico e condiviso**, non
per-componente:

- Un hook `useReducedMotion()` (Reanimated lo espone già in `react-native-reanimated`)
  usato **una sola volta**, nel componente `FadeIn` e in un futuro
  `Pressable` di sistema condiviso — non ripetuto in ogni schermata.
- Quando attivo: `FadeIn` salta direttamente al valore finale (nessuna
  animazione di ingresso), le molle di pressione diventano un cambio di
  opacità istantaneo, `ProgressBar`/`ProgressRing` mantengono comunque
  `withTiming` ma con `duration: 0` invece di essere rimossi (il valore deve
  comunque aggiornarsi, solo senza transizione).
- Non è un'aggiunta di libreria: `useReducedMotion` è già incluso in
  `react-native-reanimated@4.5.1`, già installato.

---

## 7. Haptics — quando sì, quando no

Principio Apple seguito: l'haptic conferma un **cambio di stato che
l'utente ha causato**, non accompagna ogni tocco. Un'app che vibra a ogni
`onPress` (bottoni, chip, navigazione) si sente rumorosa, non premium.

### Sì

| Evento | Tipo di haptic | Dove nel codice attuale |
|---|---|---|
| Completamento di una sessione di studio | `notificationAsync(Success)` | `session/[sessionId].tsx`, `handleComplete` |
| Completamento di un quiz | `notificationAsync(Success)` | `quiz/[topicId].tsx`, `finishQuiz` |
| Risposta sbagliata confermata nel quiz (facoltativo, da validare con test utente: potrebbe percepirsi punitivo) | `notificationAsync(Warning)` — mai `Error` per non colpevolizzare | `quiz/[topicId].tsx`, `confirmAnswer` quando `!isCorrect` |
| Selezione di un'opzione a scelta singola con conseguenza immediata (rating 1–5 a fine sessione, scelta risposta quiz) | `selectionAsync()` | `session/[sessionId].tsx` (Chip rating), `quiz/[topicId].tsx` (ChoiceRow) |
| Applicazione di un piano generato dal Planner AI | `notificationAsync(Success)` | `planner.tsx`, `applyPlan` |
| Eliminazione confermata (evento calendario, scadenza) | `impactAsync(Medium)` al momento della conferma nell'`Alert`, non all'apertura dell'Alert | `calendario.tsx`, `handleDelete` |
| Errore di validazione bloccante in un form (es. data non valida) | `notificationAsync(Error)` | `onboarding/studio.tsx`, `add/*`, form scadenze |

### No

- **Mai** su `Button`/`Chip`/`Card` generici di navigazione (aprire un
  esame, un argomento, cambiare tab) — sono azioni di lettura, non di
  conferma.
- **Mai** sullo scroll o sull'apertura/chiusura di uno sheet — il sistema
  operativo già fornisce un feedback visivo sufficiente.
- **Mai** ripetuto durante un tick del countdown — solo all'evento di fine.
- **Mai** sui toggle puramente estetici (cambio tema in Impostazioni): non è
  un'azione con conseguenze sui dati.

---

## 8. Librerie da aggiungere — verifica Expo Go / SDK 57

Verificato sulla documentazione ufficiale Expo (`docs.expo.dev`, versione
SDK 57) al momento della stesura di questo documento. Le policy di Expo Go
possono cambiare: ri-verificare prima di installare, se questo documento
viene letto a distanza di mesi.

| Libreria | Inclusa in Expo Go (SDK 57) | Note |
|---|---|---|
| **`expo-haptics`** | **Sì.** Non richiede configurazione nativa: è un wrapper diretto sulle API di sistema iOS/Android, da sempre parte del binario di Expo Go (nessun requisito di development build in nessuna versione recente dell'SDK). La pagina dei pacchetti ufficiale la elenca per Android/iOS/Web senza alcuna dicitura "richiede development build". | Usare per §7. Nessuna versione minima di OS. |
| **`expo-blur`** | **Sì**, esplicitamente indicata "Included in Expo Go" nella documentazione ufficiale (Android, iOS, tvOS, Web). | Su Android, dalla SDK 55 in poi la documentazione segnala che servono alcuni accorgimenti (`BlurTargetView` e la scelta del `blurMethod`) perché il blur funzioni correttamente — da verificare in pratica su dispositivo Android reale prima di usarlo come elemento portante (es. sfondo di una barra sticky), non solo su iOS. |
| **`expo-glass-effect`** | **Sì**, esplicitamente indicata "Included in Expo Go" — ma **solo iOS e tvOS**, non Android. Richiede **iOS 26+**: sotto quella versione, `GlassView` fa fallback automatico a una `View` normale (nessun crash, nessun effetto). | Da trattare come **arricchimento opportunistico solo iOS**, mai come base del pattern di pagina (che deve reggersi anche senza): usarlo, se lo si vuole, solo su superfici che già hanno un fallback pienamente funzionante col design system attuale (es. lo sfondo dello sheet), controllando sempre `isGlassEffectAPIAvailable()` prima di renderizzarlo, come raccomandato dalla documentazione stessa (alcune beta di iOS 26 non espongono l'API e possono causare crash se non si effettua il controllo). |
| **Native Tabs** (`expo-router/unstable-native-tabs`) | **Non abbastanza certo da usarlo ora.** La pagina di documentazione più recente mostra il badge "Included in Expo Go", ma per SDK 57 l'import è ancora sotto il percorso `unstable-native-tabs` (la versione stabile `native-tabs` arriva in SDK 58), e nella issue tracker ufficiale di Expo risultano bug aperti specifici per SDK 57 (es. `initialRouteName` ignorato). Il badge Expo Go sembra riferirsi alla feature in generale, non a una garanzia di stabilità sulla versione instabile qui rilevante. | **Non usarlo in questa fase.** Annotarlo come opzione per una **development build** futura, quando l'app passerà a SDK 58 e all'import stabile `expo-router/native-tabs`, oppure se si accetta di validare manualmente i bug noti su SDK 57 con test approfonditi su dispositivo. La tab bar attuale (`<Tabs>` con icone PNG custom) resta la soluzione corretta per questa fase: è già coerente con l'identità Examly (icone proprie, non SF Symbols) e non introduce rischio. |

Nessuna delle librerie sopra richiede modifiche a `app.json` oltre
all'installazione stessa (`expo-blur` e `expo-haptics` non hanno plugin di
configurazione; `expo-glass-effect` nemmeno, essendo puro JS+native module
già linkato in Expo Go).

---

## 10 righe di riepilogo

1. L'identità Examly (verde `#1e6f4c`/`#2fa876`, Inter, icone a tratto
   proprie) resta intoccabile; si prende da Apple solo l'*organizzazione*
   (gerarchia, gruppi, sheet), mai gli asset.
2. Tab bar invariata a 4 voci; Planner AI, Assistente e Materiale escono
   dalla lista "Altro" e diventano una sezione propria in cima alla Home.
3. Ogni creazione/modifica converge su un solo pattern: lo `BottomSheet` già
   usato in Calendario — le pagine `add/*` a modale intero vengono sostituite.
4. Sessione di studio e Quiz restano full screen immersivi: non sono form,
   non diventano sheet.
5. Bug di gerarchia da correggere: `exam/[examId]` e `topic/[topicId]`
   mostrano il titolo due volte (header nativo + testo nel corpo).
6. Le sezioni informative (Progressi, Argomento) convergono sul pattern
   "inset grouped" già usato correttamente solo in una sezione su due oggi.
7. La scala tipografica iOS si adotta modificando i *numeri* dentro ai
   token `Typography` esistenti — zero modifiche alle schermate.
8. Motion: `FadeIn` e il feedback di pressione passano da timing a molle;
   barre/anelli di progresso restano `withTiming` perché sono dati, non
   oggetti; tutto rispetta `useReducedMotion` (già incluso in Reanimated 4).
9. Haptics solo su conferme di stato reali (fine sessione, fine quiz, piano
   applicato, eliminazione, errore di validazione) — mai su navigazione o
   scroll.
10. `expo-haptics` ed `expo-blur` sono verificati per Expo Go SDK 57 e si
    possono adottare subito; `expo-glass-effect` solo come arricchimento
    opportunistico iOS 26+ con fallback; i Native Tabs restano rimandati a
    una development build futura per l'incertezza su SDK 57.

---

## 9. Aggiornamento — identità visiva (fase "app piatta")

Questa sezione registra le decisioni prese *dopo* la stesura originale del
documento, dove sostituiscono quanto scritto sopra.

### 9.1 Il vetro è stato rimosso

`Material` non usa più `expo-glass-effect` né `expo-blur`: entrambe le
dipendenze sono state disinstallate. Il contenuto che scorreva dietro una
barra traslucida si leggeva attraverso e sembrava un difetto di rendering,
non una finitura. Barre e sheet sono ora una superficie piena in
`colors.card` (token `materials.barOpacity`, 0.97) su tutte le piattaforme,
senza più rami per OS o versione. §1.6 e §8 vanno letti con questa
correzione.

### 9.2 Secondo colore: la famiglia calda

Ai token si aggiunge una terracotta (`warm`, `warmMuted`, `onWarm`)
costruita sulla stessa base terrosa del verde, così le due famiglie leggono
come una sola palette. È riservata a **tre soli significati**, mai
decorativi:

1. un argomento indietro rispetto al suo esame (`topicStatus` →
   `attenzione`),
2. una scadenza vicina (countdown esame entro 7 giorni, eventi `scadenza`),
3. una sessione saltata e riprogrammata.

Contrasto verificato con la formula WCAG su ogni superficie reale, in
entrambi i temi: minimo riscontrato 5.47:1 (chiaro, `warm` su `grouped`) e
6.56:1 (scuro), oltre alla soglia 4.5:1 per il testo normale.

### 9.3 Profondità al posto dei bordi

- Lo sfondo chiaro è appena virato al verde (`background` `#fbfcfa`), e
  `grouped` è un gradino più profondo di `muted` così una sezione si stacca
  dalla pagina per tono, non per una linea.
- `Surface` non disegna più il bordo hairline per impostazione predefinita
  nel tema chiaro: separa l'ombra. Nel tema scuro il bordo resta (un'ombra
  non si legge su una pagina quasi nera). Il `bordered` esplicito serve solo
  dove il bordo *è* il punto, es. la card accent di "Cosa devo fare?".
- I token `shadows.sm`/`md` sono più ampi e più morbidi: `sm` è la card a
  riposo, `md` quella che va guardata per prima. React Native disegna una
  sola ombra per vista, quindi "due livelli" è questa scala, non due ombre
  sovrapposte.

### 9.4 I numeri sono elementi grafici

Il componente `Stat` (`components/ui/stat.tsx`) rende una cifra grande in
`typeScale.largeTitle`/`title1` con l'etichetta piccola sotto e un colore
che dipende dallo stato (`neutral` / `accent` / `attention`, quest'ultimo
sulla famiglia calda). Si usa per percentuale di preparazione, giorni
all'esame e minuti del piano — numeri che prima erano righe di testo
qualsiasi.

### 9.5 Stati vuoti e voce

- `EmptyState` disegna un'apertura di libro derivata dalla geometria reale
  del marchio (`logo.tsx` esporta i path; nessuna immagine importata), con
  una variante `compact` per le sezioni vuote dentro una schermata già piena.
- `src/constants/copy.ts` raccoglie le frasi ricorrenti. Regola di voce: dare
  **contesto invece del dato nudo** (non "Preparazione 75%" da solo, ma
  accompagnato da come sta andando rispetto ai giorni che mancano) e **mai
  toni ansiogeni o colpevolizzanti** — essere indietro è un fatto sul piano,
  non un giudizio sullo studente, e la frase contiene sempre il passo
  successivo.
