# Aurey rapido — orb ridotto, foglio rifatto, movimento

Specifica per il FrontendDev. Base: `DESIGN-SPEC.md` §2.9, §3, §4.5; regole di `CLAUDE.md`.
Misure in punti RN, schermo di riferimento 390×844 (iPhone 14, `insets.bottom` 34).
**[Inference]** = dedotto leggendo il codice o per calcolo, non provato su dispositivo.
Dove le skill di animazione contraddicono `CLAUDE.md` vince `CLAUDE.md`: niente `entering`/`exiting`,
niente `NativeTabs`; si usano `FadeIn`, `LinearTransition`, shared value + `useAnimatedStyle`, Pressable/Gesture.

---

## 0. Decisioni in breve

1. **Orb 48 pt** (oggi 62), uguale alla pillola della capsula (`PILL_HEIGHT` 48), **centrato sulla linea mediana
   della capsula** (62). Segno di Aurey 26 (rapporto 0,54, come oggi). Gap orb–capsula 12 (`spacing.md`).
   Ombra più corta, niente alone fisso. Il centro dell'orb resta alla stessa altezza di prima.
2. **Foglio**: fondo `background`, maniglia + testata (tessera 36 con segno, "Aurey", espandi 40) + chip di contesto
   + domanda + 2 suggerimenti + campo. Alto `0,62·H` (≈523 su 844, limite 560) in mezza altezza, `0,92·H` in piena.
   Si apre con un morph dall'orb (la pillola verde si allunga e diventa carta), contenuto a cascata dopo.
3. **Movimento principale**: apertura `withTiming` **400 ms** curva `drawer` `(0.32,0.72,0,1)`; chiusura **260 ms**
   stessa curva; ogni gesto (cambio di altezza, dismiss) è una **molla** `{ duration: 320, dampingRatio: 0.82 }`
   con la velocità del dito. Cascata: base 110 ms, passo 40 ms, ogni elemento 320 ms curva `out`, salita 8 pt.

---

## 1. Orb e barra

### 1.1 Misure

