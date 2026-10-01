# Examly — UI v2: densità, menu dinamici, Aurey, personalità

Prompt per Claude Code (Antigravity). **Uno alla volta, in ordine.**
Dopo ogni fase: `npx tsc --noEmit` pulito, poi guarda il risultato in Expo Go prima di proseguire.

Sostituisce le fasi 1-3 e 9-11 di `docs/prompts-redesign-aurey.md`. Le fasi su Aurey backend (4, 5, 8) di quel file restano valide.

Stato di partenza verificato nel progetto:
- Esistono già: `src/components/layout/screen-scaffold.tsx`, `form-sheet-scaffold.tsx`, `src/components/ui/` (`list-section`, `list-row`, `material`, `pressable-scale`, `haptics`, `use-reduced-motion`, `aurey-mark`, `progress-ring`, `bottom-sheet`, `segmented-control`…), token in `src/constants/theme.ts` (`typeScale`, `materials`, `motion`, `grouped`, `separator`).
- Installati: expo-blur, expo-glass-effect, expo-haptics, reanimated 4.5, gesture-handler 2.32, react-native-svg.
- Chat Aurey: `src/app/assistant.tsx`, contesto in `src/features/assistant/use-assistant-context.ts`.

Regole valide per tutte le fasi (ripetute dentro ogni prompt):
- Expo SDK 57, target Expo Go su telefono reale. Niente librerie non compatibili.
- Nessun colore hardcoded: solo token del tema. TypeScript strict, niente `any`.
- Nessuna chiave o segreto nel client. Testi dell'interfaccia in italiano.
- Non cambiare la logica di calcolo (piano, padronanza, priorità restano nei service).

---

## FASE 1 — Fix strutturali (prima di ogni estetica)

```
Progetto Examly (Expo SDK 57, Expo Router, Expo Go). Correggi questi difetti
strutturali. Non aggiungere funzioni nuove in questa fase.

1. Doppia intestazione. Le schermate settings.tsx, profile.tsx e materials.tsx
   usano ScreenScaffold (che disegna già titolo grande e freccia indietro) ma
   in src/app/_layout.tsx hanno anche l'header nativo attivo: si vedono due
   titoli e due frecce. Metti headerShown: false per queste tre Stack.Screen.
   Verifica che lo swipe-back iOS e il tasto indietro Android continuino a
   funzionare; se hai dubbi, prova.

2. Freccia indietro dentro le tab. ScreenScaffold mostra la freccia quando
   router.canGoBack() è vero, e nelle tab (Esami, Progressi) risulta vero.
   Aggiungi una prop esplicita (es. showsBackButton, default false) e passala
   true solo nelle schermate dello stack. Non usare router.canGoBack() durante
   il render: non è reattivo.

3. Barra delle tab troppo trasparente: il contenuto si legge attraverso e
   sembra un difetto. In src/app/(tabs)/_layout.tsx e src/components/ui/
   material.tsx alza l'opacità del materiale sotto la barra finché il testo
   dietro non è più leggibile, mantenendo l'effetto traslucido. Verifica in
   chiaro e in scuro, con una lista lunga che scorre sotto.

4. Contenuto nascosto dalla barra. In Home il pulsante "Inizia sessione"
   finisce sotto la tab bar. Ogni schermata dentro (tabs) deve riservare
   spazio in fondo pari a useBottomTabBarHeight() (Esami e Progressi lo fanno
   già via bottomInset di ScreenScaffold: allinea le altre).

5. Sezione "Altro" della Home rotta: le righe di MORE_LINKS in
   src/app/(tabs)/index.tsx si dispongono su tre righe invece che in riga
   (icona, testo, freccia). Sono le uniche righe dell'app che non usano
   ListRow. Eliminale e basta: la fase 3 riorganizza la Home e quelle voci
   trovano posto altrove. Rimuovi anche il codice morto che resta.

6. "Esci" in Impostazioni promette un logout che non esiste (non c'è ancora
   autenticazione). Rimuovi la riga finché non ci sono account veri.

Verifica: tsc pulito, app avviabile in Expo Go, le sei schermate principali
aperte una per una. Elenca i file modificati.
```

---

## FASE 2 — Identità visiva: dare un'anima

