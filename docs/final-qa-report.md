# Examly — Report di controllo

Secondo giro di controllo, dopo le fasi 2-6 (identità visiva, Home, gesti,
Aurey fluttuante, momenti memorabili). Fase di sole correzioni.

---

## 1. Accessibilità

### Contrasto (WCAG AA, 4.5:1)

Ricalcolato **leggendo i token veri da `theme.ts`**, non a memoria: ogni
colore di testo su ogni superficie reale (`background`, `card`, `muted`,
`grouped`), in entrambi i temi, più il testo sopra i riempimenti pieni e
sopra i due lavaggi dei badge.

Incluso il nuovo colore caldo. Peggiori casi trovati:

| | chiaro | scuro |
|---|---|---|
| `warm` su `grouped` | 5.47:1 | 6.56:1 |
| `onWarm` su `warm` | 5.98:1 | 7.61:1 |
| badge `warm` su `warmMuted` | 5.49:1 | 5.89:1 |
| `textSubtle` su `grouped` (il più basso in assoluto) | 4.68:1 | 4.64:1 |

**Tutto ≥ 4.5:1. Nessuna correzione necessaria.** Lo script è in
`/tmp/contrast.mjs` durante la sessione; rieseguibile parsando `theme.ts`.

### Correzioni fatte

- **Le icone non erano marcate come decorative.** Ogni `Icon` renderizzava
  un `Svg` senza attributi di accessibilità: VoiceOver/TalkBack potevano
  fermarsi su una forma senza nulla da dire. In Examly il significato è
  *sempre* portato dal testo accanto o dall'`accessibilityLabel` del
  controllo che la contiene, quindi `Icon` ora è `accessible={false}` +
  `importantForAccessibility="no"` + `pointerEvents="none"`. Una riga, un
  solo posto, effetto su tutta l'app.
- **Etichette in maiuscolo lette lettera per lettera.** In 10 punti il testo
  veniva maiuscolizzato nella *stringa* (`title.toUpperCase()`); molti
  screen reader trattano una parola tutta maiuscola come un acronimo e la
  compitano. Ora la maiuscola è in `style` (`textTransform: 'uppercase'`) e
  la stringa resta normale. Corretti: `Stat`, `SectionHeader` (titolo e
  azione), `ListSection`, **`TextField`** (le etichette dei campi, il caso
  peggiore), i titoli di sezione in onboarding/argomento, l'intestazione
  della sessione, la data in Calendario.
