import {
  DOCX_MIME,
  MAX_DIRECT_BYTES,
  MAX_FILE_BYTES,
  fileProblem,
  formatOfMime,
  normalizeLink,
  resolveMime,
  storageFileName,
} from '@/features/materials/source-formats';

describe('source formats', () => {
  it('trusts a known MIME and falls back to the extension for generic or missing ones', () => {
    expect(resolveMime('application/pdf', 'x')).toBe('application/pdf');
    expect(resolveMime('application/octet-stream', 'Appunti.DOCX')).toBe(DOCX_MIME);
    expect(resolveMime(undefined, 'foto.jpg')).toBe('image/jpeg');
    expect(resolveMime('video/mp4', 'lezione.mp4')).toBeNull();
  });

  it('maps a MIME to the stored format', () => {
    expect(formatOfMime('application/pdf')).toBe('pdf');
    expect(formatOfMime(DOCX_MIME)).toBe('word');
    expect(formatOfMime('image/heic')).toBe('image');
  });

  it('refuses unsupported or oversized files, and lets through an unknown size', () => {
    expect(fileProblem(null, 10)).toMatch(/Formato non supportato/);
    expect(fileProblem('application/pdf', MAX_FILE_BYTES + 1)).toMatch(/12 MB/);
    expect(fileProblem('application/pdf', MAX_FILE_BYTES)).toBeNull();
    expect(fileProblem('application/pdf', undefined)).toBeNull();
  });

  it('keeps the direct cap under the storage cap', () => {
    expect(MAX_DIRECT_BYTES).toBeLessThan(MAX_FILE_BYTES);
  });

  it('builds a storage name that the backend accepts', () => {
    const name = storageFileName('Appunti di Fisica (v2) è.pdf', 1730000000000);
    expect(name).toMatch(/^[\w.\- ]+$/);
    expect(name.endsWith('.pdf')).toBe(true);
    expect(storageFileName('???', 1)).toMatch(/^[\w.\- ]+$/);
    expect(storageFileName('x'.repeat(300) + '.pdf', 1).length).toBeLessThan(100);
  });

  it('turns what the student types into an https link, or null', () => {
    expect(normalizeLink('  example.com/appunti ')).toBe('https://example.com/appunti');
    expect(normalizeLink('http://example.com/a')).toBe('https://example.com/a');
    expect(normalizeLink('https://example.com')).toBe('https://example.com/');
    expect(normalizeLink('non un link')).toBeNull();
    expect(normalizeLink('')).toBeNull();
    expect(normalizeLink('localhost')).toBeNull();
  });
});
