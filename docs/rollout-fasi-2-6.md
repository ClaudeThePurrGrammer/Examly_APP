# Fasi 2-6 estese alle schermate rimanenti

Changelog schermata per schermata. Nessuna logica di dati toccata: i service,
gli hook `use-*-data` e i calcoli di preparazione/padronanza sono rimasti
identici — ogni voce qui sotto è struttura, componenti o copy.

---

## Prima di tutto: quattro aperture nei componenti condivisi

Tre requisiti della fase ("una sola icona per concetto", "Aurey usa sempre
AureyMark", "stessa struttura di pagina") non erano realizzabili senza
questi, perché `Button`, `ListRow`, `SectionHeader` e `ContextMenuSheet`
accettavano solo un `IconName` — e Aurey non è un'icona, è un marchio.

| file | cosa | perché |
|---|---|---|
| `ui/button.tsx` | prop `leading?: ReactNode` | un pulsante "Chiedi ad Aurey" guida con `AureyMark` |
| `ui/list-row.tsx` | prop `leading?: ReactNode` | idem per una riga di lista, dentro la stessa piastrella 28×28 così l'allineamento non cambia |
| `ui/section-header.tsx` | prop `leading?: ReactNode` | idem per un titolo di sezione |
| `ui/context-menu-sheet.tsx` | `leading` sull'azione | passa attraverso a `ListRow` |

`leading` **sostituisce** `icon`, non si somma: nessuna riga può finire con
due glifi.

---

## Icone: una sola per concetto

Due collisioni reali trovate e risolte.

**`book` era usata per due cose.** Corso (Home "+", Profilo "Corsi",
lezione in calendario) e materiale di studio (scheda esame, scheda
argomento). Ora `book` = **corso** e il materiale usa `copy`, che era
libera. Niente icona nuova.

**`sparkle` era usata per tre cose.** Generazione AI (Analizza materiale,
Genera quiz, suggerimento del planner), Aurey, e due cose che non sono né
l'una né l'altra. Ora `sparkle` = **generato dall'AI**, e:

| dov'era | era | ora | perché |
|---|---|---|---|
| Esami, menu contestuale "Chiedi ad Aurey" | `sparkle` | `AureyMark` | Aurey ha il suo marchio |
| Anteprima esame, "Chiedi ad Aurey" | `sparkle` | `AureyMark` | idem |
| Scheda argomento, sezione conversazioni + ogni riga | `sparkle` | `AureyMark` | idem |
| `aurey-action-card` | `sparkle` | `AureyMark` | idem |
| Impostazioni, riga "Modalità" (sezione Aurey) | `plan` | `AureyMark` | era addirittura l'icona del piano |
| Impostazioni, "Feedback aptico" | `sparkle` | `thumb-up` | non è AI; `thumb-up`/`thumb-down` già significano "feedback" nelle risposte di Aurey |
| Profilo, "Priorità" | `sparkle` | `plan` | è la preferenza che guida come si costruisce il piano |
| Home, "Il piano di oggi" (×2) | `sparkle` | `plan` | **questo era il difetto che avevi visto**: l'icona dei cursori sopra il piano |
| Onboarding, "Costruisci il mio piano" | `sparkle` | `plan` | stesso gesto della scheda esame, che usava già `plan` |

---

## Esami

Già conforme dalla fase precedente. Unica modifica: `AureyMark` nel menu
contestuale (sopra).

## Scheda esame — `exam/[examId].tsx`

Riscritta.

- **Struttura**: da `ScrollView` + header nativo a `ScreenScaffold` con
  `showsBackButton`. `headerShown: false` per questa rotta in `_layout.tsx`:
  prima il titolo grande della pagina e il titolo nativo convivevano.
- **Numeri**: la card di testa ora ha due `Stat` sotto l'anello —
  preparazione e giorni all'esame. I giorni passano al **caldo** sotto i 7
  (significato "scadenza vicina"), prima era un `Badge` accent.
- **Copy**: aggiunta la riga di `preparationSummary()` sotto i numeri, la
  stessa voce che parla in Home.
- **Argomenti**: `SectionHeader` con azione "Aggiungi"; tap su una riga apre
  la **`TopicPreviewSheet`** invece di spingere la pagina; long-press apre il
  **menu contestuale** (Apri scheda / Studia ora / Fai il quiz / Chiedi ad
  Aurey) — lo stesso set di Progressi.
- **Stati**: aggiunti `SkeletonList` in caricamento, pull-to-refresh, e un
  `EmptyState` per "nessun argomento" (prima: una `Card` vuota).
- **Animazione**: entrata sfalsata + `LinearTransition` sulle righe, spente
  con Riduci movimento.

## Scheda argomento — `topic/[topicId].tsx`

Riscritta.

- **Struttura**: `ScreenScaffold` con `showsBackButton`, `headerShown: false`
  nella rotta. Il `Section` locale ora è un guscio sopra il
  **`SectionHeader` condiviso**, non un secondo header.
- **Difetto corretto**: `Section` renderizzava un `<Text>` **vuoto** — i
  titoli delle sezioni ("Sessioni di studio collegate", "Note", "Quiz
  collegati"…) erano invisibili. Regressione mia del giro precedente,
  entrata mentre sostituivo `toUpperCase()` con `textTransform`.
- **Numeri**: `Stat` con la padronanza sotto l'anello, al **caldo** quando lo
  stato è "attenzione".
- **Gesti**: `IconButton` "Altre azioni" in header che apre lo stesso
  `ContextMenuSheet` disponibile altrove su un argomento — così il bottone e
  il gesto non propongono set diversi.
- **Accessibilità**: le righe delle conversazioni ora hanno
  `accessibilityRole`/`accessibilityLabel` e `minHeight: 44` (prima erano
  `PressableScale` nude, ~30px).
- **Stati**: `SkeletonList` + pull-to-refresh aggiunti.

## Calendario

- **Struttura**: da `Animated.ScrollView` con header costruito a mano a
  `ScreenScaffold`. Effetto collaterale voluto: ora ha anche il titolo grande
  che si ritira, il pull-to-refresh nello stesso posto delle altre, e non deve
  più riportare a mano lo scroll ad Aurey (`useAureyScrollReporter` rimosso —
  lo fa lo scaffold).
- L'occhiello del giorno selezionato ora è un `SectionHeader`.
- **Non ho aggiunto** un menu contestuale alle righe: il tap apre già uno
  sheet che contiene Modifica/Elimina, e gli swipe hanno già
  `accessibilityActions`. Un long-press avrebbe duplicato lo sheet.

## Progressi

- I due conteggi sotto l'anello (esami, argomenti) erano caption di testo:
  ora sono `Stat`.
- Il resto era già conforme (`SectionHeader`, `TopicPreviewSheet`,
  `ContextMenuSheet`, skeleton, empty, error).

## Profilo

- Occhiello "STATISTICHE RAPIDE" → `SectionHeader`.
- **`StatCard` non renderizza più i numeri da sé**: usa `Stat` dentro la
  card. Era l'ultimo posto che disegnava una cifra a mano.
- Icona "Priorità" corretta (sopra).

## Impostazioni

- Icone corrette: `AureyMark` sulla riga "Modalità", `thumb-up` sul feedback
  aptico.
- Struttura già conforme (`ScreenScaffold` + `ListSection`): non toccata.

## Materiale di studio

- I due occhielli "RIASSUNTO" e "ARGOMENTI CHIAVE" → `SectionHeader`.
- Icona del pulsante "Analizza" lasciata a `sparkle`: è generazione AI, che
  è esattamente ciò che `sparkle` significa ora.

## Planner AI

- **Struttura**: da `ScrollView` a `ScreenScaffold` con `showsBackButton`, e
  `headerShown: false` nella rotta. La riga introduttiva è diventata il
  `subtitle` dello scaffold, che è dove vive nelle altre schermate.
- Occhielli "COSA CONSIDERA EXAMLY" e "PERCHÉ QUESTO PIANO" →
  `SectionHeader`.

---

## Scelte non presenti nei prompt

Le segnalo perché sono decisioni mie, non richieste.

1. **`copy` per il materiale invece di una nuova icona.** Il prompt dice di
   dedurre che `book` è doppia, non quale delle due debba spostarsi. Ho
   tenuto `book` sul corso perché è il concetto citato in più punti (Home,
   Profilo, calendario) e perché "lezione" e "corso" restano coerenti.
2. **`sparkle` promossa a "generato dall'AI"** invece di eliminata. Il prompt
   parla solo di Aurey; ma tolta ad Aurey, `sparkle` restava su tre azioni
   di generazione che sono davvero un concetto unico.
3. **`thumb-up` per il feedback aptico.** Nessuna icona del set dice
   "vibrazione". È la scelta meno peggio, non una buona.
4. **Il bottone "Altre azioni" nella scheda argomento.** Il prompt chiede
   menu contestuali sulle *righe*; qui la pagina non ha righe su cui fare
   long-press, quindi l'alternativa toccabile è un bottone in header.
5. **Niente menu contestuale in Calendario** (motivo sopra).
6. **`preparationSummary()` aggiunta nella scheda esame.** Copy in più, non
   richiesta: la card mostrava due numeri senza dire cosa significassero.
7. **Le anteprime come tap primario nella scheda esame.** Cambia il gesto
   atteso: prima un tap su un argomento apriva la pagina, ora apre lo sheet e
   la pagina è un tap più in là. È la regola della fase sugli sheet, ma è
   comunque un cambio di abitudine.

## Non fatto

- **L'anteprima con dati veri, su dispositivo.** Tutto qui sotto è verificato
  per costruzione: `tsc` pulito, lint a 30 problemi (identico al riferimento,
  tutti della famiglia `react-hooks/immutability`/`purity` preesistente), e
  bundle Metro **iOS 200 / Android 200** senza errori di risoluzione. Chiaro
  e scuro, iOS e Android, testo a +2: da guardare.
- **La virtualizzazione della sezione Argomenti di Progressi**, già aperta dal
  giro precedente e fuori da questa fase (è una ristrutturazione dello
  scroll, non un cambio di componenti).
- **Il toast di conferma** per "Segna come ripassato": sarebbe un componente
  nuovo, e la fase dice di non aggiungere funzioni.
