import { MAX_STORAGE_BYTES } from './to-markdown';

/**
 * Reads and removes the objects of the private "materials" bucket with the service role.
 * The caller has already proved the path belongs to the signed-in user (ownedStoragePath),
 * because the service role bypasses the bucket's policies.
 */

export class StorageFileError extends Error {
  constructor(
    readonly code: 'missing' | 'too_large' | 'unavailable',
    message: string,
  ) {
    super(message);
    this.name = 'StorageFileError';
  }
}

function config(): { url: string; key: string } {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new StorageFileError('unavailable', 'Storage non configurato.');
  return { url, key };
}

const objectUrl = (base: string, path: string) =>
  `${base}/storage/v1/object/materials/${path.split('/').map(encodeURIComponent).join('/')}`;

export async function downloadMaterial(path: string): Promise<Buffer> {
  const { url, key } = config();
  const response = await fetch(objectUrl(url, path), {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 404 || response.status === 400) {
    throw new StorageFileError('missing', 'File non trovato: caricalo di nuovo.');
  }
  if (!response.ok) throw new StorageFileError('unavailable', `Storage HTTP ${response.status}`);
  if (Number(response.headers.get('content-length') ?? 0) > MAX_STORAGE_BYTES) {
    throw new StorageFileError('too_large', 'Il file supera i 12 MB.');
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_STORAGE_BYTES) throw new StorageFileError('too_large', 'Il file supera i 12 MB.');
  return buffer;
}

/** Best effort: a failed delete is logged and never changes the answer the student gets. */
export async function deleteMaterial(path: string): Promise<void> {
  try {
    const { url, key } = config();
    const response = await fetch(objectUrl(url, path), {
      method: 'DELETE',
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.warn(`[convert] cancellazione storage HTTP ${response.status}`);
  } catch (error) {
    console.warn('[convert] cancellazione storage fallita', error instanceof Error ? error.message : 'errore');
  }
}
