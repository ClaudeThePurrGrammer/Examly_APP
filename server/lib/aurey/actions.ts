import { isRealISODate } from '../validation';
import { AUREY_ROUTE_DESCRIPTIONS, AUREY_ROUTE_KEYS, isAureyRouteKey } from './app-routes';

/**
 * Aurey's whitelist of proposable actions (item 2 of the phase) as Gemini
 * function declarations, plus `suggest_screen` for item 1 (app questions).
 * This is the ONLY set of tools ever attached to a request — the model can
 * never call anything outside this list, and every call it does make is
 * still just a *proposal*: the args below are deliberately human-readable
 * (names, ISO date strings), never real local ids, because the server has
 * no access to the student's local database. Matching a name to a real
 * record, validating it, and actually writing anything happens entirely
 * client-side (`src/features/aurey/aurey-actions.ts`) — this file only
 * checks that a call is *structurally* well-formed, never whether e.g. a
 * course by that name really exists.
 */

const ISO_DATE_PATTERN = '^\\d{4}-\\d{2}-\\d{2}$';

export const AUREY_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'propose_add_exam',
        description:
          "Propone di aggiungere un nuovo esame. Usalo solo quando lo studente chiede esplicitamente di aggiungere/creare un esame e ha dato (o confermato) nome, corso e data.",
        parameters: {
          type: 'OBJECT',
          properties: {
            examName: { type: 'STRING', description: "Nome dell'esame, es. \"Analisi I\"." },
            courseName: { type: 'STRING', description: 'Nome del corso a cui appartiene, come lo direbbe lo studente.' },
            date: { type: 'STRING', description: 'Data dell\'esame in formato ISO YYYY-MM-DD.', pattern: ISO_DATE_PATTERN },
          },
          required: ['examName', 'courseName', 'date'],
        },
      },
      {
        name: 'propose_add_topic',
        description:
          'Propone di aggiungere un nuovo argomento a un esame esistente. Usalo solo quando lo studente ha indicato sia il titolo dell\'argomento sia l\'esame a cui appartiene.',
        parameters: {
          type: 'OBJECT',
          properties: {
            topicTitle: { type: 'STRING', description: 'Titolo del nuovo argomento.' },
            examName: { type: 'STRING', description: "Nome dell'esame esistente a cui aggiungerlo." },
          },
          required: ['topicTitle', 'examName'],
        },
      },
      {
        name: 'propose_move_session',
        description:
          "Propone di spostare a una nuova data la prossima sessione di studio pianificata su un argomento. Usalo solo quando lo studente ha indicato l'argomento e la nuova data.",
        parameters: {
          type: 'OBJECT',
          properties: {
            topicName: { type: 'STRING', description: "Titolo dell'argomento la cui sessione va spostata." },
            newDate: { type: 'STRING', description: 'Nuova data in formato ISO YYYY-MM-DD.', pattern: ISO_DATE_PATTERN },
          },
          required: ['topicName', 'newDate'],
        },
      },
      {
        name: 'propose_start_session',
        description:
          'Propone di avviare subito una sessione di studio a tempo su un argomento. Usalo solo quando lo studente chiede di iniziare/avviare a studiare un argomento ora.',
        parameters: {
          type: 'OBJECT',
          properties: {
            topicName: { type: 'STRING', description: "Titolo dell'argomento su cui avviare la sessione." },
            durationMinutes: {
              type: 'NUMBER',
              description: 'Durata desiderata in minuti, se lo studente l\'ha indicata (altrimenti ometti il campo).',
            },
          },
          required: ['topicName'],
        },
      },
      {
        name: 'propose_create_reminder',
        description:
          'Propone di creare un promemoria. Usalo solo quando lo studente ha indicato sia un titolo sia una data.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Titolo del promemoria.' },
            date: { type: 'STRING', description: 'Data del promemoria in formato ISO YYYY-MM-DD.', pattern: ISO_DATE_PATTERN },
          },
          required: ['title', 'date'],
        },
      },
      {
        name: 'suggest_screen',
        description:
          "Indica una schermata dell'app a cui mandare lo studente, per rispondere a una domanda su come si usa Examly (es. \"come aggiungo un esame?\"). Usalo insieme a una breve risposta testuale, non al posto di essa.",
        parameters: {
          type: 'OBJECT',
          properties: {
            routeKey: {
              type: 'STRING',
              description: `Una tra: ${AUREY_ROUTE_KEYS.map((key) => `${key} (${AUREY_ROUTE_DESCRIPTIONS[key]})`).join(', ')}.`,
              enum: [...AUREY_ROUTE_KEYS],
            },
          },
          required: ['routeKey'],
        },
      },
    ],
  },
];

