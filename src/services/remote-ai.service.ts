import { describeRequest } from '@/services/plan-request';
import { fetch as expoFetch } from 'expo/fetch';

import { streamAureyMockReply } from '@/features/aurey/aurey-mock';
import type { AureyActionArgs, AureyContext, AureySuggestedRoute } from '@/features/aurey/aurey.types';
import { MATERIALS_CONSENT_MESSAGE, hasMaterialsConsent } from '@/features/openrouter/ai-consent';
import { AI_CACHE_TTL, getCachedAIResult, setCachedAIResult } from '@/services/ai-cache.service';
import { AiAuthError, fetchWithAuth } from '@/services/ai-auth';
import { getAIBackendBaseUrl } from '@/services/ai-config';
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
  pickFocusExam,
} from '@/services/deterministic-plan';
import { getInstallId } from '@/services/install-id';
import { LocalAIService } from '@/services/local-ai.service';
import { checkServicePlan, toServiceCandidates } from '@/services/service-plan';
import { MIN_TASK_MINUTES } from '@/services/study-plan.service';
import { sortByPriority } from '@/services/topics.service';
import type { Topic } from '@/types';
import { daysUntil, fromISODate, toISODate } from '@/utils/date';
import { streamText } from '@/utils/text-stream';

/**
 * The real implementation: App → this service → Examly's own backend →
 * the AI provider. No provider API key ever touches this file, or any
 * other file under `src/` — the backend is the only thing that holds it.
 *
 * `generateStudyPlan` uses the «AI di servizio» first (decided 26/11/2026):
 * the model chooses *which* topics and *how many minutes* through
 * /api/ai/plan-build, and `checkServicePlan` holds it to the app's rules
 * (known topics, 10-minute minimum, at most four activities, never over
 * budget). When that fails, the plan falls back to the local deterministic
 * math (`deterministic-plan.ts`) with AI-written prose, and then to fully
 * local prose. Plans, quizzes and material analyses are cached on-device so
 * asking twice for the same thing doesn't cost the student twice.
 */

// Reasoning models think before answering: a chat reply can take well
// over 15s, so the client waits long enough not to abort a good answer.
const REQUEST_TIMEOUT_MS = 45_000;

/**
 * Short, stable fingerprint of a string, for cache keys that must change
 * whenever the text does. Not a cryptographic hash and doesn't need to be —
 * it only has to make two different inputs land on different keys (FNV-1a,
 * 32-bit).
 */
function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

/**
 * `externalSignal` lets a caller (Aurey's `sendMessage`) cancel the actual
 * request, not just its own downstream handling — aborting either signal
 * aborts the fetch.
 */
