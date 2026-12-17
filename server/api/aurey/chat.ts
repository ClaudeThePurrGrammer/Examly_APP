import type { VercelRequest, VercelResponse } from '@vercel/node';

import { AUREY_TOOLS, interpretAureyToolCall } from '../../lib/aurey/actions';
import { logAureyMetric } from '../../lib/aurey/metrics';
import { AI_TIMEOUT_MS, MAX_HISTORY_MESSAGES, MAX_MESSAGE_LENGTH } from '../../lib/aurey/limits';
import { buildAureySystemPrompt, normalizePersonaContext, type AureyMode } from '../../lib/aurey/persona';
import { checkAureyRateLimit, usingDurableRateLimit, type AureyPlan } from '../../lib/aurey/rate-limit';
import { aiErrorResponse, authenticate, requireOpenRouterKey } from '../../lib/ai-guard';
import { identityOf, planOf } from '../../lib/auth';
import { filterChatMessages } from '../../lib/validation';
import { withCORS } from '../../lib/cors';
import { AIError, generateWithTools, streamText } from '../../lib/openrouter';

/**
 * POST /api/aurey/chat
 *
 * Aurey's real transport: same free-form Q&A as `/api/ai/chat`, but with
 * her own persona/rules/app-guide (server/lib/aurey/persona.ts), a per-
 * installId rate limit, and — by default — a streamed (SSE) response.
 * `/api/ai/chat` is left untouched; nothing else depends on this endpoint.
 *
 * Streams unless the body sets `stream: false`, which the client uses as
 * its fallback when `expo/fetch` streaming isn't reliable on a given
 * device (see src/services/remote-ai.service.ts). Both modes go through
 * the exact same validation, persona and rate-limit code — only how the
 * final model call (OpenRouter, with the student's own key) is made differs.
 */

type ChatMessage = { role: 'user' | 'assistant'; content: string };

type RequestBody = {
  messages?: ChatMessage[];
  context?: unknown;
  mode?: AureyMode;
  installId?: string;
  stream?: boolean;
};

function isValidMode(value: unknown): value is AureyMode {
  return value === 'study' || value === 'app';
}

function buildPrompt(messages: ChatMessage[]): string {
  const conversation = messages
    .map((message) => `${message.role === 'user' ? 'Studente' : 'Aurey'}: ${message.content}`)
    .join('\n');
  return `Conversazione finora:\n${conversation}\n\nRispondi come Aurey al messaggio più recente dello studente.`;
}

const OVERLOADED_MESSAGE = 'Aurey è molto richiesta in questo momento, riprova tra qualche secondo.';
const UNREACHABLE_MESSAGE = 'Aurey non è raggiungibile in questo momento. Riprova tra poco.';

