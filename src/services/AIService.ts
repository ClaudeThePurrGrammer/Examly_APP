import type { PlanRequest } from '@/services/plan-request';
import type { AureyActionArgs, AureyContext, AureySuggestedRoute } from '@/features/aurey/aurey.types';
import { RemoteAIService } from '@/services/remote-ai.service';
import type {
  Deadline,
  Exam,
  ISODate,
  MaterialAnalysis,
  StudyPreferences,
  StudySession,
  Topic,
} from '@/types';

/**
 * The single boundary between Examly and whatever actually generates study
 * guidance. Every screen depends on this interface — never on a concrete
 * provider — so swapping the MVP's local, deterministic engine for a real
 * AI API later (OpenAI, Anthropic, a custom backend…) means writing one new
 * class that implements `AIService` and pointing `getAIService()` at it.
 * Nothing in `src/app` or `src/features` should change.
 *
 * `generateStudyPlan` is the only method the MVP actually implements.
 * `chat`, `generateQuiz` and `analyzeMaterial` are declared now — with
 * signatures already shaped around the app's real data — so later phases
 * (chat tutor, `/quiz/[topicId]`, `/materials`) slot into the same
 * abstraction instead of inventing their own.
 */

/** Everything a plan request can reason about — esami, argomenti, mastery,
 * tempo disponibile, scadenze, sessioni incomplete. A future provider gets
 * the same context object; this is its whole "prompt". */
export type StudyPlanContext = {
  exams: Exam[];
  topics: Topic[];
  deadlines: Deadline[];
  /** Includes done/skipped sessions — the engine reads `status` itself. */
  sessions: StudySession[];
  preferences: StudyPreferences;
  /** How much time the student says they have right now. */
  availableMinutes: number;
  today: ISODate;
  /**
   * The free-text ask, already parsed into levers by `parsePlanRequest`.
   * Optional: every existing caller (Home, the session flow) leaves it out
   * and gets exactly the plan it got before.
   */
  request?: PlanRequest | null;
};

export type SuggestedTask = {
  id: string;
  topicId: string;
  examId: string;
  title: string;
  durationMinutes: number;
  /** One line on why this made the cut — shown under the task in the UI. */
  rationale: string;
};

export type StudyPlanSuggestion = {
  id: string;
  /** The reactive opening line — e.g. "Bastano. Ecco cosa darei priorità." */
  reply: string;
  tasks: SuggestedTask[];
  totalMinutes: number;
  /** Short, data-specific notes on what went into this particular plan. */
  consideredFactors: string[];
};

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

/**
 * What `chatStream` resolves with — `content` plus, when the model chose
 * to use one of her two tools this turn (server/lib/aurey/actions.ts), a
 * proposed action or a suggested screen. Never both content-as-action and
 * a fabricated write: `action` is only ever a *proposal*, resolved and
 * executed client-side after the student taps "Conferma" (see
 * features/aurey/aurey-actions.ts).
 */
export type AureyChatReply = ChatMessage & {
  action?: AureyActionArgs;
  suggestedRoute?: AureySuggestedRoute;
};

export type QuizQuestion = {
  id: string;
  topicId: string;
  prompt: string;
  choices: string[];
  correctChoiceIndex: number;
};

// Moved to `@/types`: a saved Material embeds it. Re-exported for existing imports.
export type { MaterialAnalysis } from '@/types';

export interface AIService {
  /** The only method the MVP implements — deterministic and local today. */
  generateStudyPlan(context: StudyPlanContext): Promise<StudyPlanSuggestion>;

  /** Free-form Q&A with the study assistant. Reserved for a later phase. */
  chat(messages: ChatMessage[], context?: Partial<StudyPlanContext>): Promise<ChatMessage>;

  /**
   * Aurey's real transport: same free-form Q&A as `chat`, but streamed
   * token by token via `onToken` and cancellable via `signal` — what
   * `features/aurey/aurey-service.ts` calls. Takes Aurey's own minimal
   * `AureyContext` rather than `StudyPlanContext`: by the time a caller has
   * one of these, the context is already reduced to just what the model
   * needs, not the raw exams/topics arrays `chat` accepts today.
   */
  chatStream(
    messages: ChatMessage[],
    context: AureyContext | undefined,
    onToken: (token: string) => void,
    signal?: AbortSignal,
  ): Promise<AureyChatReply>;

  /** Practice questions for one topic. Backs the existing `/quiz` placeholder. */
  generateQuiz(topic: Topic, questionCount: number): Promise<QuizQuestion[]>;

  /** Turns pasted/uploaded material into topics and a difficulty estimate.
   * Backs the existing `/materials` placeholder. */
  analyzeMaterial(material: { text: string; topicId?: string }): Promise<MaterialAnalysis>;
}

let instance: AIService | null = null;

/**
 * The one place the rest of the app is allowed to ask for an AIService.
 * This now points at `RemoteAIService` — App → backend → provider — the
 * architecture this interface existed for since Fase 9. Swapping providers
 * again later (or reverting to `LocalAIService` for offline-only builds)
 * means changing this function's body — nothing else — because every
 * caller already depends only on the `AIService` interface above.
 */
export function getAIService(): AIService {
  if (!instance) {
    instance = new RemoteAIService();
  }
  return instance;
}