async function postJSON<T>(path: string, body: unknown, externalSignal?: AbortSignal): Promise<T> {
  const base = getAIBackendBaseUrl();
  if (!base) {
    throw new Error('Backend AI non configurato: imposta expo.extra.aiApiBaseUrl (vedi server/README.md).');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort);

  try {
    const response = await fetchWithAuth((auth) =>
      fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth },
        body: JSON.stringify(body),
        signal: controller.signal,
      }),
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Backend AI (${response.status}): ${detail || response.statusText}`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

// --- generateStudyPlan: local math, AI-written prose, local prose as fallback ---

type PlanTaskBrief = {
  index: number;
  topicTitle: string;
  durationMinutes: number;
  masteryPercent: number;
  wasSkippedBefore: boolean;
};

type PlanTextResponse = {
  reply: string;
  taskRationales: string[];
  consideredFactors: string[];
};

const localFallback = new LocalAIService();

export class RemoteAIService implements AIService {
  async generateStudyPlan(context: StudyPlanContext): Promise<StudyPlanSuggestion> {
    const core = buildDeterministicPlan(context);
    let counter = 0;
    const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

    if (!core.focusExam) {
      return localFallback.generateStudyPlan(context);
    }

    // «AI di servizio»: the model chooses topics and minutes, the code checks them. Any failure
    // (no key, quota, a plan that breaks a rule) falls through to the deterministic plan below.
    const servicePlan = await this.buildServicePlan(context, core.focusExam, core.availableMinutes, nextId);
    if (servicePlan) return servicePlan;

    // `context.today` belongs in the key: the prose the model writes cites
    // how many days are left, so a plan generated in the evening must not be
    // replayed after midnight with a day count that is no longer true.
    // `core.availableMinutes`, not the caller's: a free-text request can
    // override the budget, and two different budgets must not share a key.
    const cacheKey = `plan:${context.today}:${core.focusExam.id}:${core.availableMinutes}:${core.tasks
      .map((t) => `${t.topicId}=${t.masteryBefore}${t.wasSkippedBefore ? '!' : ''}`)
      .join(',')}`;

    const cached = await getCachedAIResult<StudyPlanSuggestion>(cacheKey);
    if (cached) return cached;

    const taskBriefs: PlanTaskBrief[] = core.tasks.map((task, index) => ({
      index,
      topicTitle: task.topicTitle,
      durationMinutes: task.durationMinutes,
      masteryPercent: Math.round((task.masteryBefore / 4) * 100),
      wasSkippedBefore: task.wasSkippedBefore,
    }));

    try {
      const text = await postJSON<PlanTextResponse>('/api/ai/plan', {
        examName: core.focusExam.name,
        daysLeft: daysUntil(core.focusExam.date, fromISODate(context.today) ?? new Date()),
        availableMinutes: core.availableMinutes,
        tasks: taskBriefs,
        remainingTopicsCount: core.remainingTopicsCount,
        coveredAllRemaining: core.coveredAllRemaining,
      });

      const tasks: SuggestedTask[] = core.tasks.map((task, index) => ({
        id: nextId('task'),
        topicId: task.topicId,
        examId: task.examId,
        title: localTaskTitle(index, task.topicTitle),
        durationMinutes: task.durationMinutes,
        rationale: text.taskRationales[index] ?? buildLocalRationale(task, core.focusExam!.name, index),
      }));

      const suggestion: StudyPlanSuggestion = {
        id: nextId('piano'),
        reply:
          text.reply || buildLocalReply(core.availableMinutes, core.coveredAllRemaining, core.totalMinutes),
        tasks,
        totalMinutes: core.totalMinutes,
        // The request line is appended whoever wrote the rest: it states
        // what the student asked for, which is a fact about the input, not
        // something the model should be paraphrasing.
        consideredFactors: [
          ...(text.consideredFactors?.length > 0
            ? text.consideredFactors
            : buildLocalConsideredFactors(
                core.focusExam,
                context.topics.filter((t) => t.examId === core.focusExam!.id),
                context.deadlines,
                new Set(core.tasks.filter((t) => t.wasSkippedBefore).map((t) => t.topicId)),
                context.preferences.dailyMinutes,
                context.today,
              )),
          ...describeRequest(context.request ?? null),
        ],
      };

      await setCachedAIResult(cacheKey, suggestion, AI_CACHE_TTL.plan);
      return suggestion;
    } catch {
      // The plan itself (which topics, how long) is never at risk — only
      // the wording would have come from the model. Fall back to it.
      return localFallback.generateStudyPlan(context);
    }
  }

  /**
   * Asks POST /api/ai/plan-build for today's plan and keeps it only if it passes
   * `checkServicePlan`. Returns null whenever the deterministic plan should be used instead.
   */
  private async buildServicePlan(
    context: StudyPlanContext,
    focusExam: NonNullable<ReturnType<typeof buildDeterministicPlan>['focusExam']>,
    availableMinutes: number,
    nextId: (prefix: string) => string,
  ): Promise<StudyPlanSuggestion | null> {
    if (availableMinutes < MIN_TASK_MINUTES) return null;

    // Same eligible topics as the deterministic plan: the exam's, minus what the student excluded
    // (all of them again if the exclusions would leave nothing).
    const excluded = new Set(context.request?.excludedTopicIds ?? []);
    const examTopics = context.topics.filter((topic) => topic.examId === focusExam.id);
    const eligible = examTopics.filter((topic) => !excluded.has(topic.id));
    const topics = eligible.length > 0 ? eligible : examTopics;
    if (topics.length === 0) return null;

    const skipped = new Set(
      context.sessions.filter((session) => session.status === 'skipped').map((session) => session.topicId),
    );
    const candidates = toServiceCandidates(topics, skipped);
    const requestNotes = context.request?.understood ?? [];
    const cacheKey = `plan-ai:${context.today}:${focusExam.id}:${availableMinutes}:${stableHash(
      JSON.stringify([candidates, requestNotes]),
    )}`;
    const cached = await getCachedAIResult<StudyPlanSuggestion>(cacheKey);
    if (cached) return cached;

    let plan;
    try {
      const raw = await postJSON<unknown>('/api/ai/plan-build', {
        examName: focusExam.name,
        daysLeft: daysUntil(focusExam.date, fromISODate(context.today) ?? new Date()),
        availableMinutes,
        requestNotes,
        topics: candidates,
      });
      plan = checkServicePlan(raw, candidates, availableMinutes);
    } catch {
      return null;
    }
    if (!plan) return null;

    const byId = new Map(topics.map((topic) => [topic.id, topic]));
    const tasks: SuggestedTask[] = plan.tasks.map((task, index) => {
      const topic = byId.get(task.topicId)!;
      return {
        id: nextId('task'),
        topicId: topic.id,
        examId: focusExam.id,
        title: localTaskTitle(index, topic.title),
        durationMinutes: task.minutes,
        rationale: task.rationale || `Argomento di ${focusExam.name} da consolidare.`,
      };
    });
    const totalMinutes = tasks.reduce((sum, task) => sum + task.durationMinutes, 0);
    const coveredAll = topics
      .filter((topic) => topic.mastery < 4)
      .every((topic) => plan.tasks.some((t) => t.topicId === topic.id));

    const suggestion: StudyPlanSuggestion = {
      id: nextId('piano'),
      reply: plan.reply || buildLocalReply(availableMinutes, coveredAll, totalMinutes),
      tasks,
      totalMinutes,
      consideredFactors: [...plan.consideredFactors, ...describeRequest(context.request ?? null)],
    };
    await setCachedAIResult(cacheKey, suggestion, AI_CACHE_TTL.plan);
    return suggestion;
  }

  async chat(messages: ChatMessage[], context?: Partial<StudyPlanContext>): Promise<ChatMessage> {
    return postJSON<ChatMessage>('/api/ai/chat', {
      messages,
      brief: buildChatBrief(context),
    });
  }

  async chatStream(
    messages: ChatMessage[],
    context: AureyContext | undefined,
    onToken: (token: string) => void,
    signal?: AbortSignal,
  ): Promise<AureyChatReply> {
    // Not "unreachable" — genuinely not configured yet (no deploy, no URL
    // set). Say so plainly instead of trying a request that can only fail.
    const base = getAIBackendBaseUrl();
    if (!base) {
      const content = await streamAureyMockReply(onToken, signal);
      return { role: 'assistant', content };
    }

    const installId = await getInstallId();
    const requestBody = {
      messages,
      context: context ?? null,
      mode: 'study' as const,
      installId,
    };

    let receivedAnyToken = false;
    const trackedOnToken = (token: string) => {
      receivedAnyToken = true;
      onToken(token);
    };

    try {
      return await streamAureyChat(base, requestBody, trackedOnToken, signal);
    } catch (error) {
      // A cancellation should never "fall back" into a second request.
      if (signal?.aborted) throw error;
      // 401/429 would repeat identically (and burn another request of the quota).
      if (error instanceof AiAuthError) throw error;
      // Streaming had already started delivering real content — don't
      // discard it and start over, that would duplicate what's on screen.
      if (receivedAnyToken) throw error;

      // expo/fetch streaming isn't reliable on every device — fall back to
      // one buffered response from the same endpoint, then reveal it the
      // same way the old non-streaming path did.
      const reply = await nonStreamAureyChat(base, requestBody, signal);
      const content = await streamText(reply.content, onToken, signal);
      return { role: 'assistant', content, action: reply.action, suggestedRoute: reply.suggestedRoute };
    }
  }

  async generateQuiz(topic: Topic, questionCount: number): Promise<QuizQuestion[]> {
    // The title is what the server actually generates questions from, so it
    // has to be part of the key: renaming a topic used to keep serving the
    // old subject's questions for a day.
    const cacheKey = `quiz:${topic.id}:${stableHash(topic.title)}:${topic.mastery}:${questionCount}`;
    const cached = await getCachedAIResult<QuizQuestion[]>(cacheKey);
    if (cached) return cached;

    const raw = await postJSON<{ prompt: string; choices: string[]; correctChoiceIndex: number }[]>(
      '/api/ai/quiz',
      {
        topicTitle: topic.title,
        masteryPercent: Math.round((topic.mastery / 4) * 100),
        questionCount,
      },
    );

    let counter = 0;
    const questions: QuizQuestion[] = raw.map((item) => ({
      id: `quiz-${Date.now().toString(36)}-${counter++}`,
      topicId: topic.id,
      prompt: item.prompt,
      choices: item.choices,
      correctChoiceIndex: item.correctChoiceIndex,
    }));

    await setCachedAIResult(cacheKey, questions, AI_CACHE_TTL.quiz);
    return questions;
  }

  async analyzeMaterial(material: { text: string; topicId?: string }): Promise<MaterialAnalysis> {
    // Hashing the whole text, not its length plus first 120 characters:
    // a correction in the middle of a chapter left both of those unchanged
    // and served the analysis of the previous version.
    // `v2`: entries cached before hold the server's 0–4 difficulty and must
    // not be read as 1–5.
    const cacheKey = `material-v2:${material.text.length}:${stableHash(material.text)}`;
    const cached = await getCachedAIResult<MaterialAnalysis>(cacheKey);
    if (cached) return cached;
    if (!(await hasMaterialsConsent())) throw new AiAuthError(MATERIALS_CONSENT_MESSAGE);

    const raw = await postJSON<
      Omit<MaterialAnalysis, 'estimatedDifficulty'> & { estimatedDifficulty: number }
    >('/api/ai/analyze-material', { text: material.text });
    // The server keeps answering 0–4 so builds already installed keep
    // working; the app and the database speak 1–5.
    const result: MaterialAnalysis = {
      ...raw,
      estimatedDifficulty: (Math.min(4, Math.max(0, Math.round(raw.estimatedDifficulty) || 0)) +
        1) as MaterialAnalysis['estimatedDifficulty'],
    };

    await setCachedAIResult(cacheKey, result, AI_CACHE_TTL.material);
    return result;
  }
}

/** A compact, privacy-minimal summary — only what the assistant needs to ground its answer. */
function buildChatBrief(context?: Partial<StudyPlanContext>) {
  if (!context?.exams || !context.topics) return undefined;

  const today = context.today ?? toISODate(new Date());
  const focusExam = pickFocusExam(context.exams, today);
  const sessions = context.sessions ?? [];

  const weakestTopics = focusExam
    ? sortByPriority(context.topics.filter((topic) => topic.examId === focusExam.id))
        .slice(0, 3)
        .map((topic) => ({ title: topic.title, masteryPercent: Math.round((topic.mastery / 4) * 100) }))
    : [];

  return {
    focusExam: focusExam
      ? {
          name: focusExam.name,
          daysLeft: daysUntil(focusExam.date, fromISODate(today) ?? new Date()),
        }
      : null,
    weakestTopics,
    skippedSessionsCount: sessions.filter((session) => session.status === 'skipped').length,
    dailyMinutesBudget: context.preferences?.dailyMinutes ?? null,
  };
}

// --- Aurey's own endpoint: /api/aurey/chat, streamed by default ------------
//
// Uses `expo/fetch` (not the global `fetch`) specifically for the streaming
// attempt: it's the WinterCG-compliant implementation Expo ships (Included
// in Expo Go, SDK 57) whose `response.body` is a real `ReadableStream` —
// the RN/Hermes built-in fetch historically can't stream a response body at
// all. The non-streaming fallback below deliberately uses the plain global
// `fetch` instead: it doesn't need streaming, and that's the path this
// falls back to precisely when something about the device's streaming
// support isn't working.

type AureyChatRequestBody = {
  messages: ChatMessage[];
  context: AureyContext | null;
  mode: 'study' | 'app';
  installId: string;
};

type AureySSEFrame =
  | { token: string }
  | { done: true }
  | { error: string }
  | { action: AureyActionArgs }
  | { route: AureySuggestedRoute };

type AureyStreamResult = { content: string; action?: AureyActionArgs; suggestedRoute?: AureySuggestedRoute };

async function readAureySSEStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onToken: (token: string) => void,
  signal?: AbortSignal,
): Promise<AureyStreamResult> {
  const decoder = new TextDecoder();
  let buffer = '';
  let assembled = '';
  let action: AureyActionArgs | undefined;
  let suggestedRoute: AureySuggestedRoute | undefined;

  while (true) {
    if (signal?.aborted) break;

    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? ''; // the last, possibly-incomplete line stays buffered

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;

      const payload = trimmed.slice('data:'.length).trim();
      if (!payload) continue;

      let frame: AureySSEFrame;
      try {
        frame = JSON.parse(payload) as AureySSEFrame;
      } catch {
        continue; // a malformed frame is skipped, not fatal
      }

      if ('token' in frame) {
        assembled += frame.token;
        onToken(frame.token);
      } else if ('action' in frame) {
        action = frame.action;
      } else if ('route' in frame) {
        suggestedRoute = frame.route;
      } else if ('error' in frame) {
        // The backend's own Italian message, chosen for the student (server/lib/ai-guard.ts).
        throw new AiAuthError(frame.error);
      } else if ('done' in frame) {
        return { content: assembled, action, suggestedRoute };
      }
    }
  }

  return { content: assembled, action, suggestedRoute };
}

async function streamAureyChat(
  base: string,
  body: AureyChatRequestBody,
  onToken: (token: string) => void,
  signal?: AbortSignal,
): Promise<AureyChatReply> {
  const response = (await fetchWithAuth(
    (auth) =>
      expoFetch(`${base}/api/aurey/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth },
        body: JSON.stringify(body),
        signal,
      }) as unknown as Promise<Response>,
  )) as unknown as Awaited<ReturnType<typeof expoFetch>>;

  if (!response.ok || !response.body) {
    throw new Error(`Aurey backend (${response.status}): ${response.statusText}`);
  }

  const reader = response.body.getReader();
  try {
    const result = await readAureySSEStream(reader, onToken, signal);
    if (!result.content && !result.action) throw new Error('Aurey: streaming terminato senza contenuto.');
    return {
      role: 'assistant',
      content: result.content,
      action: result.action,
      suggestedRoute: result.suggestedRoute,
    };
  } finally {
    reader.releaseLock();
  }
}

async function nonStreamAureyChat(
  base: string,
  body: AureyChatRequestBody,
  signal?: AbortSignal,
): Promise<AureyChatReply> {
  const response = await fetchWithAuth((auth) =>
    fetch(`${base}/api/aurey/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ ...body, stream: false }),
      signal,
    }),
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Aurey backend (${response.status}): ${detail || response.statusText}`);
  }

  return (await response.json()) as AureyChatReply;
}
