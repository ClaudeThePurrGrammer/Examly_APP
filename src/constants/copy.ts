/**
 * Examly's voice, in one place.
 *
 * Two rules decide everything here:
 *
 * 1. **Context, not bare data.** "Preparazione 75%" tells a student nothing
 *    they can act on. "75% su Analisi I, con 12 giorni davanti: sei in
 *    linea" tells them where they stand. Every number that appears in the
 *    UI should be able to borrow a sentence from this file.
 * 2. **Never anxious, never blaming.** Being behind is a fact about a plan,
 *    not a verdict about a person. Nothing here says "attenzione!",
 *    "stai indietro", "hai saltato" as an accusation, or counts failures
 *    back at the student. Late is always phrased as *recoverable*, and the
 *    next concrete step is always in the sentence.
 *
 * Screens import from here instead of inlining strings, so the tone can be
 * changed in one pass rather than hunted across twenty files.
 */

// --- Saluto ----------------------------------------------------------------

/**
 * Time-of-day greeting. Late night gets its own line on purpose: a student
 * opening the app at 01:00 is the one who least needs a cheerful
 * "Buongiorno".
 */
export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Ancora sveglio';
  // In Italian the morning runs until 13, not until noon: at 12:07 it is
  // still "Buongiorno".
  if (hour < 13) return 'Buongiorno';
  if (hour < 18) return 'Buon pomeriggio';
  if (hour < 22) return 'Buonasera';
  return 'Buonanotte';
}

/** "Buongiorno, Marco." — the greeting with a name, punctuation included. */
export function greetingWithName(name: string, date = new Date()): string {
  const trimmed = name.trim();
  return trimmed ? `${greeting(date)}, ${trimmed}.` : `${greeting(date)}.`;
}

/**
 * The line under the greeting on the first open of a day: the hour decides
 * the tone, the nearest exam decides what's worth saying. Never a countdown
 * shouted at someone who just woke up — the closer the exam, the *calmer*
 * and more specific this gets.
 */
export function openingLine(daysLeft: number | null, date = new Date()): string {
  const hour = date.getHours();

  if (daysLeft === null) {
    return hour < 13
      ? 'Nessun esame in programma: è un buon momento per aggiungerne uno.'
      : 'Nessun esame in programma al momento.';
  }

  if (daysLeft <= 0) return 'È oggi. Un ripasso corto e poi basta.';
  if (daysLeft === 1) return 'È domani. Oggi si consolida, non si impara di nuovo.';
  if (daysLeft <= 3) return 'Pochi giorni: meglio poche cose, fatte bene.';
  if (daysLeft <= 7) return `Una settimana scarsa all'esame. C'è tempo per arrivarci con calma.`;

  return hour < 13 ? 'C’è tempo: comincia da una cosa sola.' : 'C’è tempo. Anche mezz’ora oggi conta.';
}

// --- Preparazione ----------------------------------------------------------

/**
 * One line putting a preparation percentage next to the time actually left.
 * Reads as a status, never as a grade: the "behind" cases name the next
 * move instead of the shortfall.
 */
export function preparationSummary(percent: number, daysLeft: number): string {
  if (daysLeft <= 0) {
    return percent >= 70
      ? 'È il giorno dell’esame: ripassa quello che ti dà meno sicurezza e basta così.'
      : 'È il giorno dell’esame: concentrati su un argomento solo, quello che pesa di più.';
  }

  if (percent >= 85) {
    return daysLeft <= 3
      ? `Sei pronto: nei ${daysLeft} giorni che restano bastano ripassi brevi.`
      : 'Sei messo bene: da qui in avanti è manutenzione, non recupero.';
  }

  if (percent >= 60) {
    return daysLeft <= 3
      ? 'Ci sei quasi. Dai la precedenza agli argomenti ancora indietro.'
      : `Sei in linea. Con ${daysLeft} giorni davanti c’è spazio per consolidare con calma.`;
  }

  if (percent >= 30) {
    return daysLeft <= 7
      ? 'C’è da recuperare, ma è fattibile: parti dagli argomenti che pesano di più.'
      : `Hai ${daysLeft} giorni: procedendo un argomento alla volta arrivi in fondo.`;
  }

  return daysLeft <= 7
    ? 'Poco tempo e molto da coprire: punta sugli argomenti che valgono di più, non su tutto.'
    : 'Sei all’inizio. Una sessione al giorno su un argomento basta per muovere la percentuale.';
}

/** The quiet line under a mastery percentage for a single argomento. */
export function topicMasterySummary(percent: number): string {
  if (percent >= 75) return 'Consolidato: un ripasso ogni tanto e resta lì.';
  if (percent >= 50) return 'In corso: un altro quiz e lo porti a consolidato.';
  if (percent >= 25) return 'Iniziato. Il prossimo quiz dirà quanto è entrato davvero.';
  return 'Non ancora verificato. Un quiz è il modo più veloce per saperlo.';
}