async function handler(req: VercelRequest, res: VercelResponse) {
  const startedAt = Date.now();
  const body = (req.body ?? {}) as RequestBody;

  const messages = filterChatMessages(body.messages);

  // Auth first, before any validation work or streaming header: a 401 must be a plain JSON response.
  // A malformed installId falls back to the IP (inside requireUser) so it can't mint fresh quota buckets.
  const auth = await authenticate(req, res);
  if (!auth) return;
  // Before the rate limit and before any streaming header: a missing key is a plain JSON 401.
  const apiKey = requireOpenRouterKey(req, res);
  if (!apiKey) return;
  const identity = identityOf(auth);
  // The plan comes from the verified context, never from the request body.
  const plan: AureyPlan = planOf(auth);
  const mode: AureyMode = isValidMode(body.mode) ? body.mode : 'study';
  const wantsStream = body.stream !== false;

  if (messages.length === 0) {
    res.status(400).json({ error: 'Richiesta non valida: nessun messaggio.' });
    return;
  }
  const hasOversizedMessage = messages.some(
    (message) => message.content.length > MAX_MESSAGE_LENGTH,
  );
  if (hasOversizedMessage) {
    res.status(413).json({ error: `Messaggio troppo lungo: il limite è ${MAX_MESSAGE_LENGTH} caratteri.` });
    return;
  }

  logAureyMetric('request_received', { plan, mode, stream: wantsStream, historyLength: messages.length });

  const rateLimit = await checkAureyRateLimit(identity, plan);
  if (!rateLimit.allowed && rateLimit.reason === 'unavailable') {
    res.status(503).json({ error: UNREACHABLE_MESSAGE });
    return;
  }
  if (!rateLimit.allowed) {
    logAureyMetric('rate_limited', { plan, reason: rateLimit.reason, durable: usingDurableRateLimit });
    res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
    res.status(429).json({
      error:
        rateLimit.reason === 'daily'
          ? plan === 'anon'
            ? 'Hai raggiunto il numero di messaggi disponibili oggi per Aurey. Accedi per averne di più.'
            : `Hai raggiunto il numero di messaggi disponibili oggi per Aurey (piano ${plan === 'pro' ? 'Pro' : 'Free'}). Riprova domani.`
          : 'Troppe richieste ad Aurey in poco tempo: aspetta un momento e riprova.',
      code: rateLimit.reason === 'daily' ? 'daily_quota' : 'rate_limited',
      reason: rateLimit.reason,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
    });
    return;
  }

  const trimmedMessages = messages.slice(-MAX_HISTORY_MESSAGES);
  const lastUserMessage = [...trimmedMessages].reverse().find((message) => message.role === 'user')?.content ?? '';
  const context = normalizePersonaContext(body.context, plan === 'pro' ? 'pro' : 'free');
  const systemInstruction = buildAureySystemPrompt({ mode, context, lastUserMessage });
  const prompt = buildPrompt(trimmedMessages);

  const timeoutController = new AbortController();
  const timeout = setTimeout(() => timeoutController.abort(), AI_TIMEOUT_MS);
  req.on('close', () => timeoutController.abort());

  try {
    if (wantsStream) {
      // The 200 and the stream start with the first piece of the answer, not before: a failure that
      // OpenRouter reports up front (bad key, daily limit) still reaches the app as a plain JSON error
      // with its real status, which the app turns into a message the student can act on.
      const startStream = () => {
        if (res.headersSent) return;
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        });
      };

      const result = await streamText(
        {
          apiKey,
          systemInstruction,
          prompt,
          maxOutputTokens: 2048,
          temperature: 0.7,
          signal: timeoutController.signal,
          tools: AUREY_TOOLS,
        },
        (delta) => {
          startStream();
          res.write(`data: ${JSON.stringify({ token: delta })}\n\n`);
        },
        timeoutController.signal,
      );
      startStream(); // an answer made only of a tool call has no text delta

      if (result.functionCall) {
        const interpreted = interpretAureyToolCall(result.functionCall);
        if (interpreted.kind === 'action') {
          res.write(`data: ${JSON.stringify({ action: interpreted.action })}\n\n`);
        } else if (interpreted.kind === 'route') {
          res.write(`data: ${JSON.stringify({ route: interpreted.route })}\n\n`);
        } else {
          logAureyMetric('tool_call_invalid', { plan, mode, reason: interpreted.reason });
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
      logAureyMetric('stream_completed', { plan, mode, latencyMs: Date.now() - startedAt });
      return;
    }

    const reply = await generateWithTools({
      apiKey,
      systemInstruction,
      prompt,
      maxOutputTokens: 2048,
      temperature: 0.7,
      signal: timeoutController.signal,
      tools: AUREY_TOOLS,
    });

    const responseBody: { role: 'assistant'; content: string; action?: unknown; suggestedRoute?: unknown } = {
      role: 'assistant',
      content: reply.text.trim(),
    };
    if (reply.functionCall) {
      const interpreted = interpretAureyToolCall(reply.functionCall);
      if (interpreted.kind === 'action') {
        responseBody.action = interpreted.action;
      } else if (interpreted.kind === 'route') {
        responseBody.suggestedRoute = interpreted.route;
      } else {
        logAureyMetric('tool_call_invalid', { plan, mode, reason: interpreted.reason });
      }
    }

    res.status(200).json(responseBody);
    logAureyMetric('ai_success', { plan, mode, stream: false, latencyMs: Date.now() - startedAt });
  } catch (error) {
    const mapped = aiErrorResponse(error);
    logAureyMetric('ai_error', {
      plan,
      mode,
      stream: wantsStream,
      statusCode: mapped.status,
      reason: error instanceof AIError ? error.code : 'unknown',
      latencyMs: Date.now() - startedAt,
    });
    if (error instanceof AIError) console.error('[aurey] errore', `${error.code}: ${error.message}`);
    else console.error('[aurey] errore', error);

    // Aurey keeps her own words for the two generic cases; the others say what the student can do.
    const message =
      error instanceof AIError && error.code === 'busy'
        ? OVERLOADED_MESSAGE
        : mapped.code === 'ai_unavailable'
          ? UNREACHABLE_MESSAGE
          : mapped.error;

    if (wantsStream && res.headersSent) {
      // Streaming already began: the status code is locked in at 200, so the
      // error has to travel inside the stream.
      res.write(`data: ${JSON.stringify({ error: message, code: mapped.code })}\n\n`);
      res.end();
      return;
    }

    res.status(mapped.status).json({ error: message, code: mapped.code });
  } finally {
    clearTimeout(timeout);
  }
}

export default withCORS(handler);