| Parte | Oggi | **Nuovo** | Perché |
|---|---|---|---|
| `ORB_SIZE` | 62 | **48** | = `PILL_HEIGHT`; pesa come la pillola accesa, non come l'intera capsula |
| Posizione verticale | `bottom = bottomGap` (basso allineato) | **`bottom = bottomGap + (BAR_HEIGHT − ORB_SIZE)/2 = bottomGap + 7`** | centro sulla mediana della capsula: stesso centro di prima, quindi nessun salto percepito |
| `ORB_GAP` | 14 | **12** (`spacing.md`) | ≈ 2 × `PILL_INSET` (6): l'aria tra capsula e orb ha lo stesso ritmo di quella dentro la capsula |
| Margine destro | 24 | **24** (= `SIDE_MARGIN`) | simmetrico al margine sinistro della capsula |
| `AureyMark` | 34 | **26**, `color: hero.on` | 26/48 = 0,54; l'icona delle tab è 24/48 = 0,5 e il segno è largo, quindi ottico +2 |
| Area di tocco | 62 | visivo 48 + `hitSlop 4` = **56** | ≥ 44; lo slop non tocca la capsula (distanza 12) |
| Puntino di attenzione | 12, `top 3 right 3` | **12, `top 0, right 0`**, bordo 2 `background` | su un cerchio di raggio 24 il punto a 45° sta a 7 dall'angolo del riquadro; il centro del puntino (6) cade a ~1 dal bordo: sporge appena, resta leggibile |
| Anello di pressione | Svg 72, r 33,5, tratto 3 | **Svg 56** a `top/left −4`, **r 26,5**, tratto 3, circonferenza **166,50** | bordo interno 25 (1 oltre il raggio dell'orb 24), esterno 28; sta dentro l'area di tocco |
| Scala in pressione | 0,92 | **0,94** | oggetto più piccolo: 0,92 = −3,8 pt, 0,94 = −2,9 pt `[Inference]` |
| Ombra | `elevation.orb` 62 | **`elevation.orb` nuovo:** `inset 0 1px 0 rgba(255,255,255,0.3), 0 8px 18px -8px rgba(20,81,58,0.5)` | scala con l'orb; resta meno intensa dell'ombra verde delle carte |

**Capsula** (cambia solo la larghezza): `right = SIDE_MARGIN + ORB_SIZE + ORB_GAP = 84`.
Su 390: larghezza 282 (era 266); posto = (282 − 2)/4 = **70** (era 66); pillola 58×48 (era 54×48).
Su 360: 252, posto 62,5, pillola 50,5. Su 320: 212, posto 52,5, pillola 40,5 (l'icona 24 sta; tocco 52 ≥ 44).
Nessuna altra modifica a `floating-tab-bar.tsx`: `<AureyOrb bottom={bottomGap + (BAR_HEIGHT − ORB_SIZE)/2} />`.

**Origine dell'apertura** (iPhone 14, `bottomGap` 22):
- `x = screenWidth − SIDE_MARGIN − ORB_SIZE/2 = 390 − 24 − 24 = 342`
- `y = screenHeight − bottom − ORB_SIZE/2 = 844 − 29 − 24 = 791` (= mediana della capsula: 844 − 22 − 31)
- La formula già scritta in `openSheet` resta giusta (usa `ORB_SIZE` e `bottom`). **Meglio ancora:** misurare al tocco con
  `ref.current.measureInWindow((x, y, w, h) => origin = { x: x + w/2, y: y + h/2, size: w })`, dal gestore `onPress`
  (non dal render): su Android con barre trasparenti `useWindowDimensions().height` può non coincidere con lo schermo
  `[Unverified]`.
- `AureySheetRequest.origin` guadagna `size` (48 per l'orb, 56 per la bolla): il morph parte da `size / screenWidth`,
  non dal 56 scritto a mano.

**Menu a pressione lunga**
- `bottom = bottom + ORB_SIZE + 12` (formula invariata → `bottomGap + 67`; il bordo basso del menu sta 12 sopra l'orb), `right: 24`.
- Misure invariate: larghezza 236, padding 6, raggio `radius.menu` 22, voci min 52, icone tonde 32.
  Altezza ≈ 123 (6 + 52 + 5 + 52 + 6 + bordo 2) `[Inference]`.
- **Origine della scala sull'orb, non sull'angolo:** `transformOrigin: [MENU_WIDTH − 24, menuHeight + 12 + 24]` = `[212, 159]`
  (l'altezza si legge da `onLayout`; in mancanza, `'bottom right'` va bene). Così il menu "esce" dal centro dell'orb.
- Velo `scrimLight`. L'orb resta visibile sotto il velo: nessuna modifica.

### 1.2 Stati dell'orb

| Stato | Resa |
|---|---|
| Riposo | gradiente `hero.orb`, segno 26 bianco, ombra `elevation.orb`. Fermo. |
| Pressione | scala 0,94, anello si riempie (§3 A1–A2) |
| Aurey sta rispondendo (`presence.busy`) | `AureyMark thinking` (esiste già): rotazione 6 s + respiro |
| Attenzione | puntino `warm` che respira + alone (§3 A3). Il warm qui significa "scadenza vicina" (`aurey-attention.ts`): non cambia significato |
| Sheet aperto | l'orb resta sotto il velo e sotto il pannello; non si anima |
| Accessibilità | `accessibilityLabel="Aurey. Tieni premuto per le opzioni"` (invariata), azione `longpress` "Opzioni di Aurey" (invariata), `accessibilityHint="Apre la conversazione"` nuovo |

---

## 2. Il foglio rapido

### 2.1 Struttura (dall'alto)

```
┌──────────────────────────────────────────┐  raggio sup. 28, fondo background, elevation.sheet,
│              ▬▬▬  (36×4)                 │  bordo sup. hairline `border` (serve in scuro)
│ [tessera 36] Aurey                 [↗ 40]│  testata, riga 56
│              sta scrivendo…              │  (riga 2 solo mentre risponde)
│ (● Sta guardando Statistica · 12 giorni) │  chip di contesto, 32
│                                          │
│ Cosa ti serve adesso?                    │  domanda
│ ┌──────────────────────────────────────┐ │
│ │ (ic) Cosa studio adesso?             │ │  suggerimento 1
│ │      2 attività nel piano di oggi    │ │
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │
│ │ (ic) Spiegami Test d'ipotesi         │ │  suggerimento 2
│ └──────────────────────────────────────┘ │
│ ( Scrivi ad Aurey…                  (➤) )│  campo 54
└──────────────────────────────────────────┘  + insets.bottom + 12
```

Chi possiede cosa (riuso di `AureyChatView`, nessuna seconda chat):
- **`AureySheet`** possiede: pannello, maniglia, testata, gesti, morph, velo.
  Chiama `AureyChatView` con `showsHeader={false}`, `onExpand` non più passato (il bottone sta nella testata del foglio).
- **`AureyChatView`** possiede: chip di contesto (`showsGrounding`, già c'è), stato vuoto, lista, campo, annulla/quota.
  Nuove prop: `variant?: 'sheet' | 'screen'` (decide sottotitolo, numero di suggerimenti, margini), `entranceKey?: number`
  (rilancia la cascata a ogni apertura senza rimontare la chat e perdere la bozza), `onComposerFocus?: () => void`
  (il foglio passa in piena altezza), `onFirstSend?: () => void`.

### 2.2 Misure

| Elemento | Misura |
|---|---|
| Pannello | altezza metà `min(0,62·H, 560)` (≈523), piena `0,92·H` (≈777). Tenere il pannello alto `piena + OVERSCAN` con `bottom: −OVERSCAN` (OVERSCAN 80) così la gomma verso l'alto non scopre il fondo. Mai animare `height`: si muove con `translateY`. |
| Maniglia | 36×4, raggio 2, `textSubtle` con `opacity 0,4` (in scuro `border` è quasi invisibile), `paddingTop 10`, area di trascinamento **44 di altezza** a tutta larghezza |
| Testata | riga `paddingHorizontal 20`, gap 10, altezza min 40 (cresce col testo ingrandito). Zona di trascinamento = maniglia + testata. |
| Tessera Aurey | 36×36, `radius.dateBox` 12, `hero.orb` (`GradientFill`), `AureyMark 24` bianco, `thinking={busy}` |
| Titolo | "Aurey", `typeV2.sheetTitle` 18/22, `text`. Seconda riga solo mentre risponde: "sta scrivendo…", `typeV2.eyebrow` 13/16, `textMuted`, `accessibilityLiveRegion="polite"` |
| Espandi | cerchio 40, `muted`, icona `expand` 18 `textMuted`, `hitSlop 2` (tocco 44), etichetta "Apri a schermo intero" |
| Chip di contesto | `marginHorizontal 20`, `marginTop 10`, altezza 32, `paddingHorizontal 14`, pill, `accentMuted`, punto 7 `accent`, gap 8, testo `typeV2.eyebrow` 13/16 `accent`, una riga, "Sta guardando {riga}". `alignSelf: 'flex-start'`. |
| Domanda | `marginTop 18`, `typeV2.cardTitle` 22 con `lineHeight 28`, `text`: "Cosa ti serve adesso?" |
| Sottotitolo | solo in piena altezza: `typeV2.body` 15/22, `textMuted`, max 2 righe (`EMPTY.aureyChat`). In mezza altezza non c'è: non entra. |
| Suggerimento | scheda `card`, bordo hairline `border`, raggio `radius.card` 20, `elevation.card`, padding `12 16`, gap 14, **min-height 64**; `marginTop 14` il primo, gap 10 tra due. Icona: cerchio 40 `accentMuted`, icona 18 `accent` tratto 1,9. Titolo `typeV2.button` 16/20 con `letterSpacing −0,16`, `text`. Hint `IOSTypeScale.footnote` 13/18 `textSubtle`. |
| Quanti suggerimenti | 2 (il terzo di `buildOpeningPrompts` non si mostra nel foglio). Se lo spazio libero del blocco (da `onLayout`) è < 190 → 1 solo (schermi bassi, testo grande). `[Inference]` |
| Blocco vuoto | dentro uno `ScrollView` (`keyboardShouldPersistTaps="handled"`): con font al 200 % le schede restano raggiungibili |
| Campo | capsula `muted`, **altezza min 54** = bordo 2 + padding verticale 4 + `TextInput` `minHeight 42`; `paddingLeft 18`, `paddingRight 4`; focus: `card` + bordo 2 `accent` (il bordo c'è sempre, trasparente: nessun salto). Testo `typeV2.button` senza il peso (16/21 regular = `typography.body`), placeholder "Scrivi ad Aurey…" `textSubtle`. `maxHeight 120`. |
| Invio | 42×42 (+`hitSlop 1` = 44), pill. Vuoto: fondo `accentMuted`, freccia `accent`. Pronto: fondo `accentFill`, freccia `onAccentFill`. Mentre risponde: **fondo `text`, icona stop `background`** (neutro). |
| Fondo | `marginBottom = tastiera aperta ? 12 : insets.bottom + 12` |
| Quota | "N messaggi rimasti oggi (piano Free)" `typeV2.meta` 12/15 `textSubtle`: **solo se N ≤ 5** o in piena altezza `[Inference]`, perché in un foglio rapido è rumore fisso. A 0: campo disattivato, stessa riga con "Torna domani o passa a Plus" **[Unverified: dipende dalla decisione sui limiti]**. |
| "Annulla" ultima azione | invariato (riga `muted` sopra il campo, 40 di altezza) |
| Modalità demo | invariata (riga `muted` 12/15 sotto la chip) |

### 2.3 Gerarchia tipografica (token `typeV2` / `IOSTypeScale`)

1. Domanda `cardTitle` 22/28 (l'unico testo grande)
2. Titolo scheda `button` 16/20 600
3. "Aurey" `sheetTitle` 18/22 600 (è un'etichetta: sta sopra 16 solo per l'ancoraggio della testata)
4. Corpo messaggi: invariato (`AureyMessageBubble`)
5. Hint / chip / stato `eyebrow` 13/16 500 e `footnote` 13/18 400
6. Quota `meta` 12/15

### 2.4 Contesto: suggerimenti per schermata

L'orb vive solo sulle quattro tab, quindi `screenContext` è home / calendario / esami / progressi
(`parseAureyScreenContext`). `buildOpeningPrompts` oggi sa solo di piano, argomento più debole e sessioni saltate.
**Proposta** (ogni hint deve venire da un dato vero, come già la regola della funzione; se il dato manca la riga non esce):

| Schermata | 1 | 2 |
|---|---|---|
| Home | "Cosa studio adesso?" · "N attività nel piano di oggi" | "Spiegami {argomento più debole}" · "Sei al N % — fra i più indietro" |
| Calendario | "Come organizzo la settimana?" · "N sessioni nei prossimi 7 giorni" | "Ho saltato delle sessioni" · "N da recuperare" (solo se > 0, altrimenti "Dove inserisco 1 ora libera?" · "Hai N h libere giovedì") |
| Esami | "Da dove inizio con {prossimo esame}?" · "{N} giorni, {P} % pronto" | "Quale esame è più indietro?" · "{esame} è al {P} %" (solo se ≥ 2 esami) |
| Progressi | "Come sto andando?" · "Serie di {N} giorni" | "Cosa miglioro questa settimana?" · "{N} min sotto il ritmo" |

**[Unverified]** non ho letto tutto `aurey-context.ts`: i campi `weeklySessions`, `freeHours`, `pace` potrebbero non esserci.
Il FrontendDev mette per prima la riga che c'è oggi per Home e aggiunge le altre solo dove il dato esiste.

### 2.5 Stati

| Stato | Resa |
|---|---|
| **Vuoto** (nessun messaggio) | testata, chip, domanda, 2 suggerimenti, campo. Mezza altezza. |
| **Carico** (thread non ancora letto) | domanda e schede come scheletro: barre `grouped`, opacità 1↔0,5 in 1400 ms (come `EsameDettaglio`); campo già attivo. Fermo con Riduci movimento. |
| **In conversazione** | blocco vuoto sparito; lista messaggi; sopra il campo la riga di chip contestuali (`buildContextualChips`) e "Annulla"; testata con "sta scrivendo…" mentre risponde. Piena altezza se partiva da mezza (§3 A10). |
| **Sta scrivendo** | bolla di Aurey con tre punti 6 pt (`textSubtle`) e testo "Aurey sta scrivendo…" `meta`; segno nella testata che gira; invio → stop. Il testo c'è sempre (accessibilità), i punti animano soltanto. |
| **Errore del messaggio** | invariato: bolla in errore con "Riprova" (`AureyMessageBubble`). Nessun warm: l'errore usa `danger`, già nel codice. |
| **Errore di caricamento** (`onLoadError`) | dentro il foglio, non a schermo intero: tessera vetro non serve (fondo chiaro); cerchio 56 `muted`, icona X `textMuted`, "Qualcosa non ha funzionato" `cardTitle`, "Riprova: i tuoi dati restano al sicuro su questo dispositivo." `body` `textMuted`, bottone compatto 44 `accentFill` "Riprova". Testi presi da DESIGN-SPEC §2.6. |
| **Tastiera aperta** | vedi §3 A9: il foglio passa in piena altezza; il campo sta sopra la tastiera con `KeyboardAvoidingView` (`padding` su iOS). Senza `insets.bottom`. |
| **Senza rete / demo** | riga "Modalità demo: backend non collegato." invariata |

### 2.6 Accessibilità

- Pannello: `accessibilityViewIsModal`, `onAccessibilityEscape={close}` (iOS, gesto "Z"). Sul velo resta il bottone "Chiudi" (già c'è).
- Maniglia: `accessibilityRole="adjustable"`, etichetta "Altezza del foglio", valore "mezza"/"piena",
  `accessibilityActions` `increment` ("Espandi"), `decrement` ("Riduci o chiudi"). Chi non può trascinare ha comunque il bottone espandi.
- Target ≥ 44: espandi 40 + slop, invio 42 + slop, schede 64, orb 48 + slop, chip del contesto non è un controllo.
- Titoli delle schede: `accessibilityLabel = "{titolo}. {hint}"`, ruolo `button`.
- "sta scrivendo…": `accessibilityLiveRegion="polite"`, e al termine la risposta si annuncia da sola (bolla).
- Riduci movimento: §3, ogni riga ha la sua versione. Testo ingrandito: nessuna altezza fissa nei testi, il blocco vuoto scorre.

### 2.7 Contrasto (calcolato, WCAG 2.x; formula di DESIGN-SPEC §1.5)

| Coppia | Chiaro | Scuro |
|---|---|---|
| `text` su `background` (domanda, titolo) | 16,41 | ≥ 13 |
| `textMuted` su `background` (sottotitolo, "sta scrivendo") | 6,42 | ≥ 6,9 |
| `textSubtle` su `card` (hint) | 5,25 | ≥ 5,1 |
| `textSubtle` su `muted` (placeholder) | 4,77 | 5,10 |
| `accent` su `accentMuted` su `background` (chip) | 5,2 | 6,05 |
| `accent` su `accentMuted` su `muted` (invio a riposo, icona) | ~4,85 `[calcolato a mano]` | ≥ 5,5 |
| `onAccentFill` su `accentFill` (invio pronto) | 6,12 | 6,12 |
| `background` su `text` (stop) | 16,41 | ≥ 13 |
| bianco su `hero.orb` (segno, centro `#1e6f4c`) | 6,12 | 6,12 |
| `warm` su `background` (puntino) | 5,97 | 6,17 |

Il bianco sul punto più chiaro del gradiente dell'orb (`#34a577`) fa 3,09: è fuori dal segno, e il segno è elemento grafico (soglia 3:1).
Il bordo superiore del foglio in scuro (`border`, bianco 8 %) è l'unico confine contro il velo nero: non toglierlo.

---

## 3. Animazioni

Convenzioni: tutte su UI thread, `transform` e `opacity` salvo dove scritto. Un solo haptic per azione, nello stesso frame
del visivo, mai da solo. Frequenza: A1–A3 sono sulle tab (vista sempre) → solo quello che serve a capire.
`R.M.` = versione con Riduci movimento.

### A1. Pressione dell'orb — *feedback*
- **Tier**: decine di volte al giorno → < 150 ms. **Strumento**: shared value da `onPressIn`/`onPressOut` (già così).
- **Proprietà**: `transform: scale`. **Dentro**: `withTiming(0.94, { duration: 100, easing: press })`; **fuori**: `withTiming(1, { duration: 160, easing: press })`. Niente rimbalzo (nessuna quantità di moto).
- **Interruzione**: ogni `set` riparte dal valore corrente; tenere premuto e sollevare riporta a 1 senza salti.
- **R.M.**: niente scala; `opacity 1 → 0,85` in 100 ms e ritorno in 160 ms.
- **Haptic**: nessuno in pressione. Uno solo alla conferma: al rilascio se è un tocco (`hapticFor('menuOpened')`, già in `openSheet`), a 450 ms se è tenuta (già in `openMenu`). Mai entrambi.

### A2. Anello di tenuta — *spiegazione* (dice "continua a tenere")
- **Tier**: occasionale. **Strumento**: `useAnimatedProps` su `strokeDashoffset` (come oggi).
- **Curva**: lineare (moto costante, progresso). **Tempi**: ritardo **120 ms** (un tocco normale non vede l'anello), poi **330 ms** lineari → completa a 450 ms, quando scatta `onLongPress`.
  `ring.set(withDelay(120, withTiming(1, { duration: 330, easing: Easing.linear })))`; dashoffset = `166,5 · (1 − ring)`.
- **Interruzione**: `onPressOut` fa `cancelAnimation(ring); ring.set(0)`. Se la tenuta è finita (menu aperto) l'anello torna a 0 senza animare.
- **R.M.**: niente anello; la tenuta si sente solo da A1-R.M. (opacità) e dall'apertura del menu a 450 ms.
- **Haptic**: quello di A1, al frame in cui si apre il menu.

### A3. Respiro dell'orb — *state indication* (solo se Aurey ha qualcosa da dire)
- **Tier**: rara. L'orb è sempre in vista, quindi **a riposo non respira**: un'animazione infinita su un elemento visto 100 volte al giorno stanca. `[Inference]`
- Quando `attention.active` **e** schermata a fuoco (`useIsFocused()` della tab bar; si ferma anche con `AppState !== 'active'`):
  - **Alone**: cerchio 48 dietro l'orb, fondo `accent`, `opacity 0,28 → 0` e `scale 1 → 1,35`, **1800 ms** `out`, riposo 600 ms; **3 cicli** poi fermo
    (`withRepeat(withSequence(withTiming…, withDelay(600, …)), 3, false)`). Avviato da `useFocusEffect` (listener, non nel corpo di un effect: regola del Compiler), `cancelAnimation` nel cleanup.
  - **Puntino**: `Breathe` (esiste: 1 → 0,35 → 1 in 2400 ms) montato solo a fuoco; fuori fuoco è una `View` ferma.
- **Strumento**: shared value + `useAnimatedStyle`. **Proprietà**: `opacity`, `transform: scale`.
- **R.M.**: nessun alone; puntino fermo a opacità 1.
- **Haptic**: nessuno (non causato dall'utente).
- Se il prodotto vuole un respiro sempre acceso: stessi valori, ma `withRepeat(..., -1)` e ampiezza 0,16 `[Inference: sconsigliato]`.

### A4. Menu a pressione lunga — *spatial consistency*
- **Tier**: occasionale. **Strumento**: shared value al mount di `OrbMenu` (già così). **Proprietà**: `opacity`, `scale`, `translateY`.
- **Tempi**: 240 ms curva `press` (già `duration.menu`). Scala **0,92 → 1**, `translateY 6 → 0`, `transformOrigin` sull'orb (§1.1).
- **Voci a cascata**: opacità 0 → 1, 160 ms, ritardo 30 ms per voce (2 voci: 0 e 30 ms). Non bloccano il tocco.
- **Chiusura**: 160 ms (scala 1 → 0,96, opacità → 0), più veloce dell'apertura. Si chiude con `Modal` che resta montato fino a fine animazione (`visible` portato a false nel callback).
- **R.M.**: solo opacità, 150 ms lineare.
- **Haptic**: quello di A2 (già scattato).

### A5. Apertura del foglio: morph dall'orb — *spatial consistency*
- **Tier**: occasionale (decine al giorno al massimo). **Strumento**: un solo shared value `openHeight` (0, mezza, piena); tutto il resto ne deriva. **Proprietà**: `transform` (translateX/Y, scale uniforme), `opacity`, raggi (ridisegno senza layout; già così).
- **Tempo**: `withTiming(halfHeight, { duration: 400, easing: drawer })`. È un tocco, nessuna velocità da ereditare: il timing è deterministico; la molla serve ai gesti (A7).
- **Morph** `m = clamp(openHeight / halfHeight, 0, 1)`; `s0 = origin.size / screenWidth` (0,123 per l'orb):
  - `scale = lerp(s0, 1, m)` **uniforme** (con scala non uniforme `borderRadius` diventa ellittico e l'orb non è più un cerchio `[Inference]`)
  - `translateX = lerp(ox − W/2, 0, m)`, `translateY = lerp(oy − restCy, F − halfHeight, m)` con `restCy` il centro del pannello a riposo (`H + OVERSCAN − P/2` se il pannello è alto `P = F + OVERSCAN`)
  - `radiusTop = lerp(max(W, P)/2, 28, m)`, `radiusBottom = lerp(max(W, P)/2, 0, m)`: con scala uniforme un raggio enorme si limita alla metà della larghezza e dà una pillola
  - `opacity pannello = clamp(m / 0.15, 0, 1)`: parte invisibile, così non si vede la "colonna" alta e sottile del pannello non ancora scalato; nei primi frame c'è solo l'orb vero
  - **pelle verde**: strato `GradientFill hero.orb` a tutta area del pannello, `opacity = 1 − clamp(m / 0.45, 0, 1)`. Il pannello nasce come pillola verde che si allunga e vira a carta `background`
  - **segno fantasma**: `AureyMark 26` bianco fisso al centro dell'orb (fuori dal pannello, non scala), `opacity = 1 − clamp(m / 0.25, 0, 1)`: il segno non sparisce di colpo quando il pannello copre l'orb
  - **velo**: `opacity = clamp(openHeight / halfHeight, 0, 1)` (già così), `colors.scrim`
  - **contenuto**: contenitore con `opacity = clamp((m − 0.55) / 0.3, 0, 1)`: il testo non si vede mentre il pannello è ancora molto compresso
- **Interruzione**: ogni nuovo `set` o gesto riparte dal valore corrente (`dragStart = openHeight.get()`), niente teletrasporto; un secondo tocco sull'orb mentre apre è ignorato (il Modal copre).
- **R.M.**: niente morph né scala: pannello alla posizione finale, `opacity` 0 → 1 in 150 ms lineare, velo 150 ms, cascata (A8) in un solo gruppo.
- **Haptic**: `hapticFor('menuOpened')` al tocco dell'orb (già c'è). Nessun altro.

### A6. Chiusura: morph inverso — *spatial consistency*
- **Tier**: come A5, ma più veloce: l'uscita non deve far aspettare. **Tempo**: `withTiming(0, { duration: 260, easing: drawer }, finished => finished && scheduleOnRN(onClose))` (token `sheetClose`).
- Stesse interpolazioni di A5 al contrario: nell'ultimo tratto il pannello si ritira nella pillola verde, il segno fantasma riappare, l'orb vero resta sotto. Nessun frame in cui orb e pannello mostrano due cose diverse.
- Da piena altezza il tragitto è più lungo ma il tempo è lo stesso (la curva `drawer` parte veloce).
- **Interruzione**: riaprire durante la chiusura non è possibile (il Modal copre l'orb); il tocco sul velo/Indietro durante l'apertura chiude da dove si è.
- **R.M.**: dissolvenza 150 ms, nessun movimento. **Haptic**: nessuno.
- Quando la chiusura parte da un gesto, vedi A7 (molla con velocità).

### A7. Trascinamento tra mezza e piena, gomma e dismiss — *feedback + preventing a jarring change*
- **Tier**: occasionale. **Strumento**: `Gesture.Pan()` sulla zona maniglia+testata (44 + 56), `activeOffsetY([-8, 8])`, `failOffsetX([-24, 24])`. Nessun `setState` nel gesto.
- **Seguire il dito**: `openHeight = dragStart − translationY`.
  - Sopra la piena: **gomma** `rubberband(over, 160, 0.55)` con `rubberband(o, d, c) = o·d·c / (d + c·|o|)` (massimo ~88 pt, coperto da `OVERSCAN 80`).
  - Sotto la mezza: segue libero; il morph A5 si riavvolge in modo continuo fino all'orb.
  - Se la tastiera è aperta, `Keyboard.dismiss()` all'`onStart` (il primo trascinamento chiude la tastiera).
- **Al rilascio** (`onEnd`): `projected = openHeight − velocityY · 0,12` (120 ms di inerzia; `velocityY` in pt/s, verso il basso positivo).
  - **Dismiss** se `velocityY > 800` **oppure** `projected < halfHeight · 0,5` (velocità o distanza, non solo distanza).
    `openHeight.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: −velocityY, overshootClamping: true }, fin => fin && scheduleOnRN(onClose)))`.
  - **Piena** se `velocityY < −700` oppure `projected > (half + full)/2`; altrimenti **mezza**.
    `openHeight.set(withSpring(target, { duration: 320, dampingRatio: 0.82, velocity: −velocityY }))`. Il rimbalzo c'è perché il gesto aveva quantità di moto.
- **Haptic**: `hapticFor('selection')` **una volta**, in `onEnd`, solo se il tragitto finisce su un'altezza diversa da quella di partenza (la "tacca" che si aggancia); mai durante il trascinamento. Il dismiss non ha haptic.
- **Interruzione**: riprendere la maniglia mentre la molla corre riparte da `openHeight.get()`; la velocità si eredita perché si legge a ogni `onStart`.
- **R.M.**: stessi gesti, ma l'assestamento è `withTiming(target, { duration: 150 })` senza rimbalzo né gomma (la gomma diventa un blocco secco).

### A8. Ingresso a cascata — *preventing a jarring change*
- **Tier**: occasionale. **Strumento**: `FadeIn` (esiste) con `delay`, `duration` e **nuova prop `drift`** (default 12; qui 8). Una `key` che cambia a ogni apertura (`entranceKey`) rilancia la cascata senza rimontare la chat. Elementi **affiancati, mai annidati**.
- **Proprietà**: `opacity` 0 → 1 e `translateY 8 → 0`. **Curva** `out` `(0.22,1,0.36,1)`, **320 ms** per elemento.
- **Ritardi** (dall'inizio dell'apertura): la cascata parte quando il pannello è già ~80 % aperto.

| Elemento | Ritardo |
|---|---|
| testata (tessera + titolo + espandi) | 110 ms |
| chip di contesto | 150 ms |
| domanda (+ sottotitolo) | 190 ms |
| suggerimento 1 | 230 ms |
| suggerimento 2 | 270 ms |
| campo | 310 ms |

  Passo 40 ms (le skill indicano 30–80). Ultimo elemento a vista a 310 + 320 = 630 ms: **non blocca l'input**, il campo e le schede sono toccabili da subito.
- Maniglia: ferma (appartiene al pannello).
- **Interruzione**: se il foglio si chiude durante la cascata, il pannello scende comunque; gli elementi non hanno stato da riavvolgere.
- **R.M.**: un solo gruppo, opacità 150 ms lineare, nessun ritardo, nessuna salita.
- **Haptic**: nessuno (non causata dall'utente).

### A9. Tastiera → piena altezza — *explanation*
- **Tier**: ogni volta che si scrive. **Strumento**: stessa molla di A7, avviata da `onComposerFocus`, **non** da un effetto.
- `openHeight.set(withSpring(fullHeight, { duration: 320, dampingRatio: 1 }))` (smorzamento 1: niente rimbalzo mentre la tastiera sale).
- Dopo il blur il foglio **resta** in piena (non si richiude da solo: cambiare altezza mentre si lavora disorienta).
- Se è già piena: niente. **R.M.**: `withTiming(…, { duration: 150 })`. **Haptic**: nessuno.
- La tastiera in sé non si anima (è del sistema, tier 100+/giorno).

### A10. Dal vuoto alla conversazione — *preventing a jarring change*
Vincolo: niente `entering`/`exiting`. Il blocco vuoto (domanda + schede) è un **overlay assoluto** sopra la lista (`top:0, left:0, right:0`), non l'`ListEmptyComponent`.
1. **Invio** (campo, scheda o chip): un solo haptic, già in `send()` (`stateChanged`). Le schede passano a `haptic="none"` (oggi `Card haptic="selection"` + `send()` fa **due** haptic per una azione: da togliere).
   Aggiungere se serve `onFirstSend` → il foglio va in piena (spring di A9) quando si parte da mezza.
2. **Il blocco vuoto esce**: `opacity 1 → 0` e `translateY 0 → −6`, **140 ms** `press`, avviato dal gestore di invio; a fine animazione (`scheduleOnRN`) si smonta. Con `pointerEvents="none"` subito.
3. **La lista entra nello stesso punto**: il messaggio dell'utente è già in flusso (l'overlay non occupa spazio), quindi non c'è nessun salto di layout. Il messaggio nuovo usa `FadeIn` con `duration 320`, `drift 8`, **ritardo 60 ms**; la bolla di Aurey 140 ms. Solo per i messaggi aggiunti da `send()` (prop `animateIn` su `AureyMessageBubble`, valorizzata per id): le righe che la `FlatList` rimonta scorrendo **non** si animano.
4. **Cambi di layout sotto la lista** (compare la riga di chip contestuali, compare "Annulla", il campo si sposta): contenitore inferiore con `layout={LinearTransition.duration(240).easing(out)}`; la lista con `itemLayoutAnimation` uguale. Il campo scivola invece di saltare di ~40 pt.
   Il codice usa già `LinearTransition.springify()` in `esami.tsx`: in alternativa la stessa molla (**[Unverified]** i metodi `duration`/`dampingRatio` su layout in Reanimated 4.5.1).
- **Nuova conversazione** (thread svuotato): l'overlay torna a opacità 1 con `FadeIn` (chiave nuova), 320 ms.
- **R.M.**: stesse transizioni senza `translateY`, 150 ms lineare; `layout` senza animazione.

### A11. "Sta scrivendo…" — *state indication*
- **Tier**: ogni risposta. **Strumento**: tre `View` 6 pt con `withRepeat` al mount del componente dedicato.
- **Proprietà**: `opacity 0,3 → 1 → 0,3`, **1200 ms** per ciclo, curva `breath`, sfasamento **160 ms** tra i punti. Niente scala (evita distorsione dei cerchi).
- Il segno nella testata gira (`thinking`, già c'è) e la riga "sta scrivendo…" compare con `LinearTransition` (la prima riga sale di 8 pt, 240 ms `out`).
- Quando arriva il primo token i punti si sostituiscono con il testo senza animazione: lo streaming è già movimento.
- **R.M.**: punti fermi a opacità 0,6; resta il testo; il segno non gira (già gestito da `AureyMark`).
- **Haptic**: nessuno all'arrivo di ogni risposta `[Inference]`: oggi `send()` ne fa uno anche a risposta completa; consigliato toglierlo (non è un'azione dell'utente e può arrivare a foglio chiuso).

### A12. Invio ↔ stop — *feedback*
- **Tier**: ogni messaggio → corto. **Strumento**: due livelli icona sovrapposti. **Proprietà**: `opacity` e `scale 0,8 → 1`, **140 ms** `press`; fondo del pulsante con transizione di colore **160 ms** (`transitionProperty: 'backgroundColor'` Reanimated CSS, o `interpolateColor`).
- Pressione: `PressableScale` già dà 0,97. **R.M.**: solo cambio di opacità. **Haptic**: quello dell'invio (A10); lo stop: nessuno.

### A13. "Apri a schermo intero" — *spatial consistency*
- Il pulsante chiama `router.push('/assistant')`; il foglio **non** si anima da solo: resta com'è mentre la push (350 ms, nativa) lo copre, poi si smonta senza animazione dopo `InteractionManager.runAfterInteractions`. **[Unverified]**: da guardare su iPhone per un eventuale lampo del foglio.
- Haptic: nessuno (la transizione di navigazione è il feedback). **R.M.**: la push diventa dissolvenza (già gestito dal navigatore).

---

## 4. Token da aggiungere a `src/constants/theme.ts`

### 4.1 `Motion.duration` (aggiunte)

| Nome | Valore | Uso |
|---|---|---|
| `pressIn` | `100` | A1 pressione |
| `holdDelay` | `120` | A2 ritardo prima dell'anello |
| `hold` | `450` | A2 tempo di tenuta (sostituisce `HOLD_MS` locale) |
| `sheetOpen` | `400` | A5 (oggi `sheet` 420 resta per gli altri fogli) |
| `sheetClose` | `260` | A6 |
| `reveal` | `320` | A8 ogni elemento della cascata |
| `revealBase` | `110` | A8 ritardo del primo elemento |
| `stagger` | `40` | A8 passo |
| `leave` | `140` | A10 uscita del blocco vuoto |
| `halo` | `1800` | A3 un ciclo dell'alone |
| `typing` | `1200` | A11 ciclo dei punti |

### 4.2 `Motion.settle` (nuovo gruppo, forma `{ duration, dampingRatio }` per `withSpring`)

| Nome | Valore | Uso |
|---|---|---|
| `detent` | `{ duration: 320, dampingRatio: 0.82 }` | A7 mezza ↔ piena, A9, A10 (con `velocity`) |
| `dismiss` | `{ duration: 300, dampingRatio: 1, overshootClamping: true }` | A7 chiusura da gesto |

Tipo: `export type SettleSpring = { duration: number; dampingRatio: number; overshootClamping?: boolean }`.

### 4.3 `Elevation` (modifica e aggiunta)

| Nome | Valore |
|---|---|
| `orb` (**modificato**) | `inset 0 1px 0 rgba(255,255,255,0.3), 0 8px 18px -8px rgba(20,81,58,0.5)` |

Nessun altro cambio: `sheet`, `menu`, `card`, `tabBar` bastano.

### 4.4 Misure (nuovo oggetto, non fa parte di `Theme`: import diretto, come `FontFamily`)

```ts
export const AureyMetrics = {
  orb: 48,
  orbMark: 26,
  orbGap: 12,
  orbHitSlop: 4,
  orbRing: 56,        // lato dell'Svg
  orbRingRadius: 26.5,
  orbRingStroke: 3,
  orbDot: 12,
  sheetHalfRatio: 0.62,
  sheetHalfMax: 560,
  sheetFullRatio: 0.92,
  sheetOverscan: 80,
  rubberDimension: 160,
  rubberConstant: 0.55,
  dismissVelocity: 800,
  expandVelocity: -700,
  throwSeconds: 0.12, // inerzia per la proiezione al rilascio
  dragZone: 44,
  headerTile: 36,
  headerTileMark: 24,
  expandButton: 40,
  composerMin: 54,
  sendButton: 42,
} as const;
```

`ORB_SIZE` di `aurey-orb.tsx` diventa `AureyMetrics.orb`. Nessun colore nuovo: tutto si ottiene con i token esistenti
(`scrim`, `scrimLight`, `accent`, `accentMuted`, `accentFill`, `onAccentFill`, `muted`, `card`, `text`, `textSubtle`, `warm`, `hero.orb`).

### 4.5 Fuori da `theme.ts` (componenti)

- `FadeIn`: nuova prop `drift?: number` (default 12).
- `AureySheetRequest.origin`: `{ x, y, size }`.
- `AureyChatView`: prop `variant`, `entranceKey`, `onComposerFocus`, `onFirstSend`; overlay del blocco vuoto.
- `AureyMessageBubble`: prop `animateIn`.
- `aurey-routing.ts`: `buildOpeningPrompts` per schermata (§2.4).

---

## 5. Verifiche da fare misurando (CLAUDE.md: non a occhio)

1. Centro dell'orb = centro della capsula: `measureInWindow` di orb e capsula, differenza di `y + h/2` = 0 pt su iPhone 14, su un dispositivo senza home indicator (`bottomGap` 12) e su 360 pt di larghezza.
2. Larghezza della capsula = `screenWidth − 108` (24 + 84) e pillola = `slot − 12`.
3. Origine del morph = centro misurato dell'orb (scarto ≤ 1 pt); riaprire dopo aver cambiato tab.
4. Primo frame dell'apertura: nessun elemento visibile oltre all'orb (pannello a `opacity 0`); ultimo frame della chiusura uguale al primo.
5. Contasti §2.7 ricalcolati se si cambia un colore; verificare in scuro il bordo superiore del foglio.
6. Tre apertura/chiusura di fila e una apertura interrotta a metà con tocco sul velo: `openHeight` mai fuori da `[0, piena + 88]`.
7. Haptic: contare le chiamate (`hapticFor`) per azione: tocco orb = 1, tenuta = 1, invio da scheda = 1, cambio altezza = 1 al rilascio.
8. Con "Riduci movimento": nessun `transform` nei punti elencati, nessun anello, nessun alone.
9. `npx tsc --noEmit` 0 errori in `src/`; `npx expo lint` senza nuovi errori `react-hooks` (nessuno shared value impostato nel corpo di un `useEffect`; usare gestori e `useFocusEffect`).

## 6. Cose che non ho fatto o che restano aperte

- **Trascinare la lista per chiudere** (scorrimento all'inizio che diventa gesto del foglio): non incluso, richiede coordinare `ScrollView` e `Pan`. Il foglio si chiude da maniglia, testata, velo, Indietro.
- **Blur** a mascherare il morph (le skill lo suggeriscono): escluso, `expo-blur` è stato tolto dal progetto (design-language §9.1).
- **Skia / shared element reale**: non necessario in Expo Go.
- **`NativeTabs` / `formSheet`** (consigliati dalle skill): non usati perché la barra e l'orb sono custom e il foglio deve morfare dall'orb; è una deviazione voluta.
- **Limite messaggi / prezzi**: decisione di prodotto ancora aperta (CLAUDE.md "In sospeso"); la riga della quota segue.
- **`react-native-keyboard-controller`**: non usato (non so se sia in Expo Go `[Unverified]`); `KeyboardAvoidingView` dentro il `Modal` va provato su Android.
- Tutto il movimento va giudicato su un dispositivo vero, non in Expo Go in sviluppo: velocità del gesto, momento dell'haptic e il morph a 60/120 fps non si leggono dal codice.
