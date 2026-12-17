import type { AureyMarkVariant } from '@/types';

export const DEFAULT_MARK_VARIANT: AureyMarkVariant = 'filo';

export const MARK_VARIANTS: { id: AureyMarkVariant; name: string; description: string }[] = [
  { id: 'filo', name: 'Filo', description: 'La spirale di Examly. Mentre pensa, gira.' },
  {
    id: 'scintilla',
    name: 'Scintilla',
    description: 'Una spirale con una scintilla. Gira la spirale, la scintilla resta ferma.',
  },
  {
    id: 'fumetto',
    name: 'Fumetto',
    description: 'La spirale dentro un fumetto. Il fumetto resta fermo, gira solo la spirale.',
  },
  {
    id: 'alba',
    name: 'Alba',
    description: 'Tre archi come un’alba. Mentre pensa, i due archi si muovono in versi opposti.',
  },
];

/** Whatever was stored (older build, corrupted value) falls back to the default look. */
export function parseMarkVariant(raw: unknown): AureyMarkVariant {
  return MARK_VARIANTS.some((variant) => variant.id === raw)
    ? (raw as AureyMarkVariant)
    : DEFAULT_MARK_VARIANT;
}

type Point = [number, number];

/**
 * The boards draw every look in a 100x100 box: the moving part sits in a
 * `<g transform="translate(t) scale(s) translate(-o)">` and spins around the
 * centre of its own bounding box (`transform-box: fill-box`). `bbox` is that
 * box in the group's local coordinates (stroke excluded, as CSS does), so the
 * pivot in box coordinates is derived instead of guessed — the Filo's pivot is
 * not (50, 50) because its end dot widens the box to the left.
 */
type MarkGeometry = {
  transform: { t: Point; s: number; o: Point } | null;
  bbox: { x0: number; y0: number; x1: number; y1: number };
};

export const MARK_GEOMETRY: Record<AureyMarkVariant, MarkGeometry> = {
  // Spiral (x 32..68, y 35..68) plus the end dot (circle r4.4 at 32,50).
  filo: {
    transform: { t: [50, 50], s: 1.5, o: [50, 51.5] },
    bbox: { x0: 27.6, y0: 35, x1: 68, y1: 68 },
  },
  // Five half-turns only (x 38..68, y 35..62); the spark is a fixed layer.
  scintilla: {
    transform: { t: [46, 55], s: 1.45, o: [53, 48.5] },
    bbox: { x0: 38, y0: 35, x1: 68, y1: 62 },
  },
  fumetto: {
    transform: { t: [50, 47], s: 1.12, o: [50, 51.5] },
    bbox: { x0: 32, y0: 35, x1: 68, y1: 68 },
  },
  // Both arcs are full circles around (50, 64); no group transform.
  alba: { transform: null, bbox: { x0: 18, y0: 32, x1: 82, y1: 96 } },
};

/** The SVG `transform` of the spiral group, or undefined when the look has none. */
export function markGroupTransform(variant: AureyMarkVariant): string | undefined {
  const tf = MARK_GEOMETRY[variant].transform;
  return tf
    ? `translate(${tf.t[0]} ${tf.t[1]}) scale(${tf.s}) translate(${-tf.o[0]} ${-tf.o[1]})`
    : undefined;
}

/** Rotation pivot in the 100x100 box, 0..100 on both axes (so it doubles as a percentage). */
export function markPivot(variant: AureyMarkVariant): Point {
  const { transform, bbox } = MARK_GEOMETRY[variant];
  const cx = (bbox.x0 + bbox.x1) / 2;
  const cy = (bbox.y0 + bbox.y1) / 2;
  if (!transform) return [cx, cy];
  const { t, s, o } = transform;
  return [t[0] + s * (cx - o[0]), t[1] + s * (cy - o[1])];
}
