import type { MaterialFormat } from '@/types';

/**
 * What the student can hand over, and what the backend (`/api/ai/convert-material`)
 * accepts. Up to `MAX_DIRECT_BYTES` the file travels in the request body (the host
 * refuses bodies over ~4.5 MB and base64 adds a third); bigger ones, up to
 * `MAX_FILE_BYTES`, go through Storage first and need a signed-in student.
 */

export const MAX_DIRECT_BYTES = 3 * 1024 * 1024;
export const MAX_FILE_BYTES = 12 * 1024 * 1024;

/** Object name inside the student's Storage folder: safe characters only, unique per upload. */
export function storageFileName(name: string, now = Date.now()): string {
  const safe = name.replace(/[^\w.\- ]+/g, '_').replace(/\s+/g, ' ').trim().slice(-80) || 'file';
  return `${now.toString(36)}-${safe}`;
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/** MIME types the file picker is told to offer. */
export const PICKER_MIME_TYPES = [
  'application/pdf',
  DOCX_MIME,
  PPTX_MIME,
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'image/heif',
];

const BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  docx: DOCX_MIME,
  pptx: PPTX_MIME,
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};

/** The picker sometimes returns no MIME (or a generic one): fall back to the file extension. */
export function resolveMime(mimeType: string | null | undefined, name: string): string | null {
  const mime = (mimeType ?? '').toLowerCase();
  if (PICKER_MIME_TYPES.includes(mime)) return mime;
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  return BY_EXTENSION[extension] ?? null;
}

export function formatOfMime(mime: string): MaterialFormat {
  if (mime === 'application/pdf') return 'pdf';
  if (mime === DOCX_MIME) return 'word';
  if (mime === PPTX_MIME) return 'powerpoint';
  return 'image';
}

export const FORMAT_LABEL: Record<MaterialFormat, string> = {
  text: 'Testo',
  pdf: 'PDF',
  image: 'Foto',
  word: 'Word',
  powerpoint: 'PowerPoint',
  link: 'Link',
};

/** Italian reason a file cannot be sent, or null when it can. `size` is unknown on some pickers. */
export function fileProblem(mime: string | null, size: number | null | undefined): string | null {
  if (!mime) return 'Formato non supportato. Usa PDF, Word, PowerPoint o un’immagine.';
  if (typeof size === 'number' && size > MAX_FILE_BYTES) {
    return 'Il file supera i 12 MB: dividilo in parti più piccole.';
  }
  return null;
}

/** Adds the scheme the student leaves out; the backend only reads https. Null when it is not a link at all. */
export function normalizeLink(input: string): string | null {
  const value = input.trim();
  if (!value || /\s/.test(value)) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value.replace(/^http:\/\//i, 'https://') : `https://${value}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes('.') ? url.toString() : null;
  } catch {
    return null;
  }
}