```
Progetto Examly. Leggi src/constants/theme.ts e docs/design-language.md.

Problema da risolvere: l'app è corretta ma piatta. Tutto è una card bianca
con bordo sottile su sfondo quasi bianco, un solo colore d'accento, nessuna
profondità. Sembra vuota quando i dati sono pochi.

Obiettivo: identità visiva più calda e con gerarchia, restando sobria. Niente
gradienti vistosi, niente glassmorphism ovunque, niente emoji.

1. Secondo colore. Aggiungi ai token una famiglia calda (sabbia/terracotta)
   coerente col verde del brand, con varianti chiaro/scuro e un tono "muted".
   Si usa SOLO per: argomento indietro rispetto all'esame, scadenza vicina,
   sessione saltata. Mai per elementi decorativi. Verifica il contrasto del
   testo su questi colori (minimo 4.5:1) in entrambi i temi.

2. Profondità. Sostituisci i bordi sottili come mezzo principale di
   separazione con: sfondo dell'app leggermente sfumato verso il verde (molto
   tenue, non un gradiente evidente), card con ombra morbida a due livelli
   (token shadows già esistenti, da rivedere), e uso dello sfondo "grouped"
   per creare stacchi tra sezioni. Aggiorna Card e Surface, non ogni
   schermata.

3. Numeri come elementi grafici. Aggiungi un componente Stat (numero grande
   con typeScale.largeTitle o display, etichetta piccola sotto, colore
   dipendente dallo stato) da usare per percentuale di preparazione, giorni
   all'esame, minuti del piano. Oggi sono righe di testo qualsiasi.

4. Stati vuoti con carattere. Riscrivi EmptyState: una forma semplice
   disegnata con react-native-svg derivata dal simbolo Examly (riusa la
   geometria di src/components/ui/logo.tsx, non importare immagini), una
   frase che dice cosa succede ora, e un'azione. Applicalo ovunque oggi
   compaia una card vuota.

5. Voce dei testi. Crea src/constants/copy.ts con le frasi ricorrenti e
   riscrivile in modo concreto e rassicurante, dando il contesto invece del
   dato nudo: non "Preparazione 75%" da solo, ma accompagnato da una frase
   che dice come sta andando rispetto ai giorni che mancano. Varia il saluto
   in base all'ora. Mai toni ansiogeni o colpevolizzanti.

Vincoli: solo token, nessun colore hardcoded; non cambiare la struttura delle
schermate (lo fa la fase 3). Verifica tsc + Expo Go in chiaro e scuro.
```

---

## FASE 3 — Home: una domanda per schermata

```
Progetto Examly. Usa i token e i componenti della fase 2.

Problema: la Home mostra tutto insieme (focus, piano, prossimi, progressi,
elenco "Altro") e nessuna cosa risalta.

Obiettivo: la Home risponde a UNA domanda, "cosa faccio oggi", e niente
altro.

1. Contenuto della Home, in quest'ordine e basta:
   - saluto + data;
   - card focus dell'esame corrente, con i numeri grandi della fase 2
     (giorni mancanti, preparazione) e una frase di contesto;
   - "Quanto tempo hai ora?" con le fasce di minuti (già esistente);
   - il piano di oggi: attività con durata, completabili con un tocco;
   - un'unica azione primaria "Inizia sessione", sempre raggiungibile col
     pollice e mai coperta dalla tab bar.
   Tutto il resto esce dalla Home.

2. Dove va ciò che esce:
   - "I tuoi progressi" → resta solo nella tab Progressi (togli il riassunto
     dalla Home o riducilo a una sola riga cliccabile, decidi tu ma non una
     sezione intera);
   - "Prossimi" → una riga sola che rimanda al Calendario;
   - Planner AI e Materiale di studio → raggiungibili dal dettaglio esame,
     dove servono davvero;
   - Aurey → il pallino globale della fase 4, non una voce di elenco.

3. Azioni di creazione. Aggiungi un pulsante "+" nell'intestazione della Home
   che apre un menu (action sheet o bottom sheet corto) con: Aggiungi esame,
   Aggiungi corso, Aggiungi task, Aggiungi evento. Ogni voce apre il form
   sheet già esistente. Sostituisce le vecchie voci dell'elenco "Altro".

4. Densità. Massimo 4 blocchi visibili prima dello scroll. Se un blocco non
   ha dati, non lasciare una card vuota: usa il nuovo EmptyState solo per il
   piano, gli altri spariscono.

Vincoli: non toccare use-home-data.ts né i service. Verifica tsc + Expo Go,
con dati presenti e con dati vuoti (usa "Cancella i dati e ricomincia").
```

---

## FASE 4 — Aurey: il pallino sempre presente