// --- Piano e sessioni ------------------------------------------------------

/** Context line for the minutes a generated plan adds up to. */
export function planSummary(totalMinutes: number, taskCount: number): string {
  if (taskCount === 0) return 'Niente di urgente da recuperare adesso.';
  // Says how many there are and nothing about "filling" the time: the plan
  // never spends more than the time chosen, and often spends less.
  const attivita = taskCount === 1 ? '1 attività' : `${taskCount} attività`;
  return `${attivita}, dagli argomenti più indietro in giù.`;
}

/** The plan card once every activity of the day is ticked off. */
export const PLAN_ALL_DONE = {
  title: 'Giornata conclusa',
  description: 'Hai completato tutto quello che c’era in programma per oggi.',
} as const;

/** Shown after a session is skipped — the plan absorbed it, nobody failed. */
export const SESSION_SKIPPED = {
  title: 'Piano aggiornato',
  description: 'La sessione è stata spostata al prossimo momento utile: non hai perso nulla.',
} as const;

/** Shown when a session is completed. */
export const SESSION_DONE = {
  title: 'Sessione completata',
  description: 'Un pezzo in meno. Il piano tiene conto di questa sessione da subito.',
} as const;

/**
 * The closing screen's one line about what the session moved. Says what
 * changed and why, without congratulating anyone for existing.
 */
export function masteryDelta(before: number, after: number): string {
  if (after > before) {
    return `La padronanza è passata da ${before}% a ${after}%: te la sei sentita meglio di prima.`;
  }
  if (after < before) {
    return `Hai segnato ${after}% invece di ${before}%: saperlo adesso vale più di un numero alto.`;
  }
  return `La padronanza resta al ${after}%. Il ripasso conta comunque: il piano lo sa.`;
}

/** Closing line when the student skipped the confidence rating. */
export const SESSION_NO_RATING = 'Nessuna autovalutazione: la padronanza resta com’era.';

// --- Traguardi silenziosi --------------------------------------------------

/**
 * The quiet line Home shows for the rest of the day when something real
 * changed. A line, never a popup, never a badge to collect — the point is
 * that the student notices, not that the app celebrates itself.
 */
export function milestonePreparation(examName: string, percent: number): string {
  if (percent >= 90) return `${examName} è al ${percent}%: praticamente pronto.`;
  if (percent >= 75) return `${examName} ha superato il 75%. Da qui è manutenzione.`;
  return `${examName} ha superato il 50%: sei oltre metà strada.`;
}

export function milestoneWeakTopicsCleared(examName: string): string {
  return `Nessun argomento lasciato indietro su ${examName}.`;
}

// --- Stati vuoti -----------------------------------------------------------

/**
 * Every empty state in the app, as {title, description, action}. The
 * description always says what happens *after* the action, so an empty
 * screen reads as a next step rather than as a dead end.
 */
export const EMPTY = {
  exams: {
    title: 'Nessun esame ancora',
    description:
      'Aggiungi il primo esame: Examly lo divide in argomenti e da lì costruisce il piano dei prossimi giorni.',
    action: 'Aggiungi esame',
  },
  examTopics: {
    title: 'Ancora nessun argomento',
    description:
      'Dividi l’esame in argomenti: è su quelli che Examly misura la padronanza e costruisce il piano.',
    action: 'Aggiungi argomento',
  },
  courses: {
    title: 'Si parte da un corso',
    description: 'Aggiungi un corso e potrai collegarci gli esami, con date e argomenti da seguire.',
    action: 'Aggiungi corso',
  },
  progress: {
    title: 'Ancora niente da misurare',
    description:
      'Quando aggiungi un esame, qui vedi la preparazione argomento per argomento, non le ore passate sui libri.',
    action: 'Aggiungi esame',
  },
  focusExam: {
    title: 'Nessun esame in programma',
    description: 'Aggiungine uno e la Home inizia a dirti cosa studiare oggi.',
    action: 'Aggiungi esame',
  },
  day: {
    title: 'Giornata libera',
    description: 'Una pausa vera: niente in programma. Se ti serve, aggiungi un evento.',
    action: 'Aggiungi evento',
  },
  topicSessions: {
    title: 'Nessuna sessione in programma',
    description: 'Puoi iniziare a studiare questo argomento adesso: il piano si aggiorna da solo.',
    action: 'Studia ora',
  },
  topicMaterial: {
    title: 'Nessun materiale collegato',
    description: 'Incolla i tuoi appunti e Aurey li trasforma in riassunto e argomenti chiave.',
    action: 'Apri Materiale di studio',
  },
  topicQuiz: {
    title: 'Nessun quiz ancora',
    description: 'Il quiz è l’unica cosa che muove la padronanza di questo argomento.',
    action: 'Fai il quiz',
  },
  topicConversations: {
    title: 'Nessuna conversazione',
    description: 'Le chat con Aurey durante una sessione su questo argomento finiscono qui.',
  },
  /**
   * Aurey's own blank chat. Kept as prose rather than a title/description
   * pair because it's spoken in her voice, next to her mark — a generic
   * empty state with the Examly book in the middle of her chat would be
   * the wrong face.
   */
  aureyChat:
    'Chiedimi cosa studiare oggi, fatti spiegare un argomento, o dimmi che hai saltato una sessione.',
  plan: {
    title: 'Nessun piano per ora',
    description: 'Dì quanto tempo hai oggi e Aurey propone da dove partire.',
  },
} as const;

