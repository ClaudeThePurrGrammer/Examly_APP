/** Shortest text the analysis accepts, counted on the trimmed string. */
export const MIN_CHARS = 20;

// Indexed by difficulty 1–5 (`DIFFICULTY_LABELS[d - 1]`).
export const DIFFICULTY_LABELS = ['Introduttivo', 'Facile', 'Intermedio', 'Avanzato', 'Molto avanzato'];

/** Board "Materiali": the text "Prova con un esempio" pastes. */
export const SAMPLE_TEXT =
  'La distribuzione normale è simmetrica rispetto alla media μ; la deviazione standard σ ne regola l’ampiezza. Circa il 68% dei valori cade entro una deviazione standard dalla media e il 95% entro due. Standardizzando una variabile X con Z = (X − μ)/σ si ottiene la normale standard, che si legge sulle tabelle.';

/** Title shown in lists: the first non-empty line, since the screen doesn't ask for one. */
export function materialTitle(text: string): string {
  const firstLine = text.split('\n').find((line) => line.trim().length > 0) ?? '';
  return firstLine.trim().slice(0, 80);
}

/** One-line preview of the analysed text for the "Materiale analizzato" row. */
export function materialPreview(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export function counterLabel(length: number): string {
  if (length === 0) return 'Nessun testo';
  return length >= MIN_CHARS
    ? `${length} caratteri · pronto`
    : `${length} caratteri · ne servono almeno ${MIN_CHARS}`;
}
