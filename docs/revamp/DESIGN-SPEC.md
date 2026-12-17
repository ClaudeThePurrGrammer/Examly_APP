# Revamp v2 — specifica di design

Unica specifica visiva per il FrontendDev. Fonti: le tavole `*.dc.html` della v2 (Home2, Esami2,
Calendario, Progressi, EsameDettaglio, EsameErrore, EsameNonTrovato, Sessione, AureyPersonalizza),
`docs/design-v2/NOTE.md`, `src/constants/theme.ts`, `docs/design-language.md`. Si allinea a
`docs/revamp/ARCHITETTURA.md` §2 (file e componenti) e lo completa con misure, token e contrasti.

Convenzioni:
- Tutte le misure sono in px della tavola (390×844, iPhone 14) = punti RN.
- `ls` CSS in `em` è convertito in px RN: `letterSpacing = em × fontSize`.
- Dove la tavola non dà `line-height`, vale `normal` di Inter ≈ 1,21 × fontSize, arrotondato. Segnato `[Inference]`.
- **Verificato** = letto nella tavola o calcolato (script WCAG, formula di luminanza relativa). **[Inference]** / **[Unverified]** = dedotto o non provato su dispositivo.

---

## 1. Token

### 1.1 Colori chiari: v2 → `theme.ts`

| Valore v2 | Dove | Token esistente | Azione |
|---|---|---|---|
| `#fbfcfa` | sfondo pagina, fogli di Aurey | `background` | uguale |
| `#10201a` | testo | `text` | uguale |
| `#4e6159` | data sopra il titolo, etichette bento, "tra N gg" | `textMuted` | uguale |
| `#626f69` | CFU, sottotitoli, icone tab spente, etichette di sezione | `textSubtle` | uguale |
| `#1e6f4c` | verde, link, icone | `accent` | uguale |
| `#ffffff` | schede | `card` | uguale |
| `#f1f5f2` | fondo campo di Aurey, pulsante espandi, badge "In corso" | `muted` | uguale |
| `#eef2ef` | barretta dello scheletro | `grouped` (`#eef3ef`) | usa `grouped` (differenza invisibile) |
| `#e3e9e5` | bordo schede, separatori, traccia barre, tacche spente, maniglia, scheletro | `border`/`separator` = `#e0e6e1` | **modifica**: `border` e `separator` → `#e3e9e5` |
| `rgba(30,111,76,0.1)` | avatar, "+", pillola tab, icone tonde | `accentMuted` = `#1e6f4c14` (0,078) | **modifica**: `accentMuted` → `#1e6f4c1a` |
| `rgba(30,111,76,0.12)` | badge "Consolidato", invio di Aurey | — | usa `accentMuted` (scarto 0,02, non si distingue) |
| `#9c4a24` | caldo: in ritardo, punto di Aurey | `warm` | uguale |
| `rgba(156,74,36,0.12)` | riquadro data caldo, badge attenzione | `warmMuted` = `#9c4a2414` | **modifica**: `warmMuted` → `#9c4a241f` |
| `rgba(30,111,76,0.55)` | tacca "In corso" | — | **NUOVO** `accentMid`: chiaro `#1e6f4c8c`, scuro `#5fc7958c` |
| `rgba(16,32,26,0.32)` | velo dietro i fogli dei dettagli | `scrim` = `#10201a40` | **modifica**: `scrim` → `#10201a52` |
| `rgba(7,30,21,0.4)` | velo dietro il foglio di Aurey | — | usa `scrim` (differenza minima, un velo solo) `[Inference]` |
| `rgba(7,30,21,0.18)` | velo leggero dietro il menu dell'orb | — | **NUOVO** `scrimLight`: chiaro `#071e152e`, scuro `#0000004d` |
| `rgba(255,255,255,0.88)` + blur 20 | barra delle tab | `card` × `materials.barOpacity` (0,97) | **usa il token esistente**: dietro la barra la tavola mette una fascia piena `#fbfcfa` alta 96 px, quindi niente scorre sotto e lo 0,88 + blur non si vede. Nessun blur (expo-blur è stato tolto, design-language §9.1) |
| `rgba(255,255,255,0.94)` + blur | menu dell'orb | — | `card` pieno |
| `#a63a54`, `#285f9c` (+ lavaggi 0,12) | riquadri data di Statistica e Fisica in Home | — | **non aggiungere** finché non si decide (vedi §6, decisione C) |

### 1.2 Gruppo nuovo `hero` (uguale in chiaro e scuro)

La NOTE §scuro: "le testate verdi, i pulsanti verdi e le pillole bianche con testo verde restano uguali".

