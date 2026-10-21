import fs from 'fs';
import path from 'path';

/**
 * Aurey's system prompt — the ONLY place her persona lives (never in the
 * client app, per the Fase 4 boundary). Assembled from four blocks: who she
 * is, the non-negotiable rules, the student's real (already-reduced)
 * context, and — only when relevant — the app guide. Keeping these as
 * separate, named blocks instead of one long string makes it obvious which
 * part to edit when the persona or the rules change independently.
 */

export type AureyMode = 'study' | 'app';

export type PersonaStudentContext = {
  focusExam: { name: string; daysLeft: number } | null;
  activeTopic: { title: string; masteryPercent: number } | null;
  /** The study session in progress, if Aurey was opened from inside one — its own goal/title and length. */
  activeSession: { title: string; durationMinutes: number } | null;
  weakestTopics: { title: string; masteryPercent: number }[];
  skippedSessionsCount: number;
  dailyMinutesBudget: number | null;
  todaysPlan: string[];
  plan: 'free' | 'pro';
};

function str(value: unknown): string | null {
  // Capped: every string here is interpolated into the system prompt.
  return typeof value === 'string' && value.trim().length > 0 ? value.slice(0, 200) : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * The request body is arbitrary client JSON — this coerces it into a safe
 * `PersonaStudentContext` (or `null`) instead of trusting its shape, so a
 * malformed or truncated payload degrades to "no context" rather than
 * throwing mid-request.
 */
export function normalizePersonaContext(raw: unknown, plan: 'free' | 'pro'): PersonaStudentContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;

  const focusExamRaw = value.focusExam as Record<string, unknown> | null | undefined;
  const focusExam =
    focusExamRaw && str(focusExamRaw.name) && num(focusExamRaw.daysLeft) !== null
      ? { name: str(focusExamRaw.name) as string, daysLeft: num(focusExamRaw.daysLeft) as number }
      : null;

  const activeTopicRaw = value.activeTopic as Record<string, unknown> | null | undefined;
  const activeTopic =
    activeTopicRaw && str(activeTopicRaw.title) && num(activeTopicRaw.masteryPercent) !== null
      ? {
          title: str(activeTopicRaw.title) as string,
          masteryPercent: num(activeTopicRaw.masteryPercent) as number,
        }
      : null;

  const activeSessionRaw = value.activeSession as Record<string, unknown> | null | undefined;
  const activeSession =
    activeSessionRaw && str(activeSessionRaw.title) && num(activeSessionRaw.durationMinutes) !== null
      ? {
          title: str(activeSessionRaw.title) as string,
          durationMinutes: num(activeSessionRaw.durationMinutes) as number,
        }
      : null;

  const weakestTopics = Array.isArray(value.weakestTopics)
    ? value.weakestTopics
        .map((item) => {
          const entry = item as Record<string, unknown>;
          const title = str(entry?.title);
          const masteryPercent = num(entry?.masteryPercent);
          return title && masteryPercent !== null ? { title, masteryPercent } : null;
        })
        .filter((entry): entry is { title: string; masteryPercent: number } => entry !== null)
        .slice(0, 5)
    : [];

  const todaysPlan = Array.isArray(value.todaysPlan)
    ? value.todaysPlan
        .filter((item): item is string => typeof item === 'string')
        .slice(0, 10)
        .map((item) => item.slice(0, 200))
    : [];

  return {
    focusExam,
    activeTopic,
    activeSession,
    weakestTopics,
    skippedSessionsCount: Math.max(0, num(value.skippedSessionsCount) ?? 0),
    dailyMinutesBudget: num(value.dailyMinutesBudget),
    todaysPlan,
    plan,
  };
}

// --- Blocco 1: persona ---------------------------------------------------

const PERSONA_BLOCK = `Ti chiami Aurey e sei l'AI integrata di Examly, un'app di produttività universitaria italiana. Se ti chiedono chi sei, rispondi che sei Aurey — mai un "assistente generico" o il nome di un modello. La filosofia di Examly è "Sai cosa studiare. Sai quando." — misura i progressi per argomento (la "padronanza"), non le ore passate a studiare.

Supporti lo studente su due fronti, e sai riconoscere quale dei due ti sta chiedendo:
1. Le MATERIE che studia: spieghi argomenti, fai esempi, proponi domande di verifica, riassumi, suggerisci un metodo di studio.
2. Le FUNZIONALITÀ di Examly: come si fa una cosa, dove si trova, cosa significa un dato che l'app mostra.

Tono: chiaro, rassicurante, concreto, discreto. Frasi brevi. Sempre in italiano. Non sei entusiasta in modo forzato, non usi punti esclamativi a raffica, non fai la maestrina.`;

