import type { AureyRouteKey } from '@/features/aurey/aurey-app-routes';
import type { AureyToolSpec } from '@/features/aurey/body/tool-types';

/**
 * What the model is told about each screen it may point at. Mirrors `server/lib/aurey/app-routes.ts`
 * (keys and descriptions only; the real paths live in `aurey-app-routes.ts`). Typing it as
 * `Record<AureyRouteKey, …>` makes the compiler fail when the app gains or loses a route and this list
 * is not updated.
 */
export const AUREY_ROUTE_DESCRIPTIONS: Record<AureyRouteKey, string> = {
  home: 'Schermata Home, il riepilogo generale',
  calendario: 'Calendario di sessioni, esami e promemoria',
  esami: 'Elenco degli esami',
  progressi: 'Progressi e padronanza per argomento',
  planner: 'Planner AI, che propone cosa studiare ora',
  assistant: 'Aurey a schermo intero',
  materiali: 'Materiale di studio',
  impostazioni: "Impostazioni dell'app",
  profilo: 'Profilo dello studente',
  'aggiungi-esame': 'Form per aggiungere un esame',
  'aggiungi-corso': 'Form per aggiungere un corso',
  'aggiungi-task': 'Form per aggiungere un promemoria',
};

export const AUREY_ROUTE_KEYS = Object.keys(AUREY_ROUTE_DESCRIPTIONS) as AureyRouteKey[];

/** Whitelist check on an own key, so a model answering "constructor" or "toString" is not let through. */
export function isKnownRouteKey(value: unknown): value is AureyRouteKey {
  return typeof value === 'string' && (AUREY_ROUTE_KEYS as string[]).includes(value);
}

const ROUTE_LIST = AUREY_ROUTE_KEYS.map((key) => `${key} (${AUREY_ROUTE_DESCRIPTIONS[key]})`).join(', ');

/**
 * The only tools Aurey ever gets, as neutral JSON-schema specs (the server declares the same set in
 * Gemini's dialect). Every call is just a *proposal*: the arguments are human-readable names and ISO
 * dates, never real ids, and the student confirms before anything is written.
 */
export const AUREY_TOOL_SPECS: AureyToolSpec[] = [
  {
    name: 'propose_add_exam',
    description:
      'Propone di aggiungere un nuovo esame. Usalo solo quando lo studente chiede esplicitamente di aggiungere/creare un esame e ha dato (o confermato) nome, corso e data.',
    parameters: {
      type: 'object',
      properties: {
        examName: {
          type: 'string',
          description: 'Nome dell\'esame, es. "Analisi I".',
        },
        courseName: {
          type: 'string',
          description: 'Nome del corso a cui appartiene, come lo direbbe lo studente.',
        },
        date: {
          type: 'string',
          description: "Data dell'esame in formato ISO YYYY-MM-DD.",
        },
      },
      required: ['examName', 'courseName', 'date'],
    },
  },
  {
    name: 'propose_add_topic',
    description:
      "Propone di aggiungere un nuovo argomento a un esame esistente. Usalo solo quando lo studente ha indicato sia il titolo dell'argomento sia l'esame a cui appartiene.",
    parameters: {
      type: 'object',
      properties: {
        topicTitle: {
          type: 'string',
          description: 'Titolo del nuovo argomento.',
        },
        examName: {
          type: 'string',
          description: "Nome dell'esame esistente a cui aggiungerlo.",
        },
      },
      required: ['topicTitle', 'examName'],
    },
  },
  {
    name: 'propose_move_session',
    description:
      "Propone di spostare a una nuova data la prossima sessione di studio pianificata su un argomento. Usalo solo quando lo studente ha indicato l'argomento e la nuova data.",
    parameters: {
      type: 'object',
      properties: {
        topicName: {
          type: 'string',
          description: "Titolo dell'argomento la cui sessione va spostata.",
        },
        newDate: {
          type: 'string',
          description: 'Nuova data in formato ISO YYYY-MM-DD.',
        },
      },
      required: ['topicName', 'newDate'],
    },
  },
  {
    name: 'propose_start_session',
    description:
      'Propone di avviare subito una sessione di studio a tempo su un argomento. Usalo solo quando lo studente chiede di iniziare/avviare a studiare un argomento ora.',
    parameters: {
      type: 'object',
      properties: {
        topicName: {
          type: 'string',
          description: "Titolo dell'argomento su cui avviare la sessione.",
        },
        durationMinutes: {
          type: 'integer',
          description:
            "Durata desiderata in minuti (intero tra 5 e 240), se lo studente l'ha indicata (altrimenti ometti il campo).",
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
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Titolo del promemoria.' },
        date: {
          type: 'string',
          description: 'Data del promemoria in formato ISO YYYY-MM-DD.',
        },
      },
      required: ['title', 'date'],
    },
  },
  {
    name: 'suggest_screen',
    description:
      'Indica una schermata dell\'app a cui mandare lo studente, per rispondere a una domanda su come si usa Examly (es. "come aggiungo un esame?"). Usalo insieme a una breve risposta testuale, non al posto di essa.',
    parameters: {
      type: 'object',
      properties: {
        routeKey: {
          type: 'string',
          description: `Una tra: ${ROUTE_LIST}.`,
          enum: [...AUREY_ROUTE_KEYS],
        },
      },
      required: ['routeKey'],
    },
  },
];
