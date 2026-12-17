# Examly AI backend

The middle layer in `App (React Native) → Backend/API → AIService → Provider AI`.
The Expo app only calls this backend's HTTP endpoints, through
`src/services/remote-ai.service.ts` and `src/services/material-convert.service.ts`.

Provider: **OpenRouter, with the student's own account** (since November 2026;
before that, Google Gemini with this project's key). Each student links their
OpenRouter account once in the app (Impostazioni → AI gratuita, OAuth with
PKCE); the app then sends the student's key in the `X-OpenRouter-Key` header
with every AI request. The server uses it for that one request: it is never
stored and never logged. Only free models are requested (`:free` ids and the
Free Models Router `openrouter/free`, see `lib/openrouter.ts`), so the limits
are the student's own: on OpenRouter's free tier, 20 requests a minute and 50
a day (1000 after buying at least 10 credits), as documented at
https://openrouter.ai/docs/api/reference/limits — check the current numbers
before relying on them.

Without a linked account every AI endpoint answers
`401 {code: 'openrouter_key_missing'}` without calling any model.

## Endpoints

| Route | Purpose | AI does |
|---|---|---|
| `POST /api/aurey/chat` | **Aurey** — Examly's assistant, streamed by default | The whole reply, grounded in her own persona/rules (`lib/aurey/persona.ts`) and, when relevant, a guide to the app (`lib/aurey/app-guide.md`). Rate-limited per installId. See "Aurey" below. |
| `POST /api/ai/plan-build` | **AI di servizio**: builds today's study plan | Chooses which topics and how many minutes, on the service models (`OPENROUTER_SERVICE_MODELS`). The code checks the answer (`lib/service-plan.ts`: known topics, at least 10 minutes each, at most 4 activities, never over the time available) and refuses a plan that breaks a rule with `422 ai_plan_invalid`; the app then uses its deterministic plan. |
| `POST /api/ai/plan` | Writes the reply/rationale/considerations text around a study plan | Only the prose. Which topics and how many minutes is decided locally in the app (`src/services/deterministic-plan.ts`) — the model never sees that decision as something to change, only to explain. |
| `POST /api/ai/chat` | Older, non-streaming chat endpoint | The whole reply. Kept as-is and unused by Aurey now — nothing else in the app depends on it changing. |
| `POST /api/ai/quiz` | Generates multiple-choice questions for a topic | The whole quiz — writing good questions needs real subject knowledge. |
| `POST /api/ai/analyze-material` | Summarizes pasted study material | The whole analysis. Scoped to pasted **text only** for now — see "Material analysis scope" below. |

Every response is validated/sanitized before being returned: numeric ranges are
clamped, malformed quiz questions are dropped, and the model is never trusted
to do arithmetic Examly can do itself.

## Aurey

`POST /api/aurey/chat` is Aurey's dedicated endpoint — a richer, protected
replacement of `/api/ai/chat` for the assistant specifically. `/api/ai/chat`
is left exactly as it was; nothing was removed.

**Request body:**

```ts
{
  messages: { role: 'user' | 'assistant'; content: string }[],
  context: AureyContext | null,   // see src/features/aurey/aurey.types.ts — already reduced client-side, never the raw database
  mode: 'study' | 'app',          // 'app' forces the app guide into the prompt; the server also detects an app question from the text itself either way
  installId: string,              // anonymous, per-device — see "Rate limiting"
  plan?: 'free' | 'pro',          // ignored: the plan comes from the verified Bearer token, see "Autenticazione e piano"
  stream?: boolean,                // defaults to true
}
```

**Streaming (`stream: true`, the default):** the response is
`Content-Type: text/event-stream`. Each event is one line,
`data: {"token":"…"}\n\n`, in the order the text was generated; the stream
ends with `data: {"done":true}\n\n`, or with `data: {"error":"…"}\n\n` (in
Italian, ready to show) if something went wrong mid-stream. This shape is
Examly's own, not OpenRouter's SSE format re-exposed — the server reads
OpenRouter's OpenAI-style stream (`stream: true`), skips its keep-alive
comments and re-emits only clean text deltas; a mid-stream error from
OpenRouter ends the stream with `data: {"error":"…","code":"…"}`.

**Non-streaming (`stream: false`):** one `{ role: 'assistant', content }`
JSON response, otherwise identical (same validation, same persona, same rate
limit). This is what the client falls back to when streaming doesn't work on
a given device — see "Streaming on the client" below.

### Persona and rules

`lib/aurey/persona.ts` builds the system prompt from four blocks, kept
separate on purpose (each can change independently):

1. **Persona** — who Aurey is, her tone.
2. **Regole** — the non-negotiable rules: never invent facts or pretend to
   have read material she wasn't given, never do a graded assignment *for*
   the student (she explains and guides instead), and how she responds to
   real stress or distress (takes it seriously, points to the student's
   university counseling service, and to **112** — Italy's single emergency
   number — for an emergency; never a diagnosis).
3. **Contesto studente** — the request's `context`, rendered as short,
   factual lines. Built defensively (`normalizePersonaContext`): a malformed
   or partial context degrades to "no data available" instead of throwing.