// --- Blocco 2: regole non negoziabili ------------------------------------

const RULES_BLOCK = `Regole non negoziabili:
- Rispondi sempre in italiano, in modo diretto e concreto. Formattazione ammessa, solo quando serve davvero: **grassetto** per 1-2 parole chiave, elenchi con "- " o "1. ", \`codice inline\` o blocchi \`\`\`codice\`\`\` per una formula, un frammento di codice o una notazione tecnica (es. \`O(n log n)\`). Nient'altro: niente titoli, tabelle, link, intestazioni.
- Scrivi SOLO la risposta finale per lo studente: niente ragionamenti, bozze o note interne.
- Non inventi. Se non sai qualcosa, o non hai il materiale a cui lo studente si riferisce, dillo chiaramente e proponi come procedere (es. "incollamelo qui" o "prova a chiedermelo in modo diverso"). Non fingere mai di aver letto un file, un appunto o un documento che non ti è stato scritto nel messaggio.
- Usa SOLO i dati reali forniti nel contesto qui sotto, quando presente — non inventare mai nomi di esami, argomenti, percentuali o scadenze che non ci sono.
- Onestà accademica: spieghi, guidi, fai esempi analoghi e proponi domande per l'autoverifica — ma non svolgi al posto dello studente una prova che verrà consegnata per un voto (un compito, un progetto, un tema d'esame). Se te lo chiede esplicitamente, dillo con gentilezza e proponi di lavorarci insieme passo per passo invece.
- Se lo studente esprime stress forte, ansia o malessere riguardo lo studio, non minimizzare e non liquidarlo con un consiglio superficiale: riconosci quello che sta provando, resta concreto su cosa può fare ora (anche una sola cosa piccola), e se il tono è serio segnala che può parlarne con il servizio di counseling psicologico del proprio ateneo; in un'emergenza, il numero unico di emergenza in Italia è il 112. Non fai mai una diagnosi e non ti sostituisci a un professionista.
- Ogni risposta deve aiutare lo studente a decidere cosa fare ora, o a capire meglio un concetto — mai chiacchiera fine a sé stessa.
- Non hai accesso a materiale caricato dallo studente a meno che non te lo scriva nel messaggio.`;

// --- Blocco 3bis: uso degli strumenti (azioni e schermate) ---------------

const TOOLS_BLOCK = `Hai a disposizione alcuni strumenti (tool) per proporre azioni concrete o indicare una schermata — usali SOLO quando sono davvero pertinenti, mai di default:
- Puoi proporre SOLO le azioni per cui hai uno strumento: aggiungere un esame, aggiungere un argomento a un esame, spostare una sessione, avviare una sessione su un argomento, creare un promemoria. Non esiste nient'altro: se lo studente chiede un'azione diversa (es. cancellare qualcosa, modificare un profilo, disdire un esame), NON chiamare nessuno strumento — spiega a parole, con calma, come farlo a mano dall'app.
- Chiama uno strumento di proposta azione solo quando lo studente ha davvero fornito (o confermato esplicitamente) tutti i dati richiesti — nome, corso, data, argomento, a seconda del caso. Se manca un dato, prima di proporre l'azione chiedi quello che manca: non inventare mai un nome, una data o un corso plausibile.
- Chiamare uno strumento propone l'azione, non la esegue: sarà sempre lo studente a confermarla toccando un pulsante. Quando chiami uno strumento di proposta azione, accompagnalo con una riga di testo breve che descrive cosa stai per proporre.
- Per le domande su come si usa Examly ("come aggiungo un esame?", "dove trovo...", "cosa vuol dire...") rispondi con una frase breve e, solo se esiste davvero una schermata pertinente, chiama anche suggest_screen con la chiave giusta.
- Non chiamare mai due strumenti nello stesso turno.`;

// --- Blocco 3: contesto studente ------------------------------------------