- **Il trascinamento del pallino Aurey non aveva alternativa toccabile.**
  Aggiunte due azioni di accessibilità ("Sposta a sinistra", "Sposta a
  destra"): con uno screen reader il pallino non si lancia, ma si parcheggia.

### Verificato, già corretto

Etichette su pallino Aurey (con il motivo del puntino dentro la label),
azioni di swipe esposte come `accessibilityActions` su righe piano e
calendario, menu contestuale come equivalente toccabile degli swipe, aree di
tocco (pallino 56, righe `ListRow` `minHeight` 48, pulsanti, chiusure degli
sheet con `hitSlop` 12-14 dal giro precedente).

### Testo dinamico

Nessun `allowFontScaling={false}` da nessuna parte. Corretto un rischio
reale introdotto nella fase 6: il numero di `Stat` aveva
`numberOfLines={1}` senza adattamento, quindi ai livelli più grandi una
cifra come "1h 30m" veniva troncata in una riga di due Stat. Ora ha
`adjustsFontSizeToFit` con `minimumFontScale={0.7}`: rimpicciolisce invece
di tagliare.

---

## 2. Movimento

**Difetto trovato e corretto: il pallino Aurey si spostava anche con Riduci
movimento.** Il "ritrarsi" allo scroll animava `translateX` e `scale` senza
guardare `useReducedMotion`, e lo snap al bordo dopo il trascinamento usava
comunque un `withTiming` di 120ms sulla posizione. Ora con Riduci movimento
il pallino **non si muove affatto**: si limita a sfumare, e lo snap è
istantaneo.

Riverificato il resto: `FadeIn`, `AureySheet` (morph), `SwipeableRow`
(assestamento), `Skeleton`, `SuccessCheck`, `useCountUp`, le
`LinearTransition` delle liste — tutti già condizionati correttamente.

**Non verificato: i frame su Android.** Non ho un dispositivo e non posso
misurare. Il rischio strutturale noto resta uno solo e non l'ho toccato
(vedi "Resta aperto").

---

## 3. Coerenza

- **Colori hardcoded: zero.** Nessun `#rrggbb`, nessun `rgba()`, nessun nome
  colore CSS fuori da `theme.ts` (esclusi i due file che disegnano il
  marchio, dove i colori arrivano comunque dai token).
- **File morti rimossi: 3.**
  - `src/components/placeholder-screen.tsx` e
    `src/components/tab-screen.tsx`: due scaffold quasi identici delle prime
    fasi, mai importati da nessuno, superati da `ScreenScaffold` +
    `EmptyState`. Erano anche esattamente il "componente duplicato che fa la
    stessa cosa".
  - `src/components/ui/modal.tsx`: un secondo sistema di overlay usato da
    **una sola** schermata (la modifica del profilo). Profilo ora usa il
    `BottomSheet` condiviso e il file è stato eliminato: un solo modo di
    mettere un form sopra una schermata.
- **Sheet rimasti, e perché non sono duplicati**: `bottom-sheet.tsx` è il
  generico (due dimensionamenti); `context-menu-sheet.tsx` è costruito
  *sopra* di lui; `aurey-sheet.tsx` resta separato perché fa una cosa che
  l'altro non fa — cresce da un punto preciso dello schermo e ci ricollassa.
- **Righe e card**: `exam-card`, `task-card`, `topic-row`, `calendar-event`,
  `list-row` sono forme diverse per entità diverse; `swipeable-row` è un
  involucro e `card` la superficie di base. Nessuna sovrapposizione.

---

## 4. Prova d'uso — percorso completo

**Non ho potuto eseguirla.** Non ho un dispositivo né un simulatore: quello
che segue è una traccia del percorso **letta nel codice**, non un giro fatto
a mano. I punti sotto sono difetti che si stabiliscono dal codice; quelli che
si vedono solo usandola restano da trovare a te.

Percorso: onboarding → aggiungi esame → piano → sessione → quiz → progressi.

### Difetti trovati e corretti

1. **Il riepilogo di fine sessione mentiva sul tempo.** Mostrava
   `session.durationMinutes`, cioè la durata *pianificata*: chi completava
   dopo 8 minuti di una sessione da 25 si vedeva scritto "25 min". Ora i
   minuti vengono congelati dal timer nel momento in cui si preme
   "Completa" (`planned - remaining`). Il commento del prop diceva "quanto
   ha davvero passato": era falso, ora è vero.
2. **La fine sessione era un vicolo cieco verso il quiz.** La schermata dice
   che la padronanza si muove solo col quiz — e non offriva modo di farlo:
   bisognava uscire, andare in Progressi, toccare l'argomento, aprire
   l'anteprima. Aggiunto "Fai il quiz" come azione secondaria, che
   `replace`-a sulla rotta del quiz già esistente.

### Punti di attrito che restano (non difetti di codice)

- **Il quiz è l'unico modo di muovere la padronanza, ma non lo dice mai
  prima.** Lo scopri dal testo di una card o dal sottotitolo di un menu. Un
  nuovo studente che studia per una settimana senza fare quiz vede 0% e non
  capisce perché.
- **"Segna come ripassato" non dà conferma visibile** (già segnalato nella
  fase 5): non cambia nulla a schermo per definizione, quindi l'unico
  riscontro è l'haptic. Serve un toast, che è un componente nuovo.
- **I traguardi silenziosi si vedono solo in Home.** Un quiz che supera il
  50% mostra la riga solo tornando in Home: chi resta in Progressi non sa
  che è successo qualcosa.

---

## 5. Riepilogo

### Verificato
- Contrasto: 32 combinazioni ricalcolate dai token veri, tutte ≥4.5:1,
  nuovo colore caldo compreso.
- Riduci movimento: tutti i componenti animati riverificati uno per uno.
- Colori hardcoded, file morti, componenti duplicati: ricercati in tutto
  `src`.
- `tsc` pulito su app e server. Bundle Metro **iOS 200 e Android 200**.

### Corretto in questa fase
Icone non decorative (1 file, effetto globale) · 10 etichette maiuscole
lette come acronimi · `Stat` troncato a testo grande · pallino Aurey che si
muoveva con Riduci movimento · snap del pallino non istantaneo con Riduci
movimento · trascinamento senza alternativa toccabile · 3 file morti/duplicati
rimossi (`modal.tsx` unificato su `BottomSheet`) · tempo studiato sbagliato
nel riepilogo · vicolo cieco sessione → quiz.

### Resta aperto
1. **Frame su Android nelle liste lunghe.** Non misurabile senza
   dispositivo. Il rischio strutturale è uno: la sezione "Argomenti" di
   Progressi aggrega gli argomenti di *tutti* gli esami in un `.map()`
   dentro lo scroll della pagina (50-100+ righe con molti esami). Le righe
   sono `React.memo`, ma non virtualizzate. Virtualizzarla richiede far
   diventare la lista stessa il contenitore di scroll della schermata, con
   le altre sezioni come header/footer: una ristrutturazione, non una
   correzione, e non la faccio alla cieca su una schermata che non posso
   guardare.
2. **Toast mancante**, e con esso la conferma di "Segna come ripassato".
3. **Regola lint sistemica**: 30 problemi (era 29; il +1 è la nuova azione
   accessibile del pallino). Sono quasi tutti `react-hooks/immutability`,
   la regola che contesta `sharedValue.value = …`, cioè l'API documentata di
   Reanimated, e scatta in 7 file scritti in fasi diverse. Va silenziata per
   quella famiglia o accettata: "risolverla" vorrebbe dire smettere di usare
   Reanimated com'è pensato.
4. **Verifica su dispositivo reale**: chiaro/scuro, iOS/Android, VoiceOver e
   TalkBack accesi, testo di sistema a +2. Tutte le correzioni di questa
   fase sono verificate per costruzione, con `tsc` e con il bundle — nessuna
   è stata vista con gli occhi.
