import type { VercelRequest, VercelResponse } from '@vercel/node';

import { allowAIRequest, requireOpenRouterKey, sendAIError } from '../../lib/ai-guard';
import { withCORS } from '../../lib/cors';
import { generateText, parseJSONResponse } from '../../lib/openrouter';

/**
 * POST /api/ai/analyze-material
 *
 * Scoped to pasted text on purpose (Fase 10 allows a clear, modular
 * fallback when full document analysis is too costly for the chosen free
 * tier). Plain text is a single text-generation call on a free OpenRouter
 * model, whereas OCR/PDF/image analysis would need a multimodal call and a
 * client-side file picker, a bigger feature this endpoint deliberately
 * leaves for later without breaking what already works.
 */

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    suggestedTopics: { type: 'ARRAY', items: { type: 'STRING' } },
    estimatedDifficulty: { type: 'INTEGER' },
  },
  required: ['summary', 'suggestedTopics', 'estimatedDifficulty'],
};

// Keeps the request cheap and inside a flash model's comfortable context window.
const MAX_CHARS = 20_000;

async function handler(req: VercelRequest, res: VercelResponse) {
  const { text } = (req.body ?? {}) as { text?: string };

  if (typeof text !== 'string' || text.trim().length < 20) {
    res.status(400).json({ error: 'Incolla almeno qualche riga di materiale da analizzare.' });
    return;
  }

  const apiKey = requireOpenRouterKey(req, res); // 401 already sent when null
  if (!apiKey) return;
  // Nessuna chiamata al modello prima di aver superato il limite.
  if (!(await allowAIRequest(req, res))) return; // 401/429 already sent

  const trimmed = text.slice(0, MAX_CHARS);

  const prompt = `Analizza questo materiale di studio (appunti, slide o estratto) e rispondi in italiano:
1. "summary": un riassunto in 3-5 frasi.
2. "suggestedTopics": 3-6 argomenti/concetti chiave distinti trattati nel testo, come titoli brevi (non frasi complete).
3. "estimatedDifficulty": un intero da 0 a 4 (0 = introduttivo/facile, 4 = molto avanzato/denso).

Materiale:
"""
${trimmed}
"""`;

  try {
    const responseText = await generateText({
      apiKey,
      systemInstruction:
        'Sei un assistente che analizza materiale di studio universitario e ne estrae struttura e argomenti chiave.',
      prompt,
      responseSchema: RESPONSE_SCHEMA,
      maxOutputTokens: 3072,
      signal: AbortSignal.timeout(50_000),
    });

    const parsed = parseJSONResponse<{
      summary: string;
      suggestedTopics: string[];
      estimatedDifficulty: number;
    }>(responseText);

    res.status(200).json({
      summary: typeof parsed.summary === 'string' ? parsed.summary : '',
      suggestedTopics: Array.isArray(parsed.suggestedTopics) ? parsed.suggestedTopics : [],
      estimatedDifficulty: Math.min(4, Math.max(0, Math.round(parsed.estimatedDifficulty ?? 0))),
    });
  } catch (error) {
    // L'errore grezzo del provider resta nei log del server, non nella risposta.
    sendAIError(res, error, 'analyze-material');
  }
}

export default withCORS(handler);