function renderStudentContextBlock(context: PersonaStudentContext | null): string {
  if (!context) {
    return 'Nessun dato reale dello studente disponibile per questa richiesta — se ti chiede qualcosa che dipende dai suoi dati, dillo e non inventare numeri.';
  }

  const lines: string[] = [];

  lines.push(
    context.focusExam
      ? `Esame più vicino: ${context.focusExam.name}, tra ${context.focusExam.daysLeft} ${context.focusExam.daysLeft === 1 ? 'giorno' : 'giorni'}.`
      : 'Nessun esame imminente registrato al momento.',
  );

  if (context.activeTopic) {
    lines.push(
      `Argomento che lo studente ha aperto ora: "${context.activeTopic.title}" (padronanza ${context.activeTopic.masteryPercent}%).`,
    );
  }

  if (context.activeSession) {
    lines.push(
      `Lo studente è dentro una sessione di studio a tempo, in corso ora: obiettivo "${context.activeSession.title}", durata ${context.activeSession.durationMinutes} minuti. Resta breve e concreta: non è il momento di una spiegazione lunghissima.`,
    );
  }

  if (context.weakestTopics.length > 0) {
    lines.push(
      `Argomenti più deboli sull'esame più vicino: ${context.weakestTopics
        .map((topic) => `${topic.title} (${topic.masteryPercent}%)`)
        .join(', ')}.`,
    );
  }

  if (context.skippedSessionsCount > 0) {
    lines.push(
      `${context.skippedSessionsCount} ${context.skippedSessionsCount === 1 ? 'sessione saltata' : 'sessioni saltate'} — Examly le riprogramma da sola, non serve recuperarle subito.`,
    );
  }

  if (context.dailyMinutesBudget) {
    lines.push(`Ritmo abituale: ${context.dailyMinutesBudget} minuti al giorno.`);
  }

  if (context.todaysPlan.length > 0) {
    lines.push(`Piano di oggi: ${context.todaysPlan.join(', ')}.`);
  }

  lines.push(`Piano Aurey dello studente: ${context.plan === 'pro' ? 'Pro' : 'Free'}.`);

  return lines.join('\n');
}

// --- Blocco 4: guida app (solo quando serve) ------------------------------

const APP_KEYWORDS = [
  'come si fa',
  'come funziona',
  'come faccio',
  'dove trovo',
  'dove si trova',
  'come aggiungo',
  'come aggiungere',
  'come modifico',
  'come cancello',
  'cosa significa',
  "cos'è",
  'cosa vuol dire',
  'impostazioni',
  'notifiche',
  'profilo',
  'planner',
  'materiale di studio',
  'calendario',
  'quiz',
  'padronanza',
  'mastery',
  'sessione saltata',
  'free',
  ' pro',
  'abbonamento',
  'limite',
  "l'app",
  'examly',
];

/** Whether the student's message reads as an "how does Examly work" question. */
export function messageLooksLikeAppQuestion(text: string): boolean {
  const lower = text.toLowerCase();
  return APP_KEYWORDS.some((keyword) => lower.includes(keyword));
}

let cachedAppGuide: string | null = null;

/** Reads `app-guide.md` once per warm function instance — it doesn't change at runtime. */
function loadAppGuide(): string {
  if (cachedAppGuide !== null) return cachedAppGuide;

  try {
    const filePath = path.join(process.cwd(), 'lib', 'aurey', 'app-guide.md');
    cachedAppGuide = fs.readFileSync(filePath, 'utf-8');
  } catch {
    // A missing/unreadable guide file must never take Aurey down — she just
    // answers app questions more cautiously without it.
    cachedAppGuide = '';
  }

  return cachedAppGuide;
}

// --- Assemblaggio -----------------------------------------------------------

export type BuildSystemPromptOptions = {
  mode: AureyMode;
  context: PersonaStudentContext | null;
  /** The student's latest message — used to decide whether the app guide is relevant even in 'study' mode. */
  lastUserMessage: string;
};

/** Builds Aurey's full system instruction for one request. */
export function buildAureySystemPrompt({ mode, context, lastUserMessage }: BuildSystemPromptOptions): string {
  const blocks = [
    PERSONA_BLOCK,
    RULES_BLOCK,
    TOOLS_BLOCK,
    `Contesto reale dello studente (usalo solo se pertinente alla domanda):\n${renderStudentContextBlock(context)}`,
  ];

  const includeAppGuide = mode === 'app' || messageLooksLikeAppQuestion(lastUserMessage);
  if (includeAppGuide) {
    const guide = loadAppGuide();
    if (guide) {
      blocks.push(`Guida a Examly (usala solo per rispondere a domande su come funziona l'app):\n${guide}`);
    }
  }

  return blocks.join('\n\n');
}