| Token | Valore | Uso |
|---|---|---|
| `hero.card` | lineare **145deg**: `#1e6f4c` 0% → `#14513a` 100% | carta verde di Home, Calendario (rotta), Esami (prossimo esame), Progressi |
| `hero.header` | lineare **150deg**: `#1e6f4c` → `#14513a` | testata di Dettaglio esame/argomento (raggio inferiore 32) |
| `hero.scene` | lineare **160deg**: `#23805a` 0% → `#1e6f4c` 38% → `#14513a` 78% → `#0f3f2d` 100% | schermate a scena: errore, non trovato, Sessione, Personalizza Aurey |
| `hero.orb` | lineare **150deg**: `#34a577` 0% → `#1e6f4c` 55% → `#14513a` 100% | orb di Aurey, riquadro icona del foglio di Aurey |
| `hero.haloLight` | radiale: `rgba(255,255,255,0.16)` al centro → `rgba(255,255,255,0)` al 68% | cerchio 380×380, `top:-120 right:-120` |
| `hero.haloMint` | radiale: `rgba(111,207,151,0.18)` → `rgba(111,207,151,0)` al 68% | cerchio 420×420, `bottom:-160 left:-140` |
| `hero.haloMintSoft` | radiale: `rgba(120,220,170,0.14)` → 0 al 68% | solo Personalizza: 340×340, `bottom:120 left:-140` |
| `hero.glassFill` | `rgba(255,255,255,0.12)` → `#ffffff1f` | bottone vetro, tessere della sessione, icona di stato |
| `hero.glassBorder` | `rgba(255,255,255,0.2)` → `#ffffff33`, 1 px | idem |
| `hero.glassHighlight` | `inset 0 1px 0 rgba(255,255,255,0.18)` | `boxShadow` interno del vetro |
| `hero.on` | `#ffffff` | testo e icone sul verde |
| `hero.onMuted` | tavola: `rgba(255,255,255,0.78 / 0.8 / 0.86)`. **Proposta: `#ffffffdb` (0,86)** | testo secondario sul verde — vedi §1.5, lo 0,78 non passa |
| `hero.track` | `rgba(255,255,255,0.2)` | traccia degli anelli sul verde |
| `hero.divider` | `rgba(255,255,255,0.18)` | linea sopra il riassunto nella carta verde |
| `hero.button` | `#ffffff` | bottone bianco sul verde |
| `hero.onButton` | `#14513a` | testo/icona del bottone bianco |
| `hero.backOnHeader` | `rgba(16,32,26,0.28)` | bottone indietro fisso sopra la testata di Dettaglio esame (con blur 12 nella tavola: in RN senza blur) |

### 1.3 Ombre (RN 0.86: `boxShadow` stringa CSS)

Verificato in `node_modules/react-native/Libraries/StyleSheet/StyleSheetTypes.d.ts`: `boxShadow` accetta
stringa o array con `spreadDistance` e `inset`. Con la New Architecture (obbligatoria in SDK 57) le ombre
v2, spread negativo e ombre interne compresi, si scrivono **identiche** alla tavola. `[Unverified]` resa
su Android vero: da guardare su un dispositivo.

Proposta: nuovo oggetto `elevation` in `theme.ts`, accanto a `shadows` (che resta per il codice esistente).

| Token | Valore `boxShadow` | Uso |
|---|---|---|
| `elevation.card` | `0 4px 14px rgba(16,32,26,0.06)` | ogni scheda bianca (sostituisce `shadows.sm` nelle schermate v2) |
| `elevation.heroCard` | `0 12px 28px -6px rgba(30,111,76,0.32)` | carta verde di Home e Calendario |
| `elevation.hero` | `0 14px 30px -12px rgba(20,81,58,0.55)` | carta verde di Esami/Progressi, testata Dettaglio |
| `elevation.tabBar` | `0 10px 28px -4px rgba(16,32,26,0.12)` | barra delle tab |
| `elevation.orb` | `inset 0 1.5px 0 rgba(255,255,255,0.35), 0 12px 26px -8px rgba(20,81,58,0.6)` | orb 62 px |
| `elevation.primary` | `0 10px 24px -10px rgba(20,81,58,0.6)` | bottone verde 56 |
| `elevation.onHeroButton` | `0 10px 24px -10px rgba(0,0,0,0.35)` | bottone bianco dentro una carta verde |
| `elevation.onSceneButton` | `0 14px 30px -12px rgba(0,0,0,0.45)` | bottone bianco della schermata di stato |
| `elevation.sheet` | `0 -16px 44px rgba(7,30,21,0.3)` | foglio di Aurey e foglio di Personalizza |
| `elevation.sheetSoft` | `0 -12px 40px rgba(16,32,26,0.16)` | fogli dei dettagli (anteprima, azioni) |
| `elevation.menu` | `0 18px 40px -12px rgba(16,32,26,0.35)` | menu dell'orb |

Scuro: la NOTE dice "ombre molto più marcate, da decidere". Proposta: stessi valori; le schede scure
tengono il bordo `#ffffff14` (design-language §9.3). `[Inference]`

### 1.4 Raggi, spaziature, tipografia

**Raggi.** Esistono: `card` 20, `sheet` 28, `pill` 999, `md` 16, `lg` 18. Nuovi:
| Token | Valore | Uso |
|---|---|---|
| `radius.dateBox` | 12 | riquadro data 46×46, riquadro icona del foglio di Aurey |
| `radius.hero` | 32 | angoli inferiori della testata di Dettaglio esame/argomento e di Aurey |
| `radius.heroScene` | 36 | angoli inferiori del riepilogo in Sessione |
| `radius.menu` | 22 | menu dell'orb (voci interne `md` 16) |
| `radius.bar` | 4 | barre della serie (7 per la rotta del Calendario: `width/2`) |

`radius.sm` 8 resta. Le tessere vetro della Sessione usano `lg` 18. Il foglio di Dettaglio esame nella
tavola ha raggio **24**, quello di Aurey **28**: si usa `sheet` 28 ovunque (decisione D).

**Spaziature.** La tavola usa 2, 6, 10, 14, 18, 20, 22 oltre alla scala 4/8/12/16/24/32. Non si
aggiungono token per ogni valore: si scrivono come costanti di layout nel componente che le usa (stesso
schema di `BAR_HEIGHT` in `floating-tab-bar.tsx`). L'unica ricorrente è il **gap 14** tra le sezioni della
Home e di Esami: **NUOVO** `spacing.section = 14`.

