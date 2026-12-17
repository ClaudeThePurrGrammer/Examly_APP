import type { AureyActionArgs, AureySuggestedRoute } from '@/features/aurey/aurey.types';
import { isKnownRouteKey } from '@/features/aurey/body/tools';
import type { AureyToolCall } from '@/features/aurey/body/tool-types';

export type AureyToolResult =
  | { kind: 'action'; action: AureyActionArgs }
  | { kind: 'route'; route: AureySuggestedRoute }
  | { kind: 'invalid'; reason: string };

/** YYYY-MM-DD that is also a real calendar day (rejects 2026-02-31, which Date.parse alone would roll over). */
export function isRealISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Model output is untrusted: cap free text before it reaches the confirmation card. */
const cap = (value: string) => value.slice(0, 200);

/**
 * Turns one tool call into a structurally valid proposal or route suggestion, or `invalid` when the model
 * called something outside the whitelist or with the wrong shape. Same rules as the server's
 * `interpretAureyToolCall`. It never checks *meaning* (whether a course by that name exists): that is
 * the confirmation step's job, against the student's real data.
 */
export function interpretAureyToolCall(call: AureyToolCall): AureyToolResult {
  const args = call.args ?? {};

  switch (call.name) {
    case 'propose_add_exam':
      if (
        !isNonEmptyString(args.examName) ||
        !isNonEmptyString(args.courseName) ||
        !isRealISODate(args.date)
      ) {
        return {
          kind: 'invalid',
          reason: 'propose_add_exam: argomenti mancanti o malformati.',
        };
      }
      return {
        kind: 'action',
        action: {
          type: 'add_exam',
          examName: cap(args.examName),
          courseName: cap(args.courseName),
          date: args.date,
        },
      };

    case 'propose_add_topic':
      if (!isNonEmptyString(args.topicTitle) || !isNonEmptyString(args.examName)) {
        return {
          kind: 'invalid',
          reason: 'propose_add_topic: argomenti mancanti o malformati.',
        };
      }
      return {
        kind: 'action',
        action: {
          type: 'add_topic',
          topicTitle: cap(args.topicTitle),
          examName: cap(args.examName),
        },
      };

    case 'propose_move_session':
      if (!isNonEmptyString(args.topicName) || !isRealISODate(args.newDate)) {
        return {
          kind: 'invalid',
          reason: 'propose_move_session: argomenti mancanti o malformati.',
        };
      }
      return {
        kind: 'action',
        action: {
          type: 'move_session',
          topicName: cap(args.topicName),
          newDate: args.newDate,
        },
      };

    case 'propose_start_session': {
      if (!isNonEmptyString(args.topicName)) {
        return {
          kind: 'invalid',
          reason: 'propose_start_session: argomenti mancanti o malformati.',
        };
      }
      let durationMinutes: number | undefined;
      if (args.durationMinutes !== undefined && args.durationMinutes !== null) {
        const minutes = args.durationMinutes;
        if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 5 || minutes > 240) {
          return {
            kind: 'invalid',
            reason: 'propose_start_session: durationMinutes fuori range (5-240).',
          };
        }
        durationMinutes = minutes;
      }
      return {
        kind: 'action',
        action: {
          type: 'start_session',
          topicName: cap(args.topicName),
          durationMinutes,
        },
      };
    }

    case 'propose_create_reminder':
      if (!isNonEmptyString(args.title) || !isRealISODate(args.date)) {
        return {
          kind: 'invalid',
          reason: 'propose_create_reminder: argomenti mancanti o malformati.',
        };
      }
      return {
        kind: 'action',
        action: {
          type: 'create_reminder',
          title: cap(args.title),
          date: args.date,
        },
      };

    case 'suggest_screen':
      if (!isNonEmptyString(args.routeKey) || !isKnownRouteKey(args.routeKey)) {
        return {
          kind: 'invalid',
          reason: 'suggest_screen: routeKey mancante o fuori whitelist.',
        };
      }
      return { kind: 'route', route: { routeKey: args.routeKey } };

    default:
      return { kind: 'invalid', reason: `Tool fuori whitelist: ${call.name}` };
  }
}
