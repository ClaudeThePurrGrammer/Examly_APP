import type { VercelRequest, VercelResponse } from '@vercel/node';

import { allowAIRequest, boundedText, requireOpenRouterKey, sendAIError } from '../../lib/ai-guard';
import { withCORS } from '../../lib/cors';
import { generateText, parseJSONResponse } from '../../lib/openrouter';
import { clampNum } from '../../lib/validation';

/**
 * POST /api/ai/quiz
 *
 * Writing good multiple-choice questions needs real subject knowledge, so
 * unlike the plan endpoint this one is fully AI-driven — the model decides
 * the questions, not just the prose. The response is still validated
 * defensively before it reaches the client: a hallucinated or malformed
 * question (wrong choice count, out-of-range answer index) is dropped
 * rather than shown to the student.
 */

const RESPONSE_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      prompt: { type: 'STRING' },
      choices: { type: 'ARRAY', items: { type: 'STRING' } },
      correctChoiceIndex: { type: 'INTEGER' },
    },
    required: ['prompt', 'choices', 'correctChoiceIndex'],
  },
};

type RawQuestion = { prompt: string; choices: string[]; correctChoiceIndex: number };

async function handler(req: VercelRequest, res: VercelResponse) {
  const { topicTitle, masteryPercent, questionCount } = (req.body ?? {}) as {
    topicTitle?: string;
    masteryPercent?: number;
    questionCount?: number;
  };

  // Un titolo di argomento e' una riga, non un capitolo: senza tetto era
  // il modo piu' semplice per far costruire un prompt lunghissimo.
  const title = boundedText(topicTitle, 200);
  if (!title) {
    res.status(400).json({ error: 'Richiesta non valida: manca il titolo dell\'argomento.' });
    return;
  }

  const apiKey = requireOpenRouterKey(req, res); // 401 already sent when null
  if (!apiKey) return;
  // Nessuna chiamata al modello prima di aver superato il limite.
  if (!(await allowAIRequest(req, res))) return; // 401/429 already sent

  // A non-numeric value would otherwise reach the prompt as "NaN" (or free text).
  const count = Math.round(clampNum(questionCount, 1, 10) ?? 5);
  const mastery = Math.round(clampNum(masteryPercent, 0, 100) ?? 0);

  const prompt = `Genera esattamente ${count} domande a risposta multipla, in italiano, sull'argomento universitario "${title}".
Lo studente ha una preparazione stimata del ${mastery}% su questo argomento: se è bassa privilegia i fondamenti, se è alta rendi almeno metà delle domande più impegnative.
Ogni domanda ha esattamente 4 opzioni, di cui una sola corretta e chiaramente distinguibile dalle altre. "correctChoiceIndex" è l'indice (0-3) dell'opzione corretta in "choices".
Le domande devono essere tecnicamente accurate e senza ambiguità.`;

  try {
    const text = await generateText({
      apiKey,
      purpose: 'service',
      systemInstruction:
        'Sei un assistente didattico che scrive domande a quiz accurate e chiare per studenti universitari italiani.',
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      maxOutputTokens: 4096,
      signal: AbortSignal.timeout(50_000),
    });

    const parsed = parseJSONResponse<RawQuestion[]>(text);

    const valid = (Array.isArray(parsed) ? parsed : []).filter(
      (question) =>
        typeof question.prompt === 'string' &&
        question.prompt.trim().length > 0 &&
        Array.isArray(question.choices) &&
        question.choices.length >= 2 &&
        Number.isInteger(question.correctChoiceIndex) &&
        question.correctChoiceIndex >= 0 &&
        question.correctChoiceIndex < question.choices.length,
    );

    if (valid.length === 0) {
      res.status(502).json({ error: 'Il modello non ha restituito domande valide. Riprova.' });
      return;
    }

    res.status(200).json(valid);
  } catch (error) {
    // L'errore grezzo del provider resta nei log del server, non nella risposta.
    sendAIError(res, error, 'quiz');
  }
}

export default withCORS(handler);