**Tipografia v2.** Inter 400/500/600/700, già caricati. `fontVariant: ['tabular-nums']` su ogni numero.
Proposta: gruppo `typeV2` (non toccare `Typography`, che tutte le schermate leggono).

| Token | Peso | Size/line | letterSpacing px | Uso |
|---|---|---|---|---|
| `countdown` | 700 | 76/80 | −4,94 | giorni nella carta della Home |
| `bigStat` | 700 | 44/48 | −3,08 | numero della serie |
| `heroDays` | 600 | 34/38 | −1,02 | giorni nella testata Dettaglio |
| `pageTitle` | 600 | 28/34 | −0,7 | "Ciao Claudio", "Esami", "Calendario", "Progressi", nome esame |
| `sceneTitle` | 600 | 26/32 | −0,65 | titolo della schermata di stato, Personalizza |
| `cardTitle` | 600 | 22/27 | −0,44 | nome del prossimo esame; 22/28 per "Cosa ti serve adesso?" |
| `metric` | 600 | 20/24 | −0,4 | "3 h 10 min", "4 nuovi", "64%" nell'anello |
| `sheetTitle` | 600 | 18/22 `[Inference]` | −0,27 | "Aurey" nel foglio |
| `rowTitle` | 600 | 15/18 `[Inference]` | −0,15 | nome esame nelle righe, "Prossimi esami" |
| `button` | 600 | 16/20 `[Inference]` | 0 | testo dei bottoni |
| `body` | 400 | 15/22 | 0 | testo della schermata di stato |
| `eyebrow` | 500 | 13/16 `[Inference]` | 0 | data sopra il titolo, "Prossimo esame", "Vedi tutti", "tra 12 gg" |
| `meta` | 400 | 12/15 `[Inference]` | 0 | CFU, "2 sessioni pianificate" |
| `metaLabel` | 500 | 12/15 | 0 | "Oggi", "Materiali" nel bento |
| `sectionLabel` | 500 | 11/14 `[Inference]` | +0,66, MAIUSCOLO | "DOPO", "PASSATI", "DA RIPRENDERE" |
| `dateDay` | 700 | 17/19 | 0 | giorno nel riquadro data |
| `dateMonth` | 600 | 10/11 | +0,4, MAIUSCOLO | mese nel riquadro data |

### 1.5 Contrasto (calcolato, WCAG 2.x)

**Chiaro, testi sulle superfici** — tutti ≥ 4,5:
| Testo | background `#fbfcfa` | card `#ffffff` | muted `#f1f5f2` | grouped `#eef3ef` |
|---|---|---|---|---|
| text `#10201a` | 16,41 | 16,89 | 15,35 | 15,04 |
| textMuted `#4e6159` | 6,42 | 6,61 | 6,00 | 5,88 |
| textSubtle `#626f69` | 5,11 | 5,25 | 4,77 | 4,68 |
| accent `#1e6f4c` | 5,94 | 6,12 | 5,56 | 5,45 |
| warm `#9c4a24` | 5,97 | 6,14 | 5,58 | 5,47 |

Altri: accent su `accentMuted` 0,1 (su bianco) **5,31**; warm su `warmMuted` 0,12 **5,15**; icona tab
spenta `#626f69` sulla barra **5,25**; `#14513a` sul bottone bianco **9,26**; bianco sul bottone verde
`#1e6f4c` **6,12**; warm sulla pillola bianca "In ritardo" **6,14**; colori corso della Home: `#a63a54`
5,21, `#285f9c` 5,50.

**Sul verde — qui la tavola NON passa ovunque:**
| Testo | su `#23805a` (inizio scena) | su `#1e6f4c` | su `#14513a` |
|---|---|---|---|
| bianco pieno | 4,88 | 6,12 | 9,26 |
| bianco 0,86 | 4,05 ✗ | 5,00 | — |
| bianco 0,80 | 3,75 ✗ | 4,56 | — |
| bianco 0,78 | 3,64 ✗ | **4,42 ✗** | — |
| bianco 0,72 | 3,33 ✗ | **4,03 ✗** | — |
| bianco sotto l'alone chiaro (zona in alto a destra della scena) | 3,92 ✗ | | |

Conseguenze:
1. **Carta verde (145deg, parte da `#1e6f4c`)**: "Prossimo esame" (0,78 nella tavola), "all'esame · …" (0,8),
   "pronto" (0,72, 10 px) sono sotto 4,5 sull'angolo più chiaro. Proposta: un solo `hero.onMuted` = **0,86**
   (5,00 su `#1e6f4c`). Differenza visiva minima.
2. **Scena (160deg, parte da `#23805a`) e alone in alto a destra**: lì nemmeno il bianco pieno arriva a 4,5.
   Regola: nella fascia alta della scena solo testo **grande** (≥ 24 px regular o ≥ 18,66 px bold, soglia 3:1:
   titolo 26 passa) o bianco pieno; il testo secondario va dal centro in giù (≈ `#1c6a49`, dove 0,8 dà ≥ 4,5).
   La schermata di stato rispetta già la regola (testo centrato a metà altezza). **Personalizza Aurey no**:
   "Scegli come ti appare" (14 px, 0,78, in alto a sinistra) → usare bianco pieno.
3. Bianco su vetro sopra l'alone: 3,05 — sono icone (soglia 3:1 per elementi grafici), passa al limite.

**Scuro — proposta** (palette della NOTE, `muted` e `textSubtle` ritoccati perché passino ovunque):

