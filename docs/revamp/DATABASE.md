# Examly — database (Postgres su Supabase)

Schema: `supabase/migrations/0001_init.sql`. Solo definizione: nessuna dipendenza installata,
l'app non è collegata, nessun progetto Supabase creato.

**Verifica.** La migrazione è stata eseguita su Postgres 17.5 (PGlite, in una cartella
temporanea, fuori dal repo) con uno stub di `auth.users`, `auth.uid()` e del ruolo
`authenticated`. Sono passati 31 controlli su 31: vincoli (padronanza 0-4, difficoltà 1-5,
voto solo su sessione completata, una sola chat globale, lezione con fine dopo l'inizio),
isolamento RLS tra due utenti, rifiuto di agganciare un argomento all'esame di un altro
utente, cascata alla cancellazione del corso, materiale che resta senza esame invece di sparire. [Unverified] Non è stata provata su un
progetto Supabase vero: lì `auth` e i grant esistono già e potrebbero differire dallo stub.

## Relazioni

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "ha"
  AUTH_USERS ||--o{ COURSES : "possiede"
  COURSES ||--o{ EXAMS : "contiene"
  COURSES ||--o{ LESSONS : "si tiene in"
  COURSES |o--o{ DEADLINES : "facoltativo"
  EXAMS ||--o{ TOPICS : "contiene"
  EXAMS |o--o{ MATERIALS : "facoltativo"
  TOPICS |o--o{ MATERIALS : "facoltativo"
  TOPICS ||--o{ STUDY_SESSIONS : "si studia in"
  TOPICS ||--o{ QUIZ_ATTEMPTS : "si verifica con"
  STUDY_SESSIONS |o--o{ STUDY_SESSIONS : "rescheduled_from"
  AUTH_USERS ||--o{ PERSONAL_TASKS : "promemoria"
  AUTH_USERS ||--o{ AUREY_THREADS : "conversa"
  EXAMS |o--o{ AUREY_THREADS : "scope exam"
  TOPICS |o--o{ AUREY_THREADS : "scope topic"
  STUDY_SESSIONS |o--o{ AUREY_THREADS : "scope session"
  AUREY_THREADS ||--o{ AUREY_MESSAGES : "contiene"
  AUTH_USERS ||--o{ AUREY_ACTION_LOG : "azioni"
  AUTH_USERS ||--o{ AUREY_DAILY_USAGE : "conteggio"
```

Scelte che valgono per tutte le tabelle:

- Ogni riga ha `user_id` (default `auth.uid()`) e una policy RLS "solo le mie righe".
- Le tabelle figlie puntano al padre con la coppia `(id, user_id)`: la RLS da sola controlla
  solo la riga nuova, non a chi appartiene il padre.
- Le date-giorno (`ISODate`) sono `date`, non `timestamptz`: un esame il 15 resta il 15 in
  qualunque fuso.
- Gli id sono `uuid`. Il server ha un default, ma il client può generarli da sé (serve per
  lavorare offline).

## Mappatura tipo TS → tabella

| Tipo TS (src/types o file) | Tabella | Campi |
|---|---|---|
| `StudentProfile` | `profiles` | name, university, degree → stesse colonne |
| `StudyPreferences` | `profiles` | dailyMinutes → `daily_minutes`; preferredDays → `preferred_days smallint[]`; targetDate → `target_date`; priority → `priority` |
| (chiave `onboardingCompleted`) | `profiles` | `onboarding_completed` |
| `Course` | `courses` | id, name |
| `Exam` | `exams` | id; courseId → `course_id`; name; date; credits → `credits` (CFU, 1-30, nullable) |
| `Topic` | `topics` | id; examId → `exam_id`; title; weight; mastery; notes |
| `Deadline` | `deadlines` | id; title; date; courseId → `course_id` (nullable) |
| `Lesson` | `lessons` | id; courseId; weekday; startTime/endTime → `time`; location |
| `PersonalTask` | `personal_tasks` | id; title; date; done |
| `StudySession` | `study_sessions` | id; topicId; title; date; durationMinutes; status |
| `QuizQuestion` (AIService.ts) | `quiz_attempts` | si salva solo l'esito, non le domande |
| `Material` (nuovo, ARCHITETTURA.md §4) | `materials` | id; examId? → `exam_id`; topicId? → `topic_id`; title; kind; sourceText → `source_text`; createdAt; organizedAt → `organized_at` |
| `MaterialAnalysis` (dentro `Material.analysis`) | `materials` | summary → `summary`; suggestedTopics/keyPoints → `key_topics text[]`; estimatedDifficulty → `difficulty`. Tutti null se l'analisi manca, mai metà sì e metà no |
| `AureyThread` (aurey.types.ts) | `aurey_threads` | id; scope → `scope` + `exam_id`/`topic_id`/`session_id`; updatedAt |
| `AureyMessage` | `aurey_messages` | id; role; content; createdAt; status; sources/action/suggestedRoute → `jsonb` |
| `AureyFeedback` (mappa a parte) | `aurey_messages.feedback` | |
| `AureyActionLogEntry` | `aurey_action_log` | id; type; summary; performedAt; undo → `jsonb`; undone |
| (contatore `aureyDailyUsage`) | `aurey_daily_usage` | lo scrive solo il server |

**Campi TS senza colonna**

- `Exam.topicIds`: lo ricava la relazione `topics.exam_id`. Nel codice è sempre `[]`.
- `StudySession.examId`: si ricava passando dall'argomento. Salvarlo due volte permette ai
  due valori di divergere.
- `StudyPlan`, `ExamProgress`, `SemesterSetup`, `CalendarEvent`: sono derivati o codice
  morto (`StudyPlan` non viene mai salvato).
- `MaterialAnalysis.estimatedDifficulty` va da 0 a 4 (`MasteryLevel`), la v2 ne mostra 5
  (1-5). All'import si somma 1; il tipo TS va allineato.

**Colonne senza campo TS (nuove per la v2)**

- `profiles.aurey_appearance` (Filo / Scintilla / Fumetto / Alba).
- `topics.notes_updated_at` per il "Salvato" delle note.
- `study_sessions.rating` (1-5), `actual_minutes`, `completed_at` e `rescheduled_from`.
  Il voto oggi viene passato a `completeSession` e poi perso. I minuti reali servono alle
  barre "Tempo di studio" del Profilo. `rescheduled_from` lega la sessione saltata alla
  sua sostituta.
- `topic` tra gli scope di `aurey_threads`, per le conversazioni della scheda argomento.
- `quiz_attempts` per intero.
- `materials`: `source_url` e `storage_path` (per link e file futuri) non hanno ancora un campo in `Material`.
- Su tutte le tabelle: `user_id`, `created_at` e `updated_at` (con trigger).

**Serie di studio**: non ha una tabella. Si calcola sul giorno di **completamento**
(`completed_at`), non su `date`, con l'indice parziale `(user_id, completed_at)`. Attenzione:
il giorno va ricavato nel fuso del telefono, non in UTC, altrimenti una sessione finita alle
00:30 conta per il giorno prima.

**Materiali da riordinare** (Home v2): `organized_at is null`, con un indice parziale apposta per
`countUnorganizedMaterials`.

**Restano sul dispositivo** (riguardano il telefono, non lo studente): tema, notifiche,
aptica, `installId`, `pauseTimerForAurey`, lato della bolla, `aureyAttentionDismissedOn`,
cache AI `examly:ai-cache:*`. `homeMilestones` e `homeLastOpenedOn` non si migrano: con la
Home v2 spariscono.

## Migrazione da AsyncStorage (import iniziale una tantum)

1. Al primo avvio con l'account, se c'è un flag `examly:migrated-to-db` si salta tutto.
   Altrimenti si leggono le chiavi con `readJSON` (le stesse dei servizi).
2. Per ogni id locale (`esame-…`, `sessione-…`) si genera un uuid e si tiene una mappa
   locale→uuid. Così le relazioni (courseId, examId, topicId, rescheduled_from, scope dei
   thread) si traducono prima dell'invio.
3. Si inserisce in ordine di dipendenza: profiles → courses → exams → topics → deadlines,
   lessons, personal_tasks → study_sessions → aurey_threads → aurey_messages (con il
   feedback unito) → aurey_action_log. Gli id dentro `undo` vanno tradotti con la stessa
   mappa.
4. Correzioni durante l'import:
   - `completed_at` di una sessione `done` = data della sessione a mezzogiorno, visto che
     l'ora vera non esiste (così anche la serie storica resta sul giorno giusto);
   - `credits` fuori da 1-30 diventano null;
   - `rating` e `actual_minutes` restano null;
   - i thread con scope su un esame o una sessione che non esiste più vengono scartati;
   - i messaggi `streaming` diventano `error`.
5. L'invio si fa in una sola chiamata RPC transazionale (una funzione `import_local_data(jsonb)`,
   da scrivere insieme a BackendDev), così un import a metà non lascia dati orfani. Si
   ripete senza danni perché gli uuid sono già fissati nella mappa e si usa
   `on conflict do nothing`.
6. Solo dopo la conferma del server si scrive il flag. Le chiavi locali non si cancellano
   per una versione, come rete di sicurezza.

## Decisioni aperte per il proprietario

1. **Account**: obbligatorio (email o Apple/Google) oppure anonimo con l'accesso anonimo
   di Supabase, da collegare dopo a un'email? L'anonimo non cambia l'onboarding di oggi, ma
   se l'utente cambia telefono prima di collegare l'account perde i dati. Lo schema va bene
   per entrambi: `auth.uid()` esiste anche per gli utenti anonimi.
2. **Offline-first o online**: il database è la fonte di verità e AsyncStorage fa da cache
   con una coda di scritture, oppure l'app scrive direttamente su Supabase? Il primo
   approccio mantiene l'app usabile senza rete (in sessione, in aula), ma richiede una
   regola sui conflitti (proposta: vince l'`updated_at` più recente, riga per riga).
3. **Limite di Aurey**: se esiste il limite dei 30 messaggi del piano Free,
   `aurey_daily_usage` lo applica sull'account invece che sull'`installId`, e allora il
   server deve verificare il JWT di Supabase.
4. **Materiali in file**: i PDF, gli audio e i video vanno su Supabase Storage (bucket
   privato per utente)? Con quale dimensione massima? Lo schema prevede già `storage_path`.
5. **Conservazione delle chat di Aurey**: per sempre, oppure con un limite (per esempio 90
   giorni o N messaggi per thread)? Le chat sono la parte che cresce di più ed entrano nel
   GDPR (export e cancellazione: la cancellazione dell'account cancella già tutto a cascata).
