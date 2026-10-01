import type { BadgeTone } from '@/components/ui/badge';
import type { IconName } from '@/components/ui/icon';
import type { CalendarEventKind } from '@/services/calendar.service';
import type { Theme } from '@/constants/theme';

/**
 * How each event kind reads visually — entirely in theme tokens, no new
 * hues. Esami and sessioni share the accent green (a session exists
 * *because of* an exam); scadenze use the existing warning amber, the only
 * non-green kind, for the same "time pressure" meaning it already carries
 * elsewhere in the app. Lezioni are the routine background of a semester,
 * so they stay neutral. Personal reminders ("Promemoria") reuse accent but
 * as an outline dot, not a fill, so they read distinct from esami without a
 * new color.
 */

export type KindMeta = {
  label: string;
  icon: IconName;
  badgeTone: BadgeTone;
  dot: (theme: Theme) => { color: string; filled: boolean; size: number };
  /**
   * The round badge an agenda row leads with. Same three families as the
   * dot, as a wash plus its glyph colour — so a row says what kind of thing
   * it is before you read a word of it. Every row used to lead with an
   * accent-green icon whatever it was, which threw away the distinction
   * `dot` was already making two centimetres above in the grid.
   */
  tint: (theme: Theme) => { background: string; color: string };
};

export const KIND_META: Record<CalendarEventKind, KindMeta> = {
  esame: {
    label: 'Esame',
    icon: 'exam',
    badgeTone: 'accent',
    dot: (theme) => ({ color: theme.colors.accent, filled: true, size: 7 }),
    tint: (theme) => ({ background: theme.colors.accentMuted, color: theme.colors.accent }),
  },
  sessione: {
    label: 'Sessione di studio',
    icon: 'plan',
    badgeTone: 'accent',
    dot: (theme) => ({ color: theme.colors.accent, filled: false, size: 6 }),
    tint: (theme) => ({ background: theme.colors.accentMuted, color: theme.colors.accent }),
  },
  scadenza: {
    label: 'Scadenza',
    icon: 'clock',
    // The warm family's "a deadline is close" meaning — the only non-green
    // kind, same role the amber used to play but now part of the palette.
    badgeTone: 'warm',
    dot: (theme) => ({ color: theme.colors.warm, filled: true, size: 6 }),
    tint: (theme) => ({ background: theme.colors.warmMuted, color: theme.colors.warm }),
  },
  lezione: {
    label: 'Lezione',
    icon: 'book',
    badgeTone: 'neutral',
    dot: (theme) => ({ color: theme.colors.textSubtle, filled: true, size: 5 }),
    tint: (theme) => ({ background: theme.colors.muted, color: theme.colors.textMuted }),
  },
  task: {
    label: 'Promemoria',
    icon: 'check',
    badgeTone: 'accent',
    dot: (theme) => ({ color: theme.colors.accent, filled: false, size: 6 }),
    tint: (theme) => ({ background: theme.colors.accentMuted, color: theme.colors.accent }),
  },
};