| Token | `theme.ts` oggi | **Proposta v2** | Peggior caso calcolato |
|---|---|---|---|
| `background` | `#0b1512` | **`#0c1310`** | — |
| `card` | `#101c17` | **`#17211c`** | — |
| `muted` / `grouped` | `#182420` | **`#1d2924`** (con card a `#17211c`, `#182420` non si distinguerebbe più) | — |
| `text` | `#f1f5f2` | **`#e9f1ec`** | 13,09 su muted |
| `textMuted` | `#a3b3ab` | invariato | 6,88 su muted |
| `textSubtle` | `#7d8e86` | **`#8a9a92`** (`#7d8e86` darebbe 4,36 ✗ su `#1d2924`) | 5,10 su muted |
| `accent` (testo, icone, anelli) | `#2fa876` | **`#5fc795`** | 7,23 su muted |
| `accentMuted` | `#2fa8761f` | **`#5fc79524`** | accent sopra: 6,05 |
| `warm` | `#e09468` | invariato | 6,17 su muted |
| `warmMuted` | `#e094681f` | **`#e0946824`** | warm sopra: 5,35 |
| `onAccent` | `#0b1512` | **`#0c1310`** | 9,04 su `#5fc795` |
| `border`/`separator` | `#ffffff14` | invariato | — |

Pulsanti verdi pieni: in scuro restano `#1e6f4c` con testo bianco (NOTE). Serve quindi **NUOVO
`accentFill`** (chiaro e scuro `#1e6f4c`) + `onAccentFill` `#ffffff` (6,12): `accent` scuro (`#5fc795`)
resta per testi e icone. Nel chiaro `accentFill === accent`.

### 1.6 Gradienti in RN: come

- `expo-linear-gradient`: **non installato** (verificato in `node_modules`). [Unverified] se sia nel binario di Expo Go SDK 57 — storicamente sì, ma non serve.
- **Scelta: `react-native-svg` 15.15.4, già installato** (`LinearGradient`, `RadialGradient` presenti in `src/elements`). Lo stesso `Svg` disegna i due aloni radiali, che nessuna libreria lineare farebbe.
- Alternativa da non usare ora: `experimental_backgroundImage` di RN 0.86 accetta `linear-gradient`/`radial-gradient` (tipi verificati), ma è sperimentale. `[Unverified]` su dispositivo.

