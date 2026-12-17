import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/**
 * Pure helpers behind /api/ai/convert-material: what the server accepts, how
 * Office files and web pages become plain text, and the guard that keeps the
 * "paste a link" feature from being used to reach the server's own network.
 */

/**
 * Sent to the model as they are (base64 next to the prompt): PDFs through OpenRouter's free PDF parser,
 * images to a free vision model. OpenRouter takes PNG, JPEG, WebP and GIF images, not HEIC.
 */
export const MODEL_FILE_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif']);

/** iPhone photos: accepted by the app's picker, but no free model can read them. */
export const HEIC_MIME = new Set(['image/heic', 'image/heif']);

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/**
 * Vercel functions reject request bodies over ~4.5 MB and base64 adds a third,
 * so a file must stay under ~3 MB raw. Bigger ones need Storage (next step).
 */
export const MAX_FILE_BYTES = 3 * 1024 * 1024;
export const MAX_BASE64_CHARS = Math.ceil((MAX_FILE_BYTES * 4) / 3) + 8;
/**
 * Files uploaded to Storage skip the body limit; this is what the backend then hands to
 * the model inline (base64 adds a third).
 * [Unverified] OpenRouter's own limit on a request's size is not documented on the pages read.
 */
export const MAX_STORAGE_BYTES = 12 * 1024 * 1024;

/** A Storage object path the app may ask for: "<user id>/<file>", no traversal, no odd characters. */
export function ownedStoragePath(path: unknown, userId: string): string | null {
  if (typeof path !== 'string' || path.length > 300) return null;
  if (!path.startsWith(`${userId}/`)) return null;
  const rest = path.slice(userId.length + 1);
  if (!rest || rest.includes('/') || rest.includes('..') || !/^[\w.\- ]+$/.test(rest)) return null;
  return path;
}

/** Text handed to the model, whatever its origin. */
export const MAX_SOURCE_CHARS = 120_000;
export const MAX_LINK_BYTES = 2 * 1024 * 1024;

export function decodeEntities(text: string): string {
  const named: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
  };
  return text
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, (m) => named[m] ?? m)
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)));
}

/** Visible text of an HTML page, one block per line. Not a parser: good enough to feed a model. */
export function htmlToText(html: string): string {
  const body = html
    .replace(/<(script|style|noscript|svg|head|nav|footer|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|section|article|li|tr|h[1-6]|br|ul|ol|table|blockquote)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(body)
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/** Paragraph text of a WordprocessingML or DrawingML fragment (`<w:t>` / `<a:t>` runs). */
export function xmlRunsToText(xml: string): string {
  return decodeEntities(
    xml
      .replace(/<\/(w:p|a:p)>/g, '\n')
      .replace(/<(w:tab|w:br)\b[^>]*\/>/g, ' ')
      .replace(/<(?!\/?(?:w:t|a:t)\b)[^>]+>/g, '')
      .replace(/<\/?(?:w:t|a:t)\b[^>]*>/g, ''),
  )
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Text of a .docx or .pptx (both are zip files of XML). Slides come out as
 * "## Slide N" blocks so the model keeps the order. Uses jszip, loaded only
 * here so the other formats never pay for it.
 */
export async function officeToText(buffer: Buffer, mimeType: string): Promise<string> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(buffer);

  if (mimeType === DOCX_MIME) {
    const file = zip.file('word/document.xml');
    if (!file) throw new Error('docx senza word/document.xml');
    return xmlRunsToText(await file.async('string'));
  }

  const slides = Object.keys(zip.files)
    .map((name) => ({ name, n: /^ppt\/slides\/slide(\d+)\.xml$/.exec(name)?.[1] }))
    .filter((entry): entry is { name: string; n: string } => entry.n !== undefined)
    .sort((a, b) => Number(a.n) - Number(b.n));
  if (slides.length === 0) throw new Error('pptx senza diapositive');

  const parts: string[] = [];
  for (const slide of slides) {
    const text = xmlRunsToText(await zip.file(slide.name)!.async('string'));
    if (text) parts.push(`## Slide ${slide.n}\n${text}`);
  }
  return parts.join('\n\n');
}

// --- Links ------------------------------------------------------------------

export class LinkError extends Error {
  constructor(
    readonly code: 'invalid_url' | 'private_address' | 'unsupported_link' | 'fetch_failed',
    message: string,
  ) {
    super(message);
    this.name = 'LinkError';
  }
}

/** True for loopback, private, link-local, CGNAT and other non-public addresses (IPv4 and IPv6). */
export function isPrivateAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    const [a, b] = address.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (family === 6) {
    const lower = address.toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
    if (mapped) return isPrivateAddress(mapped[1]);
    return (
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe8') ||
      lower.startsWith('fe9') ||
      lower.startsWith('fea') ||
      lower.startsWith('feb')
    );
  }
  return true; // not an IP at all: treat as unsafe
}

const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com)$/i;

/** Parses and vets a user-supplied link; resolves its host and rejects anything that lands on a private address. */
export async function assertPublicUrl(
  raw: string,
  resolve: (host: string) => Promise<string[]> = async (host) =>
    (await lookup(host, { all: true })).map((entry) => entry.address),
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new LinkError('invalid_url', 'Il link non è valido.');
  }
  if (url.protocol !== 'https:') {
    throw new LinkError('invalid_url', 'Sono accettati solo link che iniziano con https://.');
  }
  if (url.username || url.password) throw new LinkError('invalid_url', 'Il link non è valido.');
  if (VIDEO_HOSTS.test(url.hostname)) {
    throw new LinkError('unsupported_link', 'I link ai video non sono ancora supportati.');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new LinkError('private_address', 'Questo indirizzo non è raggiungibile.');
  }
  const addresses = isIP(host) ? [host] : await resolve(host).catch(() => []);
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new LinkError('private_address', 'Questo indirizzo non è raggiungibile.');
  }
  return url;
}

/**
 * Downloads a public page and returns its visible text. Redirects are followed by hand
 * (max 3) so every hop is vetted again. [Unverified] A DNS answer can still change
 * between this check and the actual connection (DNS rebinding); the residual risk is
 * accepted because the response is only ever fed to the model, never returned raw.
 */
export async function fetchLinkText(
  raw: string,
  fetcher: typeof fetch = fetch,
  resolve?: (host: string) => Promise<string[]>,
): Promise<string> {
  let url = await assertPublicUrl(raw, resolve);
  for (let hop = 0; hop < 4; hop++) {
    const response = await fetcher(url, {
      redirect: 'manual',
      headers: { 'user-agent': 'ExamlyBot/1.0 (+study materials)', accept: 'text/html,text/plain' },
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new LinkError('fetch_failed', 'Non riesco a leggere questo link.');
      url = await assertPublicUrl(new URL(location, url).toString(), resolve);
      continue;
    }
    if (!response.ok) throw new LinkError('fetch_failed', 'Non riesco a leggere questo link.');
    const type = response.headers.get('content-type') ?? '';
    if (!/^(text\/html|text\/plain|application\/xhtml)/i.test(type)) {
      throw new LinkError('unsupported_link', 'Il link non porta a una pagina di testo.');
    }
    // Checked before reading: `text()` would load the whole body into memory first.
    if (Number(response.headers.get('content-length') ?? 0) > MAX_LINK_BYTES * 4) {
      throw new LinkError('fetch_failed', 'La pagina è troppo grande.');
    }
    const body = (await response.text()).slice(0, MAX_LINK_BYTES);
    return /text\/plain/i.test(type) ? body : htmlToText(body);
  }
  throw new LinkError('fetch_failed', 'Il link rimanda troppe volte altrove.');
}
