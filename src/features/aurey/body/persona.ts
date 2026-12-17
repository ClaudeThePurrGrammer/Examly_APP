import { APP_GUIDE } from '@/features/aurey/body/app-guide';
import { PERSONA_BLOCK, RULES_BLOCK, TOOLS_BLOCK } from '@/features/aurey/body/persona-blocks';

/**
 * Aurey's system prompt for a chat answered by the student's own model. Same four blocks as the server's
 * (`server/lib/aurey/persona.ts`): who she is, the non-negotiable rules, how to use the tools, the
 * student's already-reduced context and, only when relevant, the guide to the app. The one deliberate
 * difference is the last line of the context block: there is no Free/Pro plan on this path.
 */

export type AureyMode = 'study' | 'app';

export type PersonaStudentContext = {
  focusExam: { name: string; daysLeft: number } | null;
  activeTopic: { title: string; masteryPercent: number } | null;
  /** The study session in progress, if Aurey was opened from inside one: its own goal/title and length. */
  activeSession: { title: string; durationMinutes: number } | null;
  weakestTopics: { title: string; masteryPercent: number }[];
  skippedSessionsCount: number;
  dailyMinutesBudget: number | null;
  todaysPlan: string[];
};

function str(value: unknown): string | null {
  // Capped: every string here is interpolated into the system prompt.
  return typeof value === 'string' && value.trim().length > 0 ? value.slice(0, 200) : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Coerces the context into a safe `PersonaStudentContext` (or `null`) instead of trusting its shape, so a
 * malformed payload degrades to "no context" rather than throwing mid-request. Same rules as the server's.
 */
export function normalizePersonaContext(raw: unknown): PersonaStudentContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;

  const focusExamRaw = value.focusExam as Record<string, unknown> | null | undefined;
  const focusExam =
    focusExamRaw && str(focusExamRaw.name) && num(focusExamRaw.daysLeft) !== null
      ? {
          name: str(focusExamRaw.name) as string,
          daysLeft: num(focusExamRaw.daysLeft) as number,
        }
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
  };
}

/** Closes the context block. Replaces the server's "Piano Aurey dello studente: Free/Pro." line. */
export const OWN_MODEL_LINE =
  'Questa conversazione usa il modello AI scelto dallo studente, con la sua chiave personale: i limiti di messaggi dei piani Free e Pro di Aurey non valgono qui.';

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

  lines.push(OWN_MODEL_LINE);

  return lines.join('\n');
}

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

/** Whether the student's message reads as a "how does Examly work" question. */
export function messageLooksLikeAppQuestion(text: string): boolean {
  const lower = text.toLowerCase();
  return APP_KEYWORDS.some((keyword) => lower.includes(keyword));
}

export type BuildSystemPromptOptions = {
  mode: AureyMode;
  context: PersonaStudentContext | null;
  /** The student's latest message: decides whether the app guide is relevant even in 'study' mode. */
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

  if ((mode === 'app' || messageLooksLikeAppQuestion(lastUserMessage)) && APP_GUIDE) {
    blocks.push(`Guida a Examly (usala solo per rispondere a domande su come funziona l'app):\n${APP_GUIDE}`);
  }

  return blocks.join('\n\n');
}
