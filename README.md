# Examly

App di pianificazione dello studio per studenti universitari italiani. Risponde a una domanda
sola, **cosa studio oggi**, tenendo conto degli esami in arrivo, di quanto sei preparato su ogni
argomento, del tempo che hai adesso e delle sessioni che hai saltato. Dentro c'è **Aurey**,
l'assistente AI che aiuta sulle materie e sull'uso dell'app.

Progetto di Claudio Andriani, nato per il corso *Progettazione Interazione con l'Utente*
(team: Andriani Claudio, Andriani Chiara, Azzollini Vito, Campi Mattia).

- [Cosa fa](#cosa-fa)
- [Provare l'app](#provare-lapp)
- [Sviluppare in locale](#sviluppare-in-locale)
- [Il server AI](#il-server-ai)
- [Build automatiche (IPA e APK)](#build-automatiche-ipa-e-apk)
- [Com'è fatto](#come-fatto)
- [Limiti noti](#limiti-noti)

---

## Cosa fa

- **Esami e argomenti**: per ogni esame, il programma del corso e il materiale didattico (PDF, foto,
  Word, PowerPoint, testo, link), convertiti in testo per l'AI.
- **Piano del giorno**: Home con "Cosa devo fare oggi?" e un percorso di argomenti in stile
  Duolingo per ogni esame.
- **Planner con «AI di servizio»**: l'AI sceglie argomenti e minuti, il codice controlla che il piano
  rispetti le regole (argomenti esistenti, minimo 10 minuti, massimo 4 attività, mai oltre il tempo
  disponibile). Se non le rispetta, si usa il piano deterministico calcolato in locale.
- **Sessioni di studio** con timer, quiz per argomento, ripasso programmato, calendario e agenda,
  progressi e profilo.
- **Aurey**: chat con l'assistente, anche durante la sessione di studio.
- **Piani Free e Pro** (i pagamenti non sono ancora attivi): Free con 3 esami e 30 messaggi al
  giorno ad Aurey.

---

## Provare l'app

Ci sono tre modi. Per chi vuole solo usarla, il più semplice è l'APK (Android) o l'IPA (iPhone)
dalla pagina **Releases** della repository.

| Modo | iPhone | Android | Serve un PC? | Note |
| --- | --- | --- | --- | --- |
| **Build pronta** (Releases) | `.ipa` + Sideloadly | `.apk` | iPhone sì, Android no | App vera, gira senza PC acceso |
| **Expo Go** | sì | sì | sì, con il progetto avviato | Per sviluppare: le modifiche si vedono subito |
| **Build in locale** | serve un Mac | sì | sì | Solo per chi sviluppa |

### Android: installare l'APK

1. Apri la pagina **Releases** della repository dal telefono e scarica `Examly.apk` dall'ultima
   «Build N».
2. Apri il file. Android chiede il permesso di **installare app sconosciute** per il browser o per
   l'app File: concedilo.
3. Tocca **Installa**. Le build successive si installano sopra la precedente.

L'APK è firmato con la chiave di prova del template di React Native: va bene per provarlo, non per
il Play Store.

### iPhone: installare l'IPA con Sideloadly

Apple non permette di installare app fuori dall'App Store senza firmarle: Sideloadly le firma con
il tuo Apple ID.

1. Sul PC (Windows o Mac) installa **iTunes** (o i driver Apple) e **Sideloadly** da
   <https://sideloadly.io>.
2. Scarica `Examly-unsigned.ipa` dall'ultima «Build N» nella pagina **Releases**.
3. Collega l'iPhone con il cavo e, se richiesto, tocca **Autorizza** sul telefono.
4. In Sideloadly trascina l'`.ipa`, scrivi il tuo **Apple ID** e premi **Start**.
5. Sull'iPhone: **Impostazioni → Generali → VPN e gestione dispositivi** → autorizza il tuo Apple ID.
6. Dalla prima installazione serve la **Modalità sviluppatore**: Impostazioni → Privacy e sicurezza
   → Modalità sviluppatore → attiva e riavvia.

Con un Apple ID gratuito l'app **dura 7 giorni**: poi va reinstallata con Sideloadly (i dati restano
se reinstalli la stessa build sopra). Le notifiche push potrebbero non funzionare con un account
gratuito.

### Expo Go (iPhone e Android, per sviluppare)

1. Installa **Expo Go** dall'App Store o dal Play Store (deve supportare l'SDK 58).
2. Sul PC, nella cartella del progetto:
   ```bash
   npm install
   npx expo start --go
   ```
3. Inquadra il QR: con la Fotocamera su iPhone, dall'app Expo Go su Android.

Se il telefono non è sulla stessa rete del PC (o la rete blocca le connessioni tra dispositivi),
usa il tunnel:

```bash
npx expo start --go --tunnel
```

Se Expo Go mostra errori strani dopo un aggiornamento, riparti pulendo la cache:
`npx expo start --go -c`.

---

## Sviluppare in locale

### Requisiti

- **Node.js 22.13 o più recente** e npm.
- Un account **Supabase** (database e login) e un account **OpenRouter** (AI gratuita) per le
  funzioni online.
- Per le build native in locale: Android Studio (Android) o un Mac con Xcode 26.4+ (iPhone).

### Configurazione

Crea un file `.env` nella cartella principale (non va mai nel repository):

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<progetto>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<chiave anon pubblica, mai la service role>
# Facoltativo: un server AI diverso da quello in app.json (extra.aiApiBaseUrl)
# EXPO_PUBLIC_AI_API_BASE_URL=http://<ip-del-pc>:3000
```

Senza Supabase l'app funziona lo stesso in locale: piano, esami, calendario e progressi sono sul
telefono.

### Comandi

```bash
npm install          # dipendenze (il file .npmrc imposta legacy-peer-deps)
npx expo start --go  # avvia Metro per Expo Go
npm test             # test di unità (jest-expo)
npx tsc --noEmit     # controllo dei tipi
npm run lint         # eslint
```

La formattazione non ha un `.prettierrc`: usa sempre

```bash
npx prettier --single-quote --print-width 110 --bracket-same-line --trailing-comma all --arrow-parens always --write <file>
```

### Build native in locale

```bash
# Android: APK di release (serve Android Studio / JDK 17)
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk

# iPhone: solo su un Mac con Xcode
npx expo prebuild --platform ios --clean
npx expo run:ios --configuration Release --device
```

Le cartelle `ios/` e `android/` si rigenerano con `prebuild` e non si versionano.

---

## Il server AI

Tutta l'AI passa dal server in `server/` (funzioni serverless su **Vercel**), che chiama
**OpenRouter** usando solo modelli gratuiti.

- Ogni studente collega il **proprio account OpenRouter** in **Impostazioni → AI gratuita**
  (collegamento con codice, PKCE). La chiave resta nel SecureStore del telefono e viaggia con ogni
  richiesta nell'header `X-OpenRouter-Key`: il server non la salva e non la registra.
- Materiali e programma vanno all'AI **solo dopo il consenso** dello studente (interruttore
  «Lascia leggere i materiali all'AI»).
- Limiti di OpenRouter sui modelli gratuiti, per account: 20 richieste al minuto, 50 al giorno.

### Avviarlo in locale

```bash
cd server
npm install
cp .env.example .env.local   # compila Supabase e Upstash (vedi i commenti nel file)
npx vercel dev               # http://localhost:3000
npm test                     # test del server (node:test)
```

### Pubblicarlo

```bash
cd server
npx vercel@latest login
npx vercel@latest --prod
```

L'indirizzo pubblico sta in `app.json` → `expo.extra.aiApiBaseUrl`. Endpoint, limiti e variabili
d'ambiente sono descritti in [`server/README.md`](server/README.md).

---

## Build automatiche (IPA e APK)

Il workflow [`.github/workflows/build.yml`](.github/workflows/build.yml) compila l'app sui server di
GitHub, senza bisogno di un Mac:

- **iPhone**: su un Mac di GitHub (`macos-26`) crea `Examly-unsigned.ipa`, da firmare con Sideloadly.
- **Android**: su Linux crea `Examly.apk`.
- **Release**: a ogni push su `main` pubblica i due file come «Build N» nella pagina Releases.

Si avvia da solo a ogni push su `main`, oppure a mano da **Actions → App builds (IPA + APK) → Run
workflow**. I file restano anche tra gli *Artifacts* di ogni esecuzione per 14 giorni.

Prima della prima esecuzione aggiungi due secrets in **Settings → Secrets and variables → Actions**:

| Secret | Valore |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | lo stesso del tuo `.env` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | la chiave anon pubblica (mai la service role) |

---

## Com'è fatto

| | |
| --- | --- |
| App | Expo SDK 58 · React Native 0.88 · expo-router · Reanimated 4 · TypeScript |
| Dati | Sul telefono (AsyncStorage) e sincronizzati con Supabase dopo il login |
| Login | Supabase Auth (Google, Apple, email) |
| Server | Funzioni serverless su Vercel (`server/`) |
| AI | OpenRouter, solo modelli gratuiti, con l'account dello studente |

```
src/
  app/            schermate (expo-router): (tabs) Home, Esami, Calendario, Progressi;
                  esame, argomento, sessione, quiz, planner, materiali, impostazioni, ai-gratuita…
  components/     layout (scaffold delle pagine) e ui (sistema di design)
  features/       logica per area: aurey, exams, calendar, session, openrouter, profile…
  services/       dati e regole: storage, sync, piano, quiz, client AI
  constants/      theme.ts (token di design) e copy.ts (testi)
server/
  api/            un file per endpoint (ai/*, aurey/chat)
  lib/            OpenRouter, controlli, limiti, autenticazione, conversione materiali
supabase/         migrazioni del database e script
docs/             design, revamp, analisi, contesto del progetto
```

Da leggere prima di toccare il codice:

- [`CLAUDE.md`](CLAUDE.md): regole del progetto e stato del lavoro.
- [`docs/contesto/CONTESTO.md`](docs/contesto/CONTESTO.md): decisioni, architettura AI, attività
  aperte.
- [`docs/design-language.md`](docs/design-language.md): il sistema di design e il perché delle scelte.

---

## Limiti noti

- **Wi-Fi dell'Università di Bari**: il DNS dell'università blocca i domini `*.vercel.app`, quindi
  da lì l'AI non raggiunge il server. Con i dati mobili o un'altra rete funziona.
- I **PDF scansionati** (solo immagini) non vengono letti; le **foto HEIC** dell'iPhone non sono
  ancora convertite.
- Con un Apple ID gratuito l'app installata con Sideloadly scade dopo 7 giorni.
- I pagamenti del piano Pro non sono ancora attivi.

Nessuna licenza: il codice è visibile, ma tutti i diritti restano all'autore.