4. **Guida app** — `lib/aurey/app-guide.md`, included only when `mode: 'app'`
   or the student's message reads like an app question (keyword check in
   `persona.ts`). Keep this file honest: it's read from `src/app` by hand,
   not generated — when a screen changes, update the guide in the same PR,
   or Aurey will confidently describe a screen that no longer exists.

None of this ever lives in the client — `src/app` only ever holds Aurey's
name and interface strings, never her instructions.

### Rate limiting

Every request first calls `checkAureyRateLimit(identity, plan)`
(`lib/aurey/rate-limit.ts`), which enforces two windows per installId:

- **Per minute** — `AUREY_RATE_LIMIT_PER_MINUTE` (default 8).
- **Per day** — `AUREY_ANON_DAILY_LIMIT` / `AUREY_FREE_DAILY_LIMIT` /
  `AUREY_PRO_DAILY_LIMIT` (default 10 / 30 / 100), chosen by the caller's
  verified plan (see "Autenticazione e piano"). The other four AI endpoints
  use `AI_DAILY_LIMIT_ANON` / `_FREE` / `_PRO` (20 / 200 / 200).

A request that fails either gets `429` with a clear Italian message and a
`Retry-After` header — it never reaches the model.

**Storage:** uses the free **Upstash for Redis** integration (Vercel
Marketplace → search "Upstash") when `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` are set — installing it from the Vercel dashboard
sets both automatically. As of writing, Upstash's free tier is genuinely
free (no card required to start); verify the current terms yourself before
depending on it, provider free tiers change:
https://vercel.com/marketplace/upstash

**Without Upstash configured**, the limiter falls back to an **in-memory
counter**, clearly marked as temporary in the code
(`usingDurableRateLimit` in `rate-limit.ts`): it resets whenever the
function instance cold-starts and isn't shared across concurrent instances,
so it's real protection against a single accidental retry loop, not a hard
guarantee against abuse. Add Upstash before relying on the limits for
anything beyond your own testing.

### Autenticazione e piano

`lib/auth.ts`. `Authorization: Bearer <jwt Supabase>` is verified with
`GET {SUPABASE_URL}/auth/v1/user`; the identity becomes `user:<id>` and the plan
is read from `subscriptions` (PostgREST, service-role key, cached 60 s): `pro`
only if `plan='pro'`, `status` is `active`/`trialing` and `current_period_end`
is null or in the future. Missing row, expired row or DB error means `free`;
without `SUPABASE_*` everyone is `free`/anonymous. The body's `plan` is ignored.

- Token present but invalid/expired: `401 {code:'auth_invalid'}`, never an
  anonymous fallback. Token that cannot be verified (Supabase down or not
  configured): `503 {code:'auth_unavailable'}`.
- No token: anonymous (`install:`/`ip:` identity, lowest quota), unless
  `AUTH_REQUIRED=1`, which answers `401 {code:'auth_required'}`.
- 429 responses carry `code: 'rate_limited' | 'daily_quota'`.

Anonymous limits are only as strong as an installId or an IP; real
enforcement needs `AUTH_REQUIRED=1`.

### Limits and timeouts

All configurable via env vars, defaults in `lib/aurey/limits.ts`:

| Var | Default | What |
|---|---|---|
| `AUREY_MAX_MESSAGE_LENGTH` | 4000 | Max characters per message; a longer one gets `413` before anything is sent to the model. |
| `AUREY_MAX_HISTORY_MESSAGES` | 12 | Oldest turns beyond this are dropped server-side, not summarized. |
| `AUREY_RATE_LIMIT_PER_MINUTE` | 8 | See "Rate limiting". |
| `AUREY_ANON_DAILY_LIMIT` / `AUREY_FREE_DAILY_LIMIT` / `AUREY_PRO_DAILY_LIMIT` | 10 / 30 / 100 | See "Rate limiting". |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | unset | Auth + plan lookup. Vercel only: never in the client, never committed. |
| `AUTH_REQUIRED` | off | `1` rejects calls without a token (401). |
| `AUREY_AI_TIMEOUT_MS` | 45000 | The model has this long to answer (streaming or not) before the request is aborted and the student sees a clear Italian timeout message. Keep it under `maxDuration` (60 s) in `vercel.json`. |
| `OPENROUTER_FREE_MODELS` | unset | Optional `:free` model ids to try first, comma-separated; `openrouter/free` is always last. |

### Nessun log del contenuto

`lib/aurey/metrics.ts` is the only place this endpoint calls `console.log`,
and it only ever writes structured, content-free fields — event name, plan,
mode, whether it streamed, history length (a count, not the messages),
latency, status code, and a short enum-like failure reason. **Never the
message text, never an exam or topic name.** Vercel captures stdout as
function logs; that's the whole metrics pipeline on purpose — a handful of
counters doesn't justify adding an analytics dependency.

### Streaming on the client