// --- Etichette ricorrenti --------------------------------------------------

/** Labels for `Stat` — kept here so the same metric is never named two ways. */
export const STAT_LABEL = {
  preparation: 'preparazione',
  daysLeft: 'all’esame',
  planMinutes: 'di studio oggi',
  mastery: 'padronanza',
  /** The average across every exam — Progressi's hero number and Profilo's stat. */
  averagePreparation: 'preparazione media',
} as const;

// --- Dettaglio esame e argomento (v2) ----------------------------------------

/**
 * "12 argomenti da consolidare entro il 29 ottobre": the v2 hero names the
 * exam date instead of `exam-pace.ts`'s "in 4 settimane", since the date is
 * already the big number's caption.
 */
export function paceLineByDate(toConsolidate: number, topicCount: number, examDateLabel: string): string {
  if (topicCount === 0) return 'Nessun argomento ancora';
  if (toConsolidate === 0) return 'Tutti gli argomenti consolidati';
  const argomenti = toConsolidate === 1 ? 'argomento' : 'argomenti';
  return `${toConsolidate} ${argomenti} da consolidare entro il ${examDateLabel}`;
}

/** "Da riprendere" only while something is still below consolidated. */
export function examTopicsSectionTitle(toConsolidate: number): string {
  return toConsolidate > 0 ? 'Da riprendere' : 'Argomenti';
}

/** The fold under the first rows of a long topic list. */
export function showAllTopicsLabel(total: number, expanded: boolean): string {
  return expanded ? 'Mostra meno' : `Mostra tutti (${total})`;
}

/** "Oggi", "Domani", "12 giorni", and for an exam already behind us, "Passato". */
export function examCountdown(daysLeft: number): string {
  if (daysLeft < 0) return 'Passato';
  if (daysLeft === 0) return 'Oggi';
  if (daysLeft === 1) return 'Domani';
  return `${daysLeft} giorni`;
}

/** Label of an Aurey conversation held during a session: "Sessione del 1 ottobre". */
export function sessionConversationLabel(dateLabel: string): string {
  return `Sessione del ${dateLabel}`;
}

// --- Aggiungi / Modifica ----------------------------------------------------

/**
 * Copy of the "Aggiungi …" and "Modifica evento" sheets, verbatim from the
 * boards (AggiungiEsame, AggiungiCorso, AggiungiArgomento, AggiungiPromemoria,
 * CalendarioEvento, CalendarioModifica*). Validation messages and helper-line
 * fragments live next to the rules that use them (`add-logic.ts`,
 * `event-draft.ts`) so each message stays beside the check that raises it.
 */