```
Progetto Examly. Esistono già: src/components/ui/aurey-mark.tsx (simbolo
animabile), src/app/assistant.tsx (chat), src/features/assistant/
use-assistant-context.ts (contesto), src/components/ui/bottom-sheet.tsx.
Librerie disponibili: reanimated 4.5, gesture-handler 2.32, expo-haptics.

Obiettivo: Aurey raggiungibile ovunque con un pallino fluttuante, come una
presenza discreta e non come una voce di menu.

1. Componente AureyBubble, montato una sola volta sopra la navigazione
   (layout radice), non dentro le singole schermate:
   - pallino con AureyMark, diametro ~56, in basso a destra, sopra la tab bar;
   - trascinabile con il dito, si aggancia da solo al bordo destro o sinistro
     (gesture-handler + molla di reanimated), memorizza il lato scelto;
   - rispetta le safe area e non copre mai l'azione primaria di una schermata;
   - si nasconde scorrendo verso il basso nella pagina e riappare quando ci
     si ferma o si risale;
   - haptic leggero al tocco.

2. Apertura: toccandolo NON si apre una pagina. Il pallino si espande nel
   pannello di Aurey con un'animazione che parte dalla sua posizione (scala +
   opacità + raggio), e chiudendo torna dentro il pallino. Il pannello ha due
   altezze (metà e piena), si trascina, si chiude con swipe giù e col tasto
   indietro Android.

3. Contenuto del pannello: la chat esistente (riusa la logica di
   assistant.tsx, non duplicarla: estrai il corpo in un componente condiviso)
   più 2-3 suggerimenti che cambiano in base alla schermata da cui è stato
   aperto (esame, argomento, calendario, home), presi dal contesto già
   costruito in use-assistant-context.ts.

4. Stato "ha qualcosa da dire": un puntino sul pallino quando c'è una
   condizione reale e verificabile localmente (sessione saltata ieri, esame
   entro 3 giorni con preparazione bassa). Nessuna notifica push, nessun
   messaggio che si apre da solo. Il puntino sparisce all'apertura.

5. Animazione del simbolo: respiro lento mentre Aurey sta scrivendo, fermo
   altrimenti. Con "Riduci movimento" attivo: niente respiro, niente morph,
   solo dissolvenza (usa use-reduced-motion.ts).

6. Dove NON appare: onboarding, form sheet, e durante la sessione di studio a
   schermo pieno (lì diventa una linguetta in basso, fase 5 del file
   prompts-redesign-aurey.md).

Vincoli: 60fps (animazioni solo su transform/opacity, worklet), niente
dipendenze nuove, testi in italiano. Verifica in Expo Go: trascinamento,
aggancio, apertura/chiusura, tastiera che non copre l'input, tasto indietro
Android.
```

---

## FASE 5 — Menu dinamici: l'app risponde al dito

```
Progetto Examly. gesture-handler e reanimated già presenti. Usa i preset
motion del tema e use-reduced-motion.

Obiettivo: sostituire la navigazione "una pagina sopra l'altra" con gesti e
pannelli, dove ha senso.

1. Bottom sheet al posto delle pagine per i contenuti brevi: dettaglio di un
   evento del calendario, dettaglio di un argomento, anteprima di un esame
   dalla lista. La pagina piena resta solo dove il contenuto è lungo.
   Due altezze, trascinabile. Riusa/estendi bottom-sheet.tsx, non creare un
   secondo sistema.

2. Menu contestuale con pressione prolungata su: card esame (Apri, Costruisci
   piano, Aggiungi argomento, Chiedi ad Aurey), riga argomento (Studia, Quiz,
   Segna come ripassato), task del piano (Completa, Rimanda a domani,
   Modifica). Con haptic all'apertura.

3. Swipe sulle righe: task del piano → Completa (verde) e Rimanda (colore
   caldo della fase 2); sessione in calendario → Sposta a domani. Soglia e
   molla coerenti in tutta l'app, un solo componente riutilizzabile.

4. Transizioni di lista: quando il piano cambia (attività completata, piano
   ricalcolato), le righe si riordinano animate invece di comparire di colpo.

5. Feedback tattile coerente: selezione per i cambi di stato, success al
   completamento, warning quando qualcosa viene rimandato. Un solo posto che
   decide (haptics.ts), mai chiamate sparse.

Vincoli: ogni gesto deve avere anche un'alternativa toccabile (accessibilità);
con "Riduci movimento" restano le dissolvenze. Verifica su iOS e Android in
Expo Go.
```

---

## FASE 6 — Momenti: quando l'app diventa "tua"

