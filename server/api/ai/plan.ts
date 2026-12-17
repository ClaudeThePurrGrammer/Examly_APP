import type { VercelRequest, VercelResponse } from '@vercel/node';

import { allowAIRequest, boundedText, requireOpenRouterKey, sendAIError } from '../../lib/ai-guard';
import { withCORS } from '../../lib/cors';
import { generateText, parseJSONResponse } from '../../lib/openrouter';
import { clampNum } from '../../lib/validation';

/**
 * POST /api/ai/plan
 *
 * The client has ALREADY decided which topics and how many minutes each
 * gets — that math is local and deterministic on purpose (see
 * `src/services/deterministic-plan.ts`). This endpoint only writes the
 * prose around that already-made decision: the reactive opening line, a
 * one-line reason per task, and a short "what I considered" list. The
 * model never chooses numbers here, and the client re-sums/validates
 * everything it gets back rather than trusting it blindly.
 */

type PlanTaskBrief = {
  index: number;
  topicTitle: string;
  durationMinutes: number;
  masteryPercent: number;
  wasSkippedBefore: boolean;
};

type PlanRequestBody = {
  examName: string;
  daysLeft: number;
  availableMinutes: number;
  tasks: PlanTaskBrief[];
  remainingTopicsCount: number;
  coveredAllRemaining: boolean;
};

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    taskRationales: { type: 'ARRAY', items: { type: 'STRING' } },
    consideredFactors: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['reply', 'taskRationales', 'consideredFactors'],
};

async function handler(req: VercelRequest, res: VercelResponse) {
  const body = req.body as Partial<PlanRequestBody> | undefined;

  const examName = boundedText(body?.examName, 200);
  const daysLeft = clampNum(body?.daysLeft, -3650, 3650);
  const availableMinutes = clampNum(body?.availableMinutes, 0, 1440);
  const remainingTopicsCount = clampNum(body?.remainingTopicsCount, 0, 1000);

  // Il piano reale ha al massimo quattro attivita': accettarne un numero
  // illimitato lasciava al corpo della richiesta decidere il costo.
  const tasks = Array.isArray(body?.tasks) ? body.tasks.slice(0, 8) : null;
  const taskLines = tasks?.map((task, i) => {
    const duration = clampNum(task?.durationMinutes, 0, 600);
    const mastery = clampNum(task?.masteryPercent, 0, 100);
    if (duration === null || mastery === null) return null;
    return `${(clampNum(task.index, 0, 50) ?? i) + 1}. "${String(task.topicTitle ?? '').slice(0, 200)}" — ${duration} min, preparazione ${mastery}%${
      task.wasSkippedBefore === true ? ', sessione precedente saltata' : ''
    }`;
  });

  // Validate first: a malformed request (null task, NaN, ...) must be a 400 that costs no quota.
  if (!examName || daysLeft === null || availableMinutes === null || remainingTopicsCount === null || !tasks || !taskLines || taskLines.includes(null)) {
    res.status(400).json({ error: 'Richiesta non valida.' });
    return;
  }

  const apiKey = requireOpenRouterKey(req, res); // 401 already sent when null
  if (!apiKey) return;
  // Nessuna chiamata al modello prima di aver superato il limite.
  if (!(await allowAIRequest(req, res))) return; // 401/429 already sent

  const prompt = `Uno studente universitario ha l'esame di "${examName}" tra ${daysLeft} giorni e ha ${availableMinutes} minuti disponibili ora.
Il piano di studio per oggi (già deciso, non modificarlo, non cambiare i minuti) è:
${taskLines.join('\n')}

Argomenti dell'esame ancora da consolidare in totale: ${remainingTopicsCount}. Il piano di oggi ${
    body?.coveredAllRemaining ? 'copre' : 'non copre'
  } tutti questi argomenti.

Scrivi, in italiano:
1. "reply": una riga che reagisce al tempo disponibile (es. "Bastano. Ecco cosa darei priorità." se il tempo basta bene; onesta se è poco, stretto o abbondante).
2. "taskRationales": esattamente ${tasks.length} righe, una per attività elencata sopra, IN ORDINE, che spiegano perché conta ora (usa mastery, avvicinarsi all'esame, o sessione saltata quando rilevante).
3. "consideredFactors": 2-4 righe brevi su cosa hai considerato per questo piano.

Non inventare esami, argomenti o numeri diversi da quelli forniti.`;

  try {
    const text = await generateText({
      apiKey,
      purpose: 'service',
      systemInstruction:
        'Sei la voce di Examly, un\'app di produttività universitaria italiana. Scrivi sempre in italiano, breve, concreto, mai come un chatbot generico.',
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      maxOutputTokens: 2048,
      signal: AbortSignal.timeout(50_000),
    });

    const parsed = parseJSONResponse<{
      reply: string;
      taskRationales: string[];
      consideredFactors: string[];
    }>(text);

    res.status(200).json({
      reply: typeof parsed.reply === 'string' ? parsed.reply : '',
      taskRationales: Array.isArray(parsed.taskRationales) ? parsed.taskRationales : [],
      consideredFactors: Array.isArray(parsed.consideredFactors) ? parsed.consideredFactors : [],
    });
  } catch (error) {
    // L'errore grezzo del provider resta nei log del server, non nella risposta.
    sendAIError(res, error, 'plan');
  }
}

export default withCORS(handler);