export type AureyToolCall = { name: string; args: Record<string, unknown> };

export type AureyProposedAction =
  | { type: 'add_exam'; examName: string; courseName: string; date: string }
  | { type: 'add_topic'; topicTitle: string; examName: string }
  | { type: 'move_session'; topicName: string; newDate: string }
  | { type: 'start_session'; topicName: string; durationMinutes?: number }
  | { type: 'create_reminder'; title: string; date: string };

export type AureySuggestedRoute = { routeKey: string };

export type AureyToolResult =
  | { kind: 'action'; action: AureyProposedAction }
  | { kind: 'route'; route: AureySuggestedRoute }
  | { kind: 'invalid'; reason: string };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Model output is untrusted: cap free text before it reaches the client. */
const cap = (value: string) => value.slice(0, 200);

const isISODateShape = isRealISODate;

/**
 * Turns one Gemini function call into a structurally-valid proposed action
 * or route suggestion — or `invalid` when the model called something
 * outside the whitelist or with the wrong shape. Never validates *meaning*
 * (whether a course/exam/topic by that name exists): that's the client's
 * job, against the student's real local data.
 */
export function interpretAureyToolCall(call: AureyToolCall): AureyToolResult {
  const args = call.args ?? {};

  switch (call.name) {
    case 'propose_add_exam':
      if (!isNonEmptyString(args.examName) || !isNonEmptyString(args.courseName) || !isISODateShape(args.date)) {
        return { kind: 'invalid', reason: 'propose_add_exam: argomenti mancanti o malformati.' };
      }
      return { kind: 'action', action: { type: 'add_exam', examName: cap(args.examName), courseName: cap(args.courseName), date: args.date } };

    case 'propose_add_topic':
      if (!isNonEmptyString(args.topicTitle) || !isNonEmptyString(args.examName)) {
        return { kind: 'invalid', reason: 'propose_add_topic: argomenti mancanti o malformati.' };
      }
      return { kind: 'action', action: { type: 'add_topic', topicTitle: cap(args.topicTitle), examName: cap(args.examName) } };

    case 'propose_move_session':
      if (!isNonEmptyString(args.topicName) || !isISODateShape(args.newDate)) {
        return { kind: 'invalid', reason: 'propose_move_session: argomenti mancanti o malformati.' };
      }
      return { kind: 'action', action: { type: 'move_session', topicName: cap(args.topicName), newDate: args.newDate } };

    case 'propose_start_session': {
      if (!isNonEmptyString(args.topicName)) {
        return { kind: 'invalid', reason: 'propose_start_session: argomenti mancanti o malformati.' };
      }
      let durationMinutes: number | undefined;
      if (args.durationMinutes !== undefined && args.durationMinutes !== null) {
        const d = args.durationMinutes;
        if (typeof d !== 'number' || !Number.isInteger(d) || d < 5 || d > 240) {
          return { kind: 'invalid', reason: 'propose_start_session: durationMinutes fuori range (5-240).' };
        }
        durationMinutes = d;
      }
      return { kind: 'action', action: { type: 'start_session', topicName: cap(args.topicName), durationMinutes } };
    }

    case 'propose_create_reminder':
      if (!isNonEmptyString(args.title) || !isISODateShape(args.date)) {
        return { kind: 'invalid', reason: 'propose_create_reminder: argomenti mancanti o malformati.' };
      }
      return { kind: 'action', action: { type: 'create_reminder', title: cap(args.title), date: args.date } };

    case 'suggest_screen':
      if (!isNonEmptyString(args.routeKey) || !isAureyRouteKey(args.routeKey)) {
        return { kind: 'invalid', reason: 'suggest_screen: routeKey mancante o fuori whitelist.' };
      }
      return { kind: 'route', route: { routeKey: args.routeKey } };

    default:
      return { kind: 'invalid', reason: `Tool fuori whitelist: ${call.name}` };
  }
}