Angolo CSS → coordinate SVG (in `gradientUnits="userSpaceOnUse"`, con larghezza `w` e altezza `h` misurate
in `onLayout`; in `objectBoundingBox` l'angolo si deforma su un rettangolo):
```
θ = angolo in radianti; L = |w·sin θ| + |h·cos θ|; cx = w/2; cy = h/2
x1 = cx − sin θ · L/2   y1 = cy + cos θ · L/2
x2 = cx + sin θ · L/2   y2 = cy − cos θ · L/2
```
Le stop si scrivono come `<Stop offset="0.38" stopColor="#1e6f4c" />`. Gli aloni: `Svg` 380×380 assoluto,
`<RadialGradient cx="50%" cy="50%" r="50%">` con stop a 0 (colore, opacità 0,16) e 0,68 (opacità 0).

Raggio + ombra: la vista esterna porta `borderRadius` + `boxShadow`; quella interna `borderRadius` +
`overflow: 'hidden'` e contiene l'`Svg` assoluto (`StyleSheet.absoluteFill`) e il contenuto. Con un solo
livello l'ombra su iOS viene tagliata da `overflow: hidden`. `[Inference]` da misurare.

---

## 2. Componenti condivisi v2

I file sono quelli di ARCHITETTURA §2. Qui le misure.

### 2.1 Carta verde (`HeroCard`)
- Fondo `hero.card` (145deg), raggio 20, `elevation.heroCard` (Home, Calendario) oppure `elevation.hero` (Esami, Progressi).
- Padding: Home `20 20 20 22`; Calendario `16 16 14`; Esami/Progressi `18`. Testo `hero.on`.
- Si preme: scala 0.97 (§3).

### 2.2 Testata verde (`HeroHeader`, Dettaglio esame/argomento)
- Fondo `hero.header` (150deg), angoli inferiori 32 (`radius.hero`), superiori 0, `elevation.hero`.
- Padding `116 24 26` (116 = spazio per il bottone indietro fisso a `top 56`; in RN: `insets.top + 69` `[Inference]`).
- Contenuto: titolo `pageTitle`; riga a 22 px con anello 96 (r 32,5 su viewBox 72, tratto 7) + colonna giorni `heroDays`, pillola "In ritardo" (alta 24, padding 0 10, fondo bianco, testo `warm` 12/600, punto 6 px che respira), "all'esame · {data}" 13/18 `hero.onMuted`; linea `hero.divider` a 20 px, padding-top 14, testo 14/20 500; sintesi 14/20 `hero.onMuted`; bottone bianco 52 a 20 px.
- Scheletro: blocco 372 alto, raggio inferiore 32, fondo `border`, opacità 1↔0,5 in 1400 ms.

### 2.3 Scena verde (`HeroScene`)
- Tutto lo schermo: `hero.scene` + `hero.haloLight` + `hero.haloMint`. Nessun bordo.

### 2.4 Bottone vetro (44)
- 44×44, raggio pill, fondo `hero.glassFill`, bordo 1 `hero.glassBorder`, `boxShadow: hero.glassHighlight`, icona bianca 20 (tratto 1,9; chevron `polyline 15 5 8 12 15 19`).
- Posizione: `top 56` (= `insets.top + 9` `[Inference]`), `left 20`.
- Variante sulla testata di Dettaglio: fondo `hero.backOnHeader`, bordo trasparente; durante lo scheletro fondo `card`, bordo `border`, icona `text`; cambio colore 260 ms curva `press`.
- Tessere vetro (Sessione): stessi tre token, raggio 18, padding `12 14`.

### 2.5 Bottoni a pillola
| Variante | Altezza | Fondo | Testo | Ombra | Note |
|---|---|---|---|---|---|
| Primario | **56** (min) | `accentFill` | `onAccentFill` 16/600 | `elevation.primary` | icona 18 a sinistra, gap 8, larghezza piena |
| Secondario | 56 | `card` | `text` 16/600 | — | bordo 1 `border` |
| Bianco su verde | **52** | `hero.button` | `hero.onButton` 16/600 | `elevation.onHeroButton` (in carta) / `elevation.onSceneButton` (in scena) | in carta: larghezza piena; in scena: padding 0 28, larghezza al contenuto |
| Primario nel foglio | 52 | `accentFill` | bianco 16/600 | — | "Studia ora" |
| Compatto | 44 | `accentFill` | bianco 15/600 | — | padding 0 22, negli stati vuoti dentro una scheda |
| Tono | — | `accentMuted` | `accent` 14/600 | — | padding `10 18` ("Aggiungi evento") |
Tutti raggio pill, si premono a 0.97.

### 2.6 Schermata di stato (errore / non trovato / vuoto)
Tavole `EsameErrore`, `EsameNonTrovato` (identiche salvo icona e testi).
- `HeroScene` a schermo intero, padding top 56.
- Riga in alto: padding `0 20 12`, bottone vetro 44 "Indietro".
- Blocco centrale: `flex: 1`, centrato, padding `0 40 120`, gap 10, `role="alert"` → `accessibilityRole="alert"`.
  - Icona: cerchio vetro **76** (§2.4), icona 34 bianca tratto 1,9, `marginBottom 10`. Errore: X (`M6 6l12 12M18 6L6 18`). Non trovato: lente (`circle 11,11 r 6.5` + `M16 16l4.5 4.5`).
  - Titolo: `sceneTitle` **26/32** 600 −0,65, bianco.
  - Testo: 15/22, `hero.onMuted`, larghezza max 290.
  - Bottone bianco 52, `marginTop 18`.
- Testi esatti:
  - Errore: "Qualcosa non ha funzionato" / "Riprova: i tuoi dati restano al sicuro su questo dispositivo." / "Riprova".
  - Non trovato: "Esame non trovato" / "Potrebbe essere stato rimosso." / "Torna indietro".

### 2.7 Card / bento
- Scheda bianca: `card`, bordo 1 `border`, raggio 20, `elevation.card`.
- Bento Home: §4.

### 2.8 Riga esame con riquadro data (`ExamDateRow`)
- Riga: padding verticale 10 (Home) / `14 16` (Esami), gap 12, si preme.
- Riquadro data 46×46, raggio 12, fondo lavaggio (`accentMuted` o `warmMuted`), colore pieno corrispondente; giorno `dateDay` 17/19 700; mese `dateMonth` 10/11 600 +0,4 maiuscolo ("OTT", "NOV").
- Colonna: nome `rowTitle` 15/600 −0,15 (una riga, ellissi); sotto 12 `textSubtle` ("6 CFU").
- Destra: "tra N gg" 13/500 `textMuted`.
- Separatore: 1 px `separator`, a tutta larghezza (senza rientro) in Home.
- Esami aggiunge: riga ritmo 12/17 (`warm` 500 se in ritardo, altrimenti `textSubtle`), colonna 56 con % 15/600 e barra 56×5 raggio 3 (traccia `border`, riempimento `accent`), bottone tre puntini 36 (`margin-right −8`, icona 20 `textSubtle`).

### 2.9 Barra delle tab + orb
- Fascia piena `background` alta 96 sul fondo dello schermo, sotto la barra (niente scorre dietro).
- Barra: `left 24`, `bottom 22`, **larghezza 266**, altezza 62, raggio pill, fondo `card` × `barOpacity`, bordo 1 `border`, `elevation.tabBar`. 4 posti uguali: (266 − 2) / 4 = **66**.
  Su schermi diversi: larghezza = schermo − 24 − 14 − 62 − 24 (su 390 = 266). `[Inference]`
- `bottom 22` = `max(insets.bottom − 12, 12)` (su iPhone 14, 34 − 12 = 22). `[Inference]`
- Pillola: `top 6 left 6`, 48 alta, larghezza posto − 12 = **54** (la tavola scrive 54,5), raggio pill, fondo `accentMuted`.
- Icone: 24×24, tratto 1,9, `round`; accesa `accent`, spenta `textSubtle`. Solo icone, nessuna etichetta (decisione di ARCHITETTURA §5.7). Path (viewBox 24):
  - Home: `M4 13.5V3.5H20V13.5` (miter, square) · `M12 3.5V18.5` · `M4 13.5A8 10 0 0 1 12 3.5` · `M12 9.5H20` · `M4 13.5C7.5 14.2 10.6 15.8 12 18.5C13.4 15.8 16.5 14.2 20 13.5` · `M3.5 17.2C7 17.8 10.4 19 12 21C13.6 19 17 17.8 20.5 17.2`
  - Calendario: `rect 3.5,5 17×15.5 rx 1.2` · `M3.5 9.5H20.5` · `M8 3V6.5M16 3V6.5` · `M12 9.5V20.5` · `M12 15H20.5` · `M12 20.5A5 5.5 0 0 1 16.7 15`
  - Esami: `M6 3H14.5L18.5 7V21H6Z` · `M14.5 3V7H18.5` · `M9 10.5H15.5M9 13.5H13` · `M9 17.2L10.9 18.8L14.8 15.4`
  - Progressi: `M3.5 20.5H20.5` · `M6.5 20.5V15.5M12 20.5V11.5M17.5 20.5V7` · `M4 12.5A13 9.5 0 0 1 16.5 3.5` · cerchio pieno `19.2,3.6 r 1.1`
- **Orb di Aurey**: `right 24`, `bottom 22`, 62×62, raggio pill, `hero.orb`, `elevation.orb`, `AureyMark` 34 bianco. Puntino caldo 12×12 a `top 3 right 3`, fondo `warm`, bordo 2 `background`, respira. Distanza barra–orb: 14.
  - Pressione: scala 0.92. Tenuto 450 ms: anello Svg 72×72 a `−5,−5`, r 33,5, tratto 3 `accent`, `round`, si riempie (circonferenza 211).
  - Menu: `right 24`, `bottom 96`, largo 236, padding 6, raggio 22, fondo `card`, bordo `border`, `elevation.menu`. Voci: min 52, padding 0 12, raggio 16, gap 12, testo 15/500; icona in cerchio 32 `accentMuted` (icona 16, tratto 2). Divisore 1 px `border`, margini `2 12`. Velo `scrimLight`.
  - Testi: "Apri a schermo intero", "Personalizza Aurey". Etichetta accessibile dell'orb: "Aurey. Tieni premuto per le opzioni".

### 2.10 Foglio dal basso
- Raggio superiore **28** (`radius.sheet`), padding `10 20 34` (Aurey) / `10 24 30` (dettagli), fondo `background` (Aurey) o `card` (dettagli), `elevation.sheet` / `elevation.sheetSoft`.
- Maniglia **36×4**, raggio 2, `border`, centrata, `marginBottom 4` (Aurey) / 10 (dettagli).
- Velo: `scrim`.
- Righe di menu nel foglio: padding verticale 12, gap 14, icona in cerchio 36 `accentMuted` (icona 18), testo 16/500, sottotesto 13/18 `textSubtle`; divisore 1 px con `marginLeft 50`.

---

## 3. Motion

Curve (tutte `Easing.bezier`, nuovo gruppo `motion.easing`):
- `out` = `Easing.bezier(0.22, 1, 0.36, 1)` — entrate, anelli, barre.
- `press` = `Easing.bezier(0.23, 1, 0.32, 1)` — pressione, pillola, menu, cambi colore.
- `drawer` = `Easing.bezier(0.32, 0.72, 0, 1)` — fogli.
- `breath` = `Easing.inOut(Easing.ease)` — respiri.

| Elemento | Valore tavola | Reanimated | Riduci movimento |
|---|---|---|---|
| Pressione (card, bottoni, righe) | scala 0.97: giù 100 ms, su 160 ms, `press`, senza rimbalzo | `withTiming(0.97,{duration:100,easing:press})` su `onPressIn`; `withTiming(1,{duration:160,easing:press})` su `onPressOut` (in `PressableScale`, da gestore di eventi) | nessuna scala |
| Entrata delle sezioni (`rise`) | opacità 0→1 + `translateY` 12→0, **560 ms** `out`; ritardi 0/60/120/160/200/240 | `FadeIn` con `delay`; dentro: `withDelay(delay, withTiming(1,{duration:560,easing:out}))`, drift 12 (oggi molla `smooth` e drift 10) | dissolvenza 150 ms lineare |
| Testata del Dettaglio (`hrise`) | 640 ms `out`, 12 px | `FadeIn` con prop `duration` 640 | 150 ms lineare |
| Numero che sale (Home) | 0→N, **900 ms**, ritardo 250, `1−(1−p)³`, una volta sola | `useCountUp` (già esiste) con 900 e ritardo 250; curva = `Easing.out(Easing.cubic)` | valore finale subito |
| Numero che sale (Dettaglio, Progressi, Sessione) | 800 ms, stessa curva, una volta | idem, 800 | valore finale |
| Anello Home | **1100 ms**, ritardo 300, `out`, `strokeDashoffset` da pieno a valore | `ProgressRing` `useAnimatedProps` + `withDelay(300, withTiming(v,{duration:1100,easing:out}))` | `duration: 0` |
| Anello Esami/Dettaglio | **800 ms**, ritardo 260, `out` | idem 800/260 | `duration: 0` |
| Anello anteprima nel foglio | 600 ms, ritardo 120, `out` | idem | `duration: 0` |
| Barre della serie | `scaleY` 0,15→1 + opacità 0→1, **520 ms** `out`, origine in basso, ritardi 300 + 40·i | `transform:[{translateY},{scaleY}]` (RN non ha `transformOrigin` affidabile su tutte le versioni: compensare con `translateY = h·(1−s)/2`) `[Inference]`; oppure `transformOrigin: 'bottom'` (RN ≥ 0.74) | ferme al valore |
| Barra di oggi che respira | opacità 1→0,4→1, **2400 ms** `ease-in-out`, infinito, parte a 1000 ms | `withDelay(1000, withRepeat(withTiming(0.4,{duration:1200,easing:breath}),-1,true))` | ferma a 1 |
| Puntino dell'orb / "In ritardo" / prossimo esame | opacità 1→0,35→1, 2400 ms | idem con 0,35 | fermo |
| Barre orizzontali (Esami, Progressi) | `scaleX` 0→1, 520 ms `out` | idem su X | ferme |
| Pillola della tab | parte dal posto della tab precedente, scorre **300 ms** `press` | `translateX` da `(prev − cur)·66` a 0, `withTiming(0,{duration:300,easing:press})`, avviata al mount del componente pillola (regola del Compiler) | dissolvenza 150 ms |
| Icona della tab | colore spenta→accesa **260 ms** `press` | `interpolateColor` su un valore 0→1 | immediato |
| Orb: tieni premuto | scala 0,92 (160 ms `press`); anello **450 ms lineare** | `Gesture.LongPress().minDuration(450)` + `Tap`; anello `withTiming(0,{duration:450,easing:Easing.linear})` su `strokeDashoffset` da 211 | niente anello, menu dopo 450 ms |
| Menu dell'orb | da scala 0,92 + `translateY` 6 + opacità 0, **240 ms** `press`, origine in basso a destra | `transformOrigin: 'bottom right'` + `withTiming` 240 | dissolvenza 150 ms |
| Fogli | `translateY` 110% → 0, **420 ms** `drawer`; velo opacità 320 ms (Aurey) / 260 ms (dettagli) | `withTiming(0,{duration:420,easing:drawer})` | nessuna transizione (apri/chiudi secco) |
| Icona della schermata di stato (`pop`) | scala 0,9→1 + opacità, **420 ms** `press`, ritardo 120 | componente dedicato, animazione al mount | dissolvenza 150 ms |
| "Mostra tutti" (righe extra) | `translateY` −6→0 + opacità, 260 ms `press`, sfasate 40 ms; freccia ruota 220 ms | `withDelay(40·i, withTiming…)` | immediato |
| Calendario: marcatore | `translateX` 280 ms `out` | `withTiming` | immediato |
| Calendario: pannello del giorno | `translateY` 6→0 + opacità 240 ms `press`, righe sfasate 40 ms | `<FadeIn key={selectedDate}>` con `duration` 240, drift 6 | 150 ms |
| Calendario: barre della rotta | 480 ms `out` | come serie | ferme |
| Sessione: alone | scala 0,97↔1,04, opacità 0,55↔1, 4200 ms `bezier(0.45,0,0.55,1)` | `withRepeat` | fermo |
| Personalizza: spirale / archi Alba | rotazione 6 s; archi 6 s e 4,5 s in versi opposti, lineare | `withRepeat(withTiming(360,{duration:6000,easing:linear}),-1)` | fermi |

Regole: mai `entering`/`exiting`; mai due `FadeIn` annidati; nessuno shared value impostato nel corpo di un
`useEffect` (avviare al mount di un componente dedicato o da un gestore). Nessuna animazione infinita
(respiri) quando la schermata non è a fuoco: fermarle in `useFocusEffect`. `[Inference]`

---

## 4. Home v2

Tavola `Home2.dc.html`. Contenitore: fondo `background`, padding `56 24 0` (top = `insets.top + 9` su iPhone
14 `[Inference]`), colonna, **gap 14** (`spacing.section`). Si usa `ScreenScaffold` (regola di CLAUDE.md),
con il padding superiore adattato. Fondo: fascia 96 + barra + orb (§2.9).

### 4.1 Intestazione — `FadeIn delay 0`
- Riga, `space-between`, centrata.
- Sinistra (colonna, gap 2):
  - data: `eyebrow` 13/500 `textMuted`, es. "Sabato 3 ottobre" (giorno della settimana con iniziale maiuscola + giorno + mese, in italiano).
  - titolo: `pageTitle` 28/34 600 −0,7 `text`: "Ciao {nome}".
- Destra: avatar 44×44, raggio pill, fondo `accentMuted`, iniziale 18/600 `accent`. Tocco → `/profile`. Etichetta "Profilo".

### 4.2 Carta del prossimo esame — `FadeIn delay 60`, si preme
- `HeroCard`: raggio 20, padding `20 20 20 22`, riga centrata, gap 12, `elevation.heroCard`.
- Colonna sinistra (`flex 1`, gap 2):
  - "Prossimo esame" — 13/500, `hero.onMuted`.
  - riga allineata in basso, gap 8: numero `countdown` 76/80 700 −4,94 bianco, tabular, count-up (§3); "giorni" 20/500, bianco 0,9, `paddingBottom 6`. Singolare "giorno" per 1 `[Inference]`.
  - "{Esame} · {giorno mese}" — 15/500 bianco, es. "Statistica · 15 ottobre".
- Anello 84×84 (`flex: none`): r 38, tratto 6, traccia `hero.track`, avanzamento bianco `round`, ruotato −90°, circonferenza 238,76; al centro "64%" 20/600 bianco.
- Tocco → scheda dell'esame. `[Inference]`: la tavola non lo dice.

### 4.3 Bento — griglia 2 colonne, righe 82 + 82, gap 12
Larghezza colonna su 390: (390 − 48 − 12) / 2 = **165**. In RN: due colonne `flex: 1` con gap 12; la
colonna destra ha due schede alte 82 con gap 12; la sinistra è alta 176.

**Serie di studio** (sinistra, alta 176) — `FadeIn delay 120`, si preme
- Scheda bianca (§2.7), padding 16, colonna `space-between`.
- In alto: "Serie di studio" 13/500 `textMuted`; riga allineata in basso, gap 6: "12" `bigStat` 44/48 700 −3,08 `accent`; "giorni" 14/500 `textSubtle`, `paddingBottom 4`.
- In basso: 7 barre, riga allineata in basso, gap 6, contenitore alto 34. Ogni barra 12 larga, raggio 4, fondo `accent`:
  altezze `20, 30, 16, 34, 24, 30, 6`; opacità `0.35 ×5`, la sesta (oggi) `1` e respira, la settima `0.15`. Altezza = minuti del giorno scalati su 34 `[Inference]`.

**Oggi** (destra, alta 82) — `FadeIn delay 160`, si preme
- Scheda bianca, padding `12 16`, colonna centrata.
- "Oggi" `metaLabel` 12/500 `textMuted` · "3 h 10 min" `metric` 20/24 600 −0,4 `text` · "2 sessioni pianificate" `meta` 12 `textSubtle`.

**Materiali** (destra, alta 82) — `FadeIn delay 200`, si preme
- Uguale: "Materiali" · "4 nuovi" · "da riordinare".

### 4.4 Prossimi esami — `FadeIn delay 240`
- Scheda bianca, padding `16 16 8`.
- Riga titolo (`space-between`): "Prossimi esami" `rowTitle` 15/600 −0,15 `text`; "Vedi tutti" 13/500 `accent` → tab Esami.
- Spazio 8.
- 3 righe `ExamDateRow` (§2.8), separate da 1 px `separator`. Esempio: "15 OTT · Statistica · 6 CFU · tra 12 gg"; "29 OTT · Calcolo Numerico · 9 CFU · tra 26 gg"; "12 NOV · Fisica Applicata · 6 CFU · tra 40 gg".
- Colore del riquadro: decisione C. Proposta: `accentMuted`/`accent`; `warmMuted`/`warm` solo se in ritardo (`exam-pace.ts`), come in Esami.
- CFU mancanti: nascondere la riga secondaria `[Inference]` (decisione di ARCHITETTURA §5.5).

### 4.5 Barra, orb e foglio di Aurey
Barra e orb: §2.9. Tocco sull'orb → foglio di Aurey alto **520**:
- Fondo `background`, raggio 28, `elevation.sheet`, padding `10 20 34`, colonna gap 14. Velo `scrim`.
- Maniglia 36×4.
- Testata (riga, gap 10): riquadro 36×36 raggio 12 `hero.orb` con `AureyMark` 24 bianco; "Aurey" 18/600 −0,27 (`flex 1`); bottone 40 tondo `muted` con icona espandi 18 `textMuted` (path `M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7`), etichetta "Apri a schermo intero".
- Chip contesto: alto 32, padding 0 14, pill, `accentMuted`, testo 13/500 `accent`, punto 7 `accent`, gap 8: "Sta guardando {Esame} · {N} giorni".
- "Cosa ti serve adesso?" 22/28 600 −0,44.
- 2 schede suggerimento (scheda bianca, padding `12 16`, gap 14): icona in cerchio 40 `accentMuted` (icona 18, tratto 1,9); titolo 16/600 −0,16; sotto 13 `textSubtle`.
  - "Cosa studio adesso?" / "2 attività nel piano di oggi"
  - "Spiegami {argomento più debole}" / "Sei al {N}% — fra i più indietro"
- Spazio flessibile.
- Campo: min 54, padding `6 6 6 18`, pill, `muted`; "Scrivi ad Aurey…" 16 `textSubtle`; invio 42 tondo `accentMuted`, freccia 18 `accent` tratto 2,2.

### 4.6 Ordine e ritardi
| # | Blocco | Ritardo `FadeIn` |
|---|---|---|
| 1 | Intestazione | 0 |
| 2 | Carta del prossimo esame | 60 (anello +300, numero +250) |
| 3 | Serie di studio | 120 (barre 300 + 40·i) |
| 4 | Oggi | 160 |
| 5 | Materiali | 200 |
| 6 | Prossimi esami | 240 |
Le tre schede del bento sono `FadeIn` affiancati (mai annidati nella griglia).

---

## 5. Note per il FrontendDev

- Nessun colore scritto a mano: tutti i valori sopra diventano token in `theme.ts` prima dei componenti.
- `FadeIn`: se si passa da molla a `withTiming` 560/12 px, cambiano tutte le schermate (anche quelle non ancora v2). Accettabile, ma va guardato su dispositivo.
- La bolla di Aurey resta governata da `aurey-routing.ts`; sulle tab la sostituisce l'orb.

## 6. Decisioni aperte (oltre ad ARCHITETTURA §5)

- **A. Testo secondario sul verde**: la tavola usa bianco 0,78/0,8/0,72, che sul verde più chiaro fa 3,3–4,4:1. Proposta: `hero.onMuted` = 0,86 (5,00:1 su `#1e6f4c`), bianco pieno nella fascia alta delle scene.
- **B. Palette scura**: adottare quella della NOTE con `muted #1d2924` e `textSubtle #8a9a92` (peggior caso 5,10:1), più `accentFill` per i bottoni verdi che restano `#1e6f4c`.
- **C. Riquadri data in Home**: colori per corso (`#a63a54`, `#285f9c`, terracotta) o regola di Esami (verde, caldo solo se in ritardo). Proposta: regola di Esami, perché la terracotta per corso viola la regola "warm = solo tre significati".
- **D. Raggio dei fogli**: 24 nella tavola del Dettaglio, 28 in quella della Home. Proposta: 28 ovunque.
- **E. Entrata**: `FadeIn` da molla a timing 560 ms (identico alla tavola) o tenere la molla (simile, interrompibile).
