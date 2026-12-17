import type { VercelRequest, VercelResponse } from '@vercel/node';

import { allowAIRequest, boundedText, requireOpenRouterKey, sendAIError } from '../../lib/ai-guard';
import { withCORS } from '../../lib/cors';
import { generateText, parseJSONResponse } from '../../lib/openrouter';
import {
  SERVICE_MAX_CANDIDATES,
  SERVICE_MAX_TASKS,
  SERVICE_MIN_TASK_MINUTES,
  checkServicePlan,
  type ServicePlanCandidate,
} from '../../lib/service-plan';
import { clampNum } from '../../lib/validation';

/**
 * POST /api/ai/plan-build — «AI di servizio» for today's study plan.
 *
 * Unlike /api/ai/plan (which only writes the prose around a plan the app already computed), here the
 * model chooses which topics to study and for how many minutes. The code still sets the limits: the
 * topics are the app's own, at most four activities, none under ten minutes, never more than the
 * time available. A plan that breaks any rule is refused with 422 `ai_plan_invalid`, and the app
 * then uses its deterministic plan, so a wrong answer costs one request, never a wrong plan.
 */

type Body = {
  examName: unknown;
  daysLeft: unknown;
  availableMinutes: unknown;
  /** What the student asked for, already read by the app ("più sugli argomenti deboli", …). */
  requestNotes: unknown;
  topics: unknown;
};

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          topicId: { type: 'string' },
          minutes: { type: 'integer' },
          rationale: { type: 'string' },
        },
        required: ['topicId', 'minutes', 'rationale'],
      },
    },
    consideredFactors: { type: 'array', items: { type: 'string' } },
  },
  required: ['reply', 'tasks', 'consideredFactors'],
};

function readCandidates(value: unknown): ServicePlanCandidate[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const candidates: ServicePlanCandidate[] = [];
  for (const item of value.slice(0, SERVICE_MAX_CANDIDATES)) {
    const topic = item as Record<string, unknown> | null;
    const id = boundedText(topic?.id, 100);
    const title = boundedText(topic?.title, 200);
    const masteryPercent = clampNum(topic?.masteryPercent, 0, 100);
    const weight = clampNum(topic?.weight, 0, 100);
    if (!id || !title || masteryPercent === null || weight === null) return null;
    candidates.push({
      id,
      title,
      masteryPercent,
      weight,
      wasSkippedBefore: topic?.wasSkippedBefore === true,
    });
  }
  return candidates;
}

async function handler(req: VercelRequest, res: VercelResponse) {
  const body = (req.body ?? {}) as Partial<Body>;
  const examName = boundedText(body.examName, 200);
  const daysLeft = clampNum(body.daysLeft, -3650, 3650);
  const availableMinutes = clampNum(body.availableMinutes, 0, 1440);
  const requestNotes = Array.isArray(body.requestNotes)
    ? body.requestNotes
        .map((line) => boundedText(line, 200))
        .filter((line): line is string => line !== null)
        .slice(0, 6)
    : [];
  const candidates = readCandidates(body.topics);

  // Validate first: a malformed request is a 400 that costs the student no request.
  if (!examName || daysLeft === null || availableMinutes === null || !candidates) {
    res.status(400).json({ error: 'Richiesta non valida.' });
    return;
  }
  const budget = Math.floor(availableMinutes);
  if (budget < SERVICE_MIN_TASK_MINUTES) {
    res.status(400).json({ error: `Servono almeno ${SERVICE_MIN_TASK_MINUTES} minuti per un piano.` });
    return;
  }

  const apiKey = requireOpenRouterKey(req, res); // 401 already sent when null
  if (!apiKey) return;
  if (!(await allowAIRequest(req, res))) return; // 401/429 already sent

  const topicLines = candidates.map(
    (topic) =>
      `- id "${topic.id}": "${topic.title}" — preparazione ${topic.masteryPercent}%, peso ${topic.weight}${
        topic.wasSkippedBefore ? ', sessione precedente saltata' : ''
      }`,
  );

  const prompt = `Uno studente universitario prepara l'esame di "${examName}", tra ${daysLeft} giorni. Oggi ha ${budget} minuti.
Argomenti dell'esame (usa solo questi id):
${topicLines.join('\n')}
${requestNotes.length > 0 ? `\nLo studente ha chiesto: ${requestNotes.join(' · ')}.\n` : ''}
Decidi il piano di oggi:
- da 1 a ${SERVICE_MAX_TASKS} attività, ognuna su un argomento diverso, usando gli id esatti qui sopra;
- ogni attività dura almeno ${SERVICE_MIN_TASK_MINUTES} minuti (numero intero);
- la somma dei minuti non supera ${budget};
- dai priorità a ciò che serve di più per l'esame (preparazione bassa, peso alto, sessioni saltate, giorni rimasti) e rispetta la richiesta dello studente.

Rispondi in italiano con:
- "reply": una riga che reagisce al tempo disponibile;
- "tasks": le attività in ordine, ognuna con "topicId", "minutes" e "rationale" (una riga sul perché ora);
- "consideredFactors": 2-4 righe brevi su cosa hai considerato.`;

  try {
    const text = await generateText({
      apiKey,
      purpose: 'service',
      systemInstruction:
        "Sei il pianificatore di Examly, un'app di studio universitaria italiana. Rispetti sempre i vincoli numerici che ti vengono dati e scrivi in italiano, breve e concreto.",
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.2,
      maxOutputTokens: 2048,
      signal: AbortSignal.timeout(50_000),
    });

    const check = checkServicePlan(parseJSONResponse<unknown>(text), candidates, budget);
    if (!check.ok) {
      // The reason stays in the log; the app only needs to know it should use its own plan.
      console.warn('[ai] plan-build: piano del modello rifiutato:', check.reason);
      res.status(422).json({ error: 'Il piano proposto non rispettava i vincoli.', code: 'ai_plan_invalid' });
      return;
    }
    res.status(200).json(check.plan);
  } catch (error) {
    sendAIError(res, error, 'plan-build');
  }
}

export default withCORS(handler);