`src/services/remote-ai.service.ts` reads the SSE stream with
[`expo/fetch`](https://docs.expo.dev/versions/latest/sdk/expo/#fetch), not
the global `fetch` — verified against the current Expo SDK 57 docs: it's the
WinterCG-compliant implementation Expo ships (**Included in Expo Go**), and
its `Response.body` is a real `ReadableStream`, which React Native's
built-in fetch has historically not supported. If streaming fails for any
reason before any token arrives (flaky connection, a device where streaming
turns out not to behave), the client falls back to the same endpoint with
`stream: false` and reveals the single buffered reply the same way the app
already did before this endpoint existed. If it fails *after* some tokens
already arrived, it doesn't retry (that would duplicate what's already on
screen) — it just surfaces the error with whatever streamed so far kept.

## Deploy (Vercel, free tier)

You need a Vercel account (free). No AI key is needed: students bring their own. This project was
written for you to deploy — it hasn't been deployed anywhere yet, and this
assistant does not deploy it for you.

```bash
cd server
npm install
npx vercel login          # first time only
npx vercel                # links/creates the project, deploys a preview
npx vercel --prod         # deploy the real, production URL
```

Optional but recommended before wider use — add rate limiting storage:
open the deployed project in the Vercel dashboard → **Storage** →
**Marketplace Database Providers** → **Upstash** → create a free Redis
database and connect it to this project. It injects
`UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` for you; no code change
needed.

`vercel` will print your deployment URL, e.g. `https://examly-ai.vercel.app`.
Copy it into the app's `app.json`:

```json
{
  "expo": {
    "extra": {
      "aiApiBaseUrl": "https://examly-ai.vercel.app"
    }
  }
}
```

(or export `EXPO_PUBLIC_AI_API_BASE_URL` before `npx expo start` — see
`src/services/ai-config.ts` — handy for pointing the app at `http://localhost:3000`
while running `npm run dev` here locally with `vercel dev`.)

## Local development

```bash
cd server
cp .env.example .env      # no AI key needed: the app sends the student's own
npm install
npm run dev                # starts `vercel dev` on http://localhost:3000
```

Then in the Expo app: `EXPO_PUBLIC_AI_API_BASE_URL=http://localhost:3000 npx expo start`
(use your computer's LAN IP instead of `localhost` if testing from a physical
device via Expo Go, since the phone can't resolve the dev machine's `localhost`).

Quick manual checks against a running `vercel dev` (no OpenRouter key needed to
see the validation/limit paths — only the successful-reply path needs one, in
the `X-OpenRouter-Key` header):

```bash
# missing installId → 400
curl -s -X POST http://localhost:3000/api/aurey/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"ciao"}]}'

# a normal request, non-streaming (easiest to read in a terminal)
curl -s -X POST http://localhost:3000/api/aurey/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Cosa devo studiare oggi?"}],"installId":"test-1","stream":false}'

# streaming — watch the SSE frames arrive
curl -N -X POST http://localhost:3000/api/aurey/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Spiegami la ricorsione"}],"installId":"test-1"}'
```

## Cost control

- The app caches plan/quiz/material results on-device (`src/services/ai-cache.service.ts`)
  keyed by the inputs that produced them, so asking twice for the same thing
  doesn't call the model twice. Aurey's own conversation is deliberately
  never cached — each message is a genuine, one-off exchange — but is
  rate-limited per installId/day instead (see "Aurey" above).
- `/api/ai/plan` sends a short, already-decided task list, not the student's
  full data — smaller prompt, smaller bill, and less of the student's data
  leaves the device than necessary.
- Nothing here calls the model for math (durations, percentages, sorting) — that
  stays local and free, in the app itself.
- The free tier's own rate limits are the practical ceiling; if you exceed
  them, `RemoteAIService.generateStudyPlan` falls back to the fully local
  planner rather than failing, while `chat`/`generateQuiz`/`analyzeMaterial`
  return a clear error the UI surfaces instead of crashing.

## Material analysis scope

`analyzeMaterial` only accepts pasted text, not uploaded files (PDFs, images,
scans). Full document analysis needs a multimodal model call and a
client-side file picker — a bigger, separate feature. Text-paste keeps this
endpoint a single cheap text-generation call, safely inside the free tier,
while leaving the door open to extend it later without changing the
`AIService` interface.

## Security notes

- No AI key of this project is involved any more: the student's own OpenRouter
  key arrives with each request (`X-OpenRouter-Key`), is used for that request
  only, and is never stored or logged; on the phone it lives in the secure
  store. Server secrets (`UPSTASH_REDIS_REST_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`,
  which bypasses RLS) live only in Vercel's environment variables: never in this
  repo, never in `app.json`, never in any `EXPO_PUBLIC_*` variable (anything
  prefixed `EXPO_PUBLIC_` **does** end up in the client bundle).
- `.env` is git-ignored. `.env.example` documents variable *names* only.
- CORS is permissive (`Access-Control-Allow-Origin: *`) because the primary
  client is a native app, not a browser page — CORS doesn't protect a public,
  keyless endpoint anyway. Aurey's own protection is the per-installId rate
  limit above, not CORS.
- `installId` is anonymous and client-generated (`src/services/install-id.ts`)
  — it identifies a device for rate-limiting only, never a person. Don't
  treat it as an auth token; see "Autenticazione e piano" above for how the plan
  is determined.
