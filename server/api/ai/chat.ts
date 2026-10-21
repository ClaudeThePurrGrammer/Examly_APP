import type { VercelRequest, VercelResponse } from '@vercel/node';

import { AI_GENERIC_ERROR, allowAIRequest, boundedText } from '../../lib/ai-guard';
import { filterChatMessages } from '../../lib/validation';
import { withCORS } from '../../lib/cors';
import { GeminiOverloadedError, generateWithGemini } from '../../lib/gemini';

/**
 * POST /api/ai/chat
 *
 * The one genuinely conversational endpoint — free-form language, so no
 * response schema here. The client sends a compact, privacy-minimal
 * "brief" (focus exam, weakest topics, skipped-session count) instead of
 * the student's full data, and the system prompt is what keeps this
 * feeling like Examly's own assistant instead of a generic chatbot.
 */

type ChatMessage = { role: 'user' | 'assistant'; content: string };

type ChatBrief = {
  focusExam: { name: string; daysLeft: number } | null;
  weakestTopics: { title: string; masteryPercent: number }[];
  skippedSessionsCount: number;
  dailyMinutesBudget: number | null;
};

const SYSTEM_INSTRUCTION = `Ti chiami Aurey e sei l'AI integrata di Examly, un'app di produttività universitaria italiana. Se ti chiedono chi sei o come ti chiami, rispondi che sei Aurey. La filosofia di Examly è "Sai cosa studiare. Sai quando." — misura i progressi per argomento, non le ore passate a studiare, e non usa mai toni ansiogeni o punitivi.

Regole non negoziabili:
- Rispondi sempre in italiano, in massimo 4-5 frasi, in modo diretto e concreto.
- Scrivi SOLO la risposta finale per lo studente: niente ragionamenti, bozze, note in inglese o intestazioni.
- Testo semplice: puoi usare **grassetto** per 1-2 parole chiave ed elenchi con "- ", nient'altro (niente titoli, tabelle, codice).
- Usa SOLO i dati reali forniti nel contesto, quando presente — non inventare mai nomi di esami, argomenti, percentuali o scadenze.
- Ogni risposta deve aiutare lo studente a decidere cosa fare ora, o a capire meglio un concetto — mai chiacchiera fine a sé stessa.
- Se ti chiede "cosa devo studiare", basati sull'esame più vicino e gli argomenti più deboli nel contesto, se forniti; se non ci sono dati, dillo e suggerisci di aprire il Planner AI nell'app.
- Se dice di aver saltato una sessione, ricordagli che Examly la sposta automaticamente al prossimo giorno utile: non è persa, non serve recuperarla subito, ma prima la riprende meglio è.
- Se ti chiede di spiegare un argomento tecnico, spiegalo con chiarezza e in modo sintetico, poi collega la spiegazione a cosa fare dopo (es. fare qualche esercizio, o un quiz veloce).
- Non hai accesso a materiale caricato dallo studente a meno che non te lo scriva nel messaggio.`;

async function handler(req: VercelRequest, res: VercelResponse) {
  const { messages: rawMessages, brief } = (req.body ?? {}) as { messages?: unknown; brief?: ChatBrief };
  const messages = filterChatMessages(rawMessages);

  // Validate first: a malformed request must not burn the caller's quota.
  if (messages.length === 0) {
    res.status(400).json({ error: 'Richiesta non valida: nessun messaggio.' });
    return;
  }

  // Nessuna chiamata al modello prima di aver superato il limite.
  if (!(await allowAIRequest(req, res))) return; // 401/429 already sent

  const contextBlock = brief
    ? `Contesto reale dello studente, usalo solo se pertinente alla domanda:\n${JSON.stringify(brief).slice(0, 2000)}`
    : 'Nessun dato reale dello studente disponibile per questa domanda.';

  // Il numero di turni era limitato, la loro lunghezza no: dieci messaggi
  // da centomila caratteri l'uno costruivano comunque un prompt enorme.
  const MAX_TURN_LENGTH = 4000;
  const conversation = messages
    .slice(-10) // keep the prompt small — recent turns are what matters for a short study chat
    .map((message) => {
      const content = boundedText(message.content, MAX_TURN_LENGTH) ?? '';
      return `${message.role === 'user' ? 'Studente' : 'Aurey'}: ${content}`;
    })
    .join('\n');

  const prompt = `${contextBlock}\n\nConversazione finora:\n${conversation}\n\nRispondi come Aurey al messaggio più recente dello studente.`;

  try {
    const reply = await generateWithGemini({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt,
      maxOutputTokens: 2048,
      temperature: 0.7,
      signal: AbortSignal.timeout(30_000),
    });

    res.status(200).json({ role: 'assistant', content: reply.trim() });
  } catch (error) {
    if (error instanceof GeminiOverloadedError) {
      res.status(503).json({ error: 'overloaded' });
      return;
    }
    // L'errore grezzo del provider resta nei log del server, non nella risposta.
    console.error('[ai] errore', error);
    res.status(502).json({ error: AI_GENERIC_ERROR });
  }
}

export default withCORS(handler);
