import { describeRequest } from '@/services/plan-request';
import type { AureyContext } from '@/features/aurey/aurey.types';
import type {
  AIService,
  AureyChatReply,
  ChatMessage,
  MaterialAnalysis,
  QuizQuestion,
  StudyPlanContext,
  StudyPlanSuggestion,
  SuggestedTask,
} from '@/services/AIService';
import {
  buildDeterministicPlan,
  buildLocalConsideredFactors,
  buildLocalReply,
  buildLocalRationale,
  localTaskTitle,
} from '@/services/deterministic-plan';

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

/**
 * Fully local, fully deterministic implementation of `AIService` — no
 * network call, no model, no randomness. Same inputs always produce the
 * same plan, and every number traces back to real stored data. This is
 * also `RemoteAIService`'s fallback for `generateStudyPlan` when the
 * backend can't be reached, so the "cosa devo fare?" card never breaks
 * just because the network did.
 *
 * `chat`, `generateQuiz` and `analyzeMaterial` need real language
 * understanding with no honest local substitute, so they say so plainly
 * rather than pretending to work.
 */
export class LocalAIService implements AIService {
  async generateStudyPlan(context: StudyPlanContext): Promise<StudyPlanSuggestion> {
    const core = buildDeterministicPlan(context);

    if (!core.focusExam) {
      return {
        id: nextId('piano'),
        reply: 'Aggiungi un esame per iniziare: da lì costruisco il piano.',
        tasks: [],
        totalMinutes: 0,
        consideredFactors: [],
      };
    }

    const examTopics = context.topics.filter((topic) => topic.examId === core.focusExam!.id);
    const skippedTopicIds = new Set(core.tasks.filter((t) => t.wasSkippedBefore).map((t) => t.topicId));

    const tasks: SuggestedTask[] = core.tasks.map((task, index) => ({
      id: nextId('task'),
      topicId: task.topicId,
      examId: task.examId,
      title: localTaskTitle(index, task.topicTitle),
      durationMinutes: task.durationMinutes,
      rationale: buildLocalRationale(task, core.focusExam!.name, index),
    }));

    return {
      id: nextId('piano'),
      reply: buildLocalReply(core.availableMinutes, core.coveredAllRemaining, core.totalMinutes),
      tasks,
      totalMinutes: core.totalMinutes,
      consideredFactors: [
        ...buildLocalConsideredFactors(
          core.focusExam,
          examTopics,
          context.deadlines,
          skippedTopicIds,
          context.preferences.dailyMinutes,
          context.today,
        ),
        ...describeRequest(context.request ?? null),
      ],
    };
  }

  async chat(): Promise<ChatMessage> {
    throw new Error('Assistente non disponibile senza connessione al backend AI.');
  }

  async chatStream(
    _messages: ChatMessage[],
    _context: AureyContext | undefined,
    _onToken: (token: string) => void,
    _signal?: AbortSignal,
  ): Promise<AureyChatReply> {
    throw new Error('Assistente non disponibile senza connessione al backend AI.');
  }

  async generateQuiz(): Promise<QuizQuestion[]> {
    throw new Error('Generazione quiz non disponibile senza connessione al backend AI.');
  }

  async analyzeMaterial(): Promise<MaterialAnalysis> {
    throw new Error('Analisi materiale non disponibile senza connessione al backend AI.');
  }
}