```
Progetto Examly. Usa quanto costruito nelle fasi 2-5.

Obiettivo: due o tre momenti memorabili, non effetti ovunque.

1. Fine sessione di studio: schermata di chiusura con il tempo studiato, cosa
   è stato ripassato, e la variazione di padronanza mostrata con il
   componente Stat che si anima dal valore vecchio al nuovo. Un'animazione
   breve (meno di un secondo) e un haptic success. Niente coriandoli.

2. Traguardi silenziosi: quando un esame supera una soglia importante di
   preparazione, o quando tutti gli argomenti deboli sono stati ripassati,
   mostra una riga discreta nella Home per quel giorno. Mai popup.

3. Momento di apertura: alla prima apertura della giornata, la card focus
   entra con un'animazione leggera e il saluto cambia in base all'ora e a
   quanto manca all'esame più vicino.

4. Stati vuoti come parte della personalità: usa l'EmptyState della fase 2 con
   frasi specifiche per ogni contesto (nessun esame, nessun piano oggi,
   nessun materiale, nessuna conversazione con Aurey).

5. Coerenza della voce: passa in rassegna tutti i testi dell'app e allineali a
   src/constants/copy.ts. Stesso registro (tu), stessa terminologia (esame,
   argomento, sessione, padronanza, piano).

Vincoli: ogni animazione sotto il secondo, disattivabile con Riduci
movimento, mai bloccante. Verifica in Expo Go completando una sessione vera.
```

---

## FASE 7 — Allineare le altre schermate

```
Progetto Examly. Applica al resto dell'app quanto deciso nelle fasi 2-6:
Esami, dettaglio esame, dettaglio argomento, Calendario, Progressi, Profilo,
Impostazioni, Materiale di studio, Planner AI.

Per ogni schermata:
1. Stessa struttura di pagina (ScreenScaffold, sezioni raggruppate), stessa
   gerarchia: un solo elemento dominante per schermata.
2. Numeri importanti col componente Stat, stati deboli col colore caldo.
3. Contenuti brevi in bottom sheet invece che in pagine nuove (fase 5).
4. Menu contestuali e swipe dove previsto.
5. Stati vuoti, di caricamento e di errore sempre presenti e coerenti.
6. Icone coerenti: una sola icona per concetto, Aurey usa sempre AureyMark
   (oggi in Home usa l'icona dei cursori e "libro" è usata per due cose
   diverse).

Alla fine elenca schermata per schermata cosa hai cambiato, e segnala dove la
nuova struttura ha richiesto scelte che non erano nei prompt.

Vincoli: nessuna logica di dati modificata. Verifica tsc + Expo Go, chiaro e
scuro, su iOS e Android.
```

---

## FASE 8 — Verifica finale

```
Progetto Examly. Fase di controllo: correggi quello che trovi, non aggiungere
funzioni.

1. Accessibilità: testo dinamico fino a +2 livelli senza layout rotti;
   etichette per VoiceOver/TalkBack su pallino Aurey, gesti e icone; ogni
   gesto ha un'alternativa toccabile; contrasto minimo 4.5:1 con i token reali
   (compreso il nuovo colore caldo); aree di tocco almeno 44x44.
2. Movimento: con "Riduci movimento" attivo nessuna animazione di posizione;
   nessun calo di frame visibile scorrendo le liste lunghe su Android.
3. Coerenza: nessun colore hardcoded fuori da theme.ts; nessun componente
   duplicato che fa la stessa cosa (sheet, righe, card); nessun file morto
   lasciato dalle fasi precedenti.
4. Prova d'uso: completa a mano il percorso onboarding → aggiungi esame →
   piano → sessione → quiz → progressi, e annota ogni punto in cui hai
   dovuto pensare a cosa fare. Quelli sono i veri difetti rimasti.
5. Report finale: cosa è stato verificato, cosa resta aperto.
```

---

## Note d'uso

- Fase 1 va fatta per prima: sono difetti che fanno sembrare l'app non finita, e correggerli dopo il redesign costa di più.
- Se una fase produce qualcosa che non ti piace, fermati lì: le successive si appoggiano a quella.
- Il pallino di Aurey (fase 4) ha senso solo dopo la fase 3: se la Home resta piena, il pallino diventa un elemento in più che copre roba.
- Le fasi 4, 5 e 8 del file `docs/prompts-redesign-aurey.md` (backend Aurey, limiti di uso, guida all'app e azioni) restano valide e non sono sostituite da questo file.
