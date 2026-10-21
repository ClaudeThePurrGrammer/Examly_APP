/**
 * Structured, content-free logging — never the message text, never anything
 * that could reconstruct it (exam/topic names, free-text reasons). Vercel
 * captures stdout as function logs; that's the whole metrics pipeline for
 * now, on purpose — a handful of counters doesn't justify a new analytics
 * dependency. See server/README.md § "Nessun log del contenuto".
 */

export type AureyMetricEvent =
  | 'request_received'
  | 'rate_limited'
  | 'gemini_success'
  | 'gemini_error'
  | 'stream_completed'
  | 'tool_call_invalid';

export type AureyMetricFields = {
  plan?: 'free' | 'pro' | 'anon';
  mode?: 'study' | 'app';
  stream?: boolean;
  historyLength?: number;
  latencyMs?: number;
  statusCode?: number;
  /** A short enum-like reason ('per-minute', 'daily', …) — never free text derived from user input. */
  reason?: string;
  /** Whether the rate limit was backed by Upstash (durable) or the in-memory fallback. */
  durable?: boolean;
};

export function logAureyMetric(event: AureyMetricEvent, fields: AureyMetricFields = {}): void {
  console.log(JSON.stringify({ metric: 'aurey', event, ts: new Date().toISOString(), ...fields }));
}
