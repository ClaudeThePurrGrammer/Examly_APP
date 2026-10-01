# Examly

App di pianificazione dello studio per studenti universitari italiani.
Risponde a una domanda sola — **cosa studio oggi** — e la risposta tiene conto
degli esami in arrivo, di quanto sei preparato su ogni argomento, del tempo che
hai adesso e delle sessioni che hai saltato.

Progetto personale di Claudio Andriani. Repository privata.

---

## Com'è fatto

| | |
|---|---|
| App | React Native 0.86 · Expo SDK 57 · expo-router · Reanimated 4 |
| Stato e dati | Tutto su dispositivo, `@react-native-async-storage/async-storage` |
| Backend | Funzioni serverless su Vercel (`server/`) |
| Modello | Google Gemini, **solo** attraverso il backend |

### La regola che tiene insieme tutto

Il piano di studio è deciso **in locale e in modo deterministico**: quali
argomenti e quanti minuti li sceglie `src/services/deterministic-plan.ts`, con
la stessa matematica ogni volta. Il modello scrive soltanto il testo intorno a
una decisione già presa.

Non è un dettaglio di implementazione, è la ragione per cui il piano è
riproducibile, gratuito da calcolare e verificabile — e il motivo per cui una
sessione senza rete resta utilizzabile. Al modello vanno solo i compiti che
sono davvero linguistici: la chat di Aurey, le domande dei quiz, la lettura del
materiale incollato.

Corollario: `planDurations` (in `src/services/study-plan.service.ts`) è l'unico
posto in cui il tempo viene suddiviso, in tutta l'app. La somma delle durate non
supera mai il tempo dichiarato.

---

## Avviare il progetto

### App

```bash
npm install
npx expo start
```

Poi apri **Expo Go** sul telefono e inquadra il QR. Senza backend configurato
l'app funziona lo stesso: piano, esami, calendario e progressi sono tutti
locali, e Aurey entra in modalità dimostrativa.

### Backend (facoltativo, serve per Aurey e i quiz)

```bash
cd server
npm install
cp .env.example .env     # poi incolla la tua chiave in GEMINI_API_KEY
npx vercel dev
```

La chiave si prende gratis su <https://aistudio.google.com/apikey>.

> **La chiave non entra mai nel repository.** Vive in `server/.env` in locale
> (ignorato da git) e nelle variabili d'ambiente di Vercel in produzione.
> `server/.env.example` è versionato apposta: elenca i *nomi* delle variabili,
> mai i valori. L'app non vede mai la chiave: parla solo con il backend.

Dettagli su endpoint, limiti e quote: [`server/README.md`](server/README.md).

---

## Com'è organizzato

```
src/
  app/              rotte (expo-router) — una cartella per schermata
    (tabs)/         Home, Calendario, Esami, Progressi
  components/
    layout/         gli scheletri di pagina (ScreenScaffold, la barra flottante)
    ui/             il sistema di design: Text, Card, Button, Chip, Icon…
  features/         logica per area: aurey, calendar, exams, home, planner,
                    progress, session
  services/         dati e regole — storage, piano, quiz, sessioni, AI
  constants/        theme.ts (colori, spaziature, raggi, motion) e copy.ts
  utils/            date e testo

server/
  api/              le funzioni serverless (una per endpoint)
  lib/              gemini, persona di Aurey, rate limiting, guardie

docs/
  design-language.md   perché l'interfaccia è così — da leggere prima di
                       cambiarla
```

### Due file da conoscere prima di toccare l'interfaccia

- **`src/constants/theme.ts`** — colori, tipografia, spaziature, raggi, ombre e
  molle di animazione. Niente valori scritti a mano nelle schermate: se un
  valore manca, si aggiunge qui.
- **`docs/design-language.md`** — le decisioni e il perché. Fra le altre: la
  profondità al posto dei bordi, cosa è pillola e cosa è card, come funziona
  la barra flottante, quando si usa il terracotta.

---

## Controlli prima di un commit

```bash
npx tsc --noEmit     # tipi
npm run lint         # eslint
```

Entrambi devono essere puliti.

---

## Stato

Funzionante e usabile ogni giorno: piano quotidiano, esami e argomenti,
calendario, progressi, sessioni col timer, quiz, Aurey.

Da fare: onboarding con lettura del programma del corso, materiale in formati
diversi dal testo incollato (PDF, audio, link), abbonamenti.