export const ADD = {
  cancel: 'Annulla',
  done: 'Fatto',
  saveError: 'Non siamo riusciti a salvare. Riprova.',
  exam: {
    eyebrow: 'Nuovo esame',
    title: 'Aggiungi esame',
    intro: 'Nome, data e corso. Subito dopo carichi il programma: da lì nascono gli argomenti e il percorso.',
    nameLabel: 'Nome dell’esame',
    namePlaceholder: 'Es. Programmazione II',
    courseLabel: 'Corso',
    cta: 'Salva esame',
    doneTitle: 'Esame aggiunto',
    doneSub:
      'Ultimo passo: carica il programma del corso, o i tuoi appunti. Aurey ne ricava argomenti, ordine e ore.',
    upload: 'Carica il programma',
  },
  course: {
    eyebrow: 'Nuovo corso',
    title: 'Aggiungi corso',
    intro: 'Il contenitore di esami e materiale. Puoi aggiungere orario e docente più avanti.',
    nameLabel: 'Nome del corso',
    namePlaceholder: 'Es. Programmazione II',
    cta: 'Salva corso',
    doneTitle: 'Corso aggiunto',
    doneSub: 'Ora puoi collegarci i tuoi esami.',
    next: 'Aggiungi un esame',
  },
  topic: {
    eyebrow: 'Nuovo argomento',
    title: 'Aggiungi argomento',
    intro: 'Un argomento in più da tracciare separatamente dentro un esame già esistente.',
    nameLabel: 'Nome dell’argomento',
    namePlaceholder: 'Es. Ereditarietà',
    examLabel: 'Esame',
    cta: 'Salva argomento',
    doneTitle: 'Argomento aggiunto',
    doneSub: 'Lo trovi nell’esame, ancora da verificare.',
    again: 'Aggiungine un altro',
  },
  task: {
    eyebrow: 'Nuovo promemoria',
    title: 'Aggiungi promemoria',
    intro: 'Un impegno singolo con scadenza: consegna, laboratorio, ripasso fuori piano.',
    nameLabel: 'Cosa devi fare',
    namePlaceholder: 'Es. Ritirare i libri in biblioteca',
    cta: 'Salva promemoria',
    doneTitle: 'Promemoria aggiunto',
    doneSub: 'Lo trovi nell’agenda, alla sua scadenza.',
    next: 'Vedi in agenda',
  },
  event: {
    eyebrow: 'Nuovo evento',
    title: 'Aggiungi evento',
    cta: 'Salva evento',
    doneTitle: 'Evento aggiunto',
    doneSub: 'Lo trovi nel calendario, al suo giorno.',
    again: 'Aggiungine un altro',
    kinds: { scadenza: 'Scadenza', lezione: 'Lezione', task: 'Promemoria' },
    tabsLabel: 'Tipo di evento',
    titleLabel: 'Titolo',
    titlePlaceholder: 'Es. Consegna progetto di Reti',
    courseOptional: 'Corso (facoltativo)',
    course: 'Corso',
    weekday: 'Giorno',
    time: 'Orario',
    start: 'Inizio',
    end: 'Fine',
    roomLabel: 'Aula (facoltativo)',
    roomPlaceholder: 'Es. Aula A1',
  },
  edit: {
    eyebrow: 'Modifica evento',
    titles: { scadenza: 'Modifica scadenza', lezione: 'Modifica lezione', task: 'Modifica promemoria' },
    loadingTitle: 'Modifica evento',
    loading: 'Carico…',
    cta: 'Salva modifiche',
    doneTitle: 'Modifiche salvate',
    doneSub: 'L’evento è aggiornato nel calendario.',
    back: 'Torna al calendario',
    // Not on the boards: the event was deleted between the tap and the load.
    notFound: {
      title: 'Evento non trovato',
      description: 'Potrebbe essere stato rimosso.',
      cta: 'Torna indietro',
    },
  },
  /** The two "you can't start here yet" scenes (AggiungiEsameNoCorsi, AggiungiArgomentoVuoto). */
  chain: {
    course: { title: 'Corso', sub: 'Il contenitore di esami e materiale' },
    exam: { title: 'Esami', sub: 'Con data e corso collegato' },
    topic: { title: 'Argomenti', sub: 'Da seguire dentro ogni esame' },
    here: 'Da qui',
  },
  noCourses: {
    title: 'Si parte da un corso',
    description: 'Aggiungi un corso e potrai collegarci gli esami, con date e argomenti da seguire.',
    cta: 'Aggiungi corso',
  },
  noExams: {
    title: 'Prima serve un esame',
    description: 'Aggiungi prima un esame per poter registrare un argomento.',
    cta: 'Aggiungi esame',
  },
} as const;

// --- Elimina account (Impostazioni) -------------------------------------------

export const DELETE_ACCOUNT = {
  step1: {
    title: 'Eliminare l’account?',
    body: 'Spariranno profilo, corsi, esami, argomenti, sessioni di studio, quiz, materiali e conversazioni con Aurey. Sia dall’account sia da questo telefono.',
    confirm: 'Continua',
    cancel: 'Annulla',
  },
  step2: {
    title: 'Questa azione non si può annullare',
    body: 'Non potremo recuperare nulla. Se in futuro crei un nuovo account, ripartirai da zero.',
    confirm: 'Elimina definitivamente',
    confirming: 'Eliminazione in corso…',
    back: 'Indietro',
  },
  error:
    'Non sono riuscito a eliminare l’account. Controlla la connessione e riprova. Non è stato cancellato nulla.',
} as const;

// --- Promemoria (Impostazioni) ------------------------------------------------

export const REMINDERS = {
  footer:
    'Un promemoria alle 9:00 nei giorni con sessioni di studio, prima degli esami e delle scadenze. Quando lo attivi, il telefono chiede il permesso.',
  blocked: {
    title: 'Le notifiche sono spente nel telefono',
    description:
      'Per ricevere i promemoria, consenti le notifiche di Examly dalle impostazioni del telefono.',
    confirm: 'Apri Impostazioni',
    cancel: 'Non ora',
  },
} as const;
