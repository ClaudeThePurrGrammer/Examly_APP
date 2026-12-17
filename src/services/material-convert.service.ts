import { File } from 'expo-file-system';

import {
  MAX_DIRECT_BYTES,
  fileProblem,
  formatOfMime,
  resolveMime,
  storageFileName,
} from '@/features/materials/source-formats';
import { MATERIALS_CONSENT_MESSAGE, hasMaterialsConsent } from '@/features/openrouter/ai-consent';
import { AiAuthError, fetchWithAuth } from '@/services/ai-auth';
import { getAIBackendBaseUrl } from '@/services/ai-config';
import { supabase } from '@/services/supabase';
import type { MaterialFormat } from '@/types';

/**
 * Turns whatever the student picks into Markdown through the backend
 * (`/api/ai/convert-material`), and reads a course programme into topics
 * (`/api/ai/syllabus`). The Markdown is what gets saved and read by the AI.
 */

export type ConvertSource =
  | { kind: 'file'; uri: string; name: string; mimeType?: string | null; size?: number | null }
  /** A camera shot: the picker already hands over base64. */
  | { kind: 'photo'; base64: string; mimeType: string }
  | { kind: 'link'; url: string }
  | { kind: 'text'; text: string };

export type Converted = { markdown: string; format: MaterialFormat; sourceName?: string };

/** `message` is Italian and safe to show as is. */
export class ConvertError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ConvertError';
  }
}

// Reading a long PDF can take close to a minute on the backend.
const CONVERT_TIMEOUT_MS = 70_000;
const GENERIC = 'Non sono riuscito a leggere il materiale. Riprova tra poco.';

/** Nothing from a material leaves the phone for the free AI before the student has agreed to it. */
async function requireMaterialsConsent(): Promise<void> {
  if (!(await hasMaterialsConsent())) throw new ConvertError(MATERIALS_CONSENT_MESSAGE, 'consent_required');
}

async function postAI<T>(path: string, body: unknown): Promise<T> {
  const base = getAIBackendBaseUrl();
  if (!base) throw new ConvertError('Il servizio AI non è configurato su questa versione.');
  await requireMaterialsConsent();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONVERT_TIMEOUT_MS);
  try {
    const response = await fetchWithAuth((auth) =>
      fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth },
        body: JSON.stringify(body),
        signal: controller.signal,
      }),
    );
    if (!response.ok) {
      let error: { error?: unknown; code?: unknown } = {};
      try {
        error = JSON.parse(await response.text());
      } catch {
        // Not JSON (a platform error page): fall through to the generic message.
      }
      throw new ConvertError(
        typeof error.error === 'string' ? error.error : GENERIC,
        typeof error.code === 'string' ? error.code : undefined,
      );
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ConvertError) throw error;
    if (error instanceof AiAuthError) throw new ConvertError(error.message);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ConvertError('Ci sta mettendo troppo. Prova con un file più corto.');
    }
    throw new ConvertError('Controlla la connessione e riprova.');
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Files over the request-body limit go to the private "materials" bucket, in the student's
 * own folder; the backend reads them from there and deletes them. Needs a signed-in student.
 */
async function uploadToStorage(file: File, name: string, mime: string): Promise<string> {
  const { data } = (await supabase?.auth.getSession()) ?? {};
  const userId = data?.session?.user.id;
  if (!supabase || !userId) throw new ConvertError('Accedi per caricare file oltre i 3 MB.', 'auth_required');

  const path = `${userId}/${storageFileName(name)}`;
  const { error } = await supabase.storage
    .from('materials')
    .upload(path, await file.bytes(), { contentType: mime, upsert: false });
  if (error) throw new ConvertError('Non sono riuscito a caricare il file. Controlla la connessione e riprova.');
  return path;
}

/** Best effort: the backend already deletes it, this covers a request that never got there. */
async function removeFromStorage(path: string): Promise<void> {
  try {
    await supabase?.storage.from('materials').remove([path]);
  } catch {
    // Nothing to do: the object is private and empty of meaning to anyone else.
  }
}

export async function convertToMarkdown(source: ConvertSource): Promise<Converted> {
  // Before anything else: a large file would otherwise be uploaded to Storage first.
  await requireMaterialsConsent();
  let body: Record<string, unknown>;
  let format: MaterialFormat;
  let sourceName: string | undefined;

  switch (source.kind) {
    case 'file': {
      const mime = resolveMime(source.mimeType, source.name);
      const problem = fileProblem(mime, source.size);
      if (problem || !mime) throw new ConvertError(problem ?? 'Formato non supportato.');
      let file: File;
      let size: number;
      try {
        file = new File(source.uri);
        size = source.size ?? file.size;
        const sized = fileProblem(mime, size);
        if (sized) throw new ConvertError(sized);
        format = formatOfMime(mime);
        sourceName = source.name;
        if (size > MAX_DIRECT_BYTES) {
          const path = await uploadToStorage(file, source.name, mime);
          try {
            const { markdown } = await postAI<{ markdown?: unknown }>('/api/ai/convert-material', {
              kind: 'storage',
              path,
              mimeType: mime,
            });
            return finish(markdown, format, sourceName);
          } finally {
            await removeFromStorage(path);
          }
        }
        body = { kind: 'file', mimeType: mime, dataBase64: await file.base64() };
      } catch (error) {
        if (error instanceof ConvertError) throw error;
        throw new ConvertError('Non riesco ad aprire il file. Riprova a sceglierlo.');
      }
      break;
    }
    case 'photo':
      body = { kind: 'file', mimeType: source.mimeType, dataBase64: source.base64 };
      format = 'image';
      sourceName = 'Foto';
      break;
    case 'link':
      body = { kind: 'link', url: source.url };
      format = 'link';
      sourceName = source.url;
      break;
    case 'text':
      body = { kind: 'text', text: source.text };
      format = 'text';
      break;
  }

  const { markdown } = await postAI<{ markdown?: unknown }>('/api/ai/convert-material', body);
  return finish(markdown, format, sourceName);
}

function finish(markdown: unknown, format: MaterialFormat, sourceName: string | undefined): Converted {
  if (typeof markdown !== 'string' || markdown.trim().length === 0) {
    throw new ConvertError('Nel materiale non ho trovato testo da leggere.');
  }
  return { markdown, format, sourceName };
}

export type SyllabusItem = { title: string; estimatedHours: number; difficulty: 1 | 2 | 3 | 4 | 5 };

export async function parseSyllabus(input: {
  markdown: string;
  examTitle?: string;
  daysLeft?: number | null;
  hoursPerWeek?: number | null;
}): Promise<SyllabusItem[]> {
  const { topics } = await postAI<{ topics?: unknown }>('/api/ai/syllabus', {
    markdown: input.markdown,
    examTitle: input.examTitle,
    daysLeft: input.daysLeft ?? undefined,
    hoursPerWeek: input.hoursPerWeek ?? undefined,
  });
  if (!Array.isArray(topics) || topics.length === 0) {
    throw new ConvertError('Non trovo argomenti in questo programma.', 'no_topics');
  }
  return topics as SyllabusItem[];
}
