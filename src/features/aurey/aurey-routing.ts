import type { IconName } from '@/components/ui/icon';
import type { AureyContext, AureyScreenContext, AureyThreadScope } from '@/features/aurey/aurey.types';

/**
 * Everything that depends on "where in the app is the student right now" —
 * derived once from `usePathname()`, so no individual screen needs to
 * register itself with Aurey. Keeping this centralized also means the
 * launcher/sheet mounted once at the root layout can reason about every
 * screen without importing anything screen-specific.
 */

// Home shows Aurey in its own shortcut row, so the floating launcher there
// was a second door to the same room, parked over the plan. Calendario and
// its Agenda hide it too: both are read bottom-to-top and end in a list, and
// the bubble parks itself exactly over the last rows of it.
const HIDDEN_EXACT = new Set(['/assistant', '/', '/calendario', '/agenda']);
const HIDDEN_PREFIXES = ['/onboarding', '/add/', '/calendar-event/', '/session/', '/quiz/'];

/**
 * Onboarding, forms and full-screen immersive flows (the study timer, the
 * quiz — asking Aurey for an answer mid-quiz would undercut the same
 * academic-honesty rule her own persona follows) hide the launcher. The
 * fullscreen `/assistant` view hides it too — you're already inside Aurey —
 * and so does Home, which names Aurey in its shortcut row, along with
 * Calendario and Agenda, where it sat on top of the day's last events.
 * Esami and Progressi keep the launcher: there it's the only way in.
 */
export function isAureyHidden(pathname: string): boolean {
  if (HIDDEN_EXACT.has(pathname)) return true;
  return HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function segmentId(pathname: string, prefix: string): string | null {
  if (!pathname.startsWith(prefix)) return null;
  const rest = pathname.slice(prefix.length).split('/')[0];
  return rest ? decodeURIComponent(rest) : null;
}

/** Reads the currently-focused screen straight out of the URL — no per-screen wiring needed. */
export function parseAureyScreenContext(pathname: string): AureyScreenContext {
  switch (pathname) {
    case '/':
      return { screen: 'home' };
    case '/calendario':
      return { screen: 'calendario' };
    case '/esami':
      return { screen: 'esami' };
    case '/progressi':
      return { screen: 'progressi' };
    case '/planner':
      return { screen: 'planner' };
    case '/materials':
      return { screen: 'materiale' };
    case '/settings':
      return { screen: 'impostazioni' };
    case '/profile':
      return { screen: 'profilo' };
    case '/assistant':
      return { screen: 'assistente' };
  }

  const examId = segmentId(pathname, '/exam/');
  if (examId) return { screen: 'esame', examId };

  const topicId = segmentId(pathname, '/topic/');
  if (topicId) return { screen: 'argomento', topicId };

  const sessionId = segmentId(pathname, '/session/');
  if (sessionId) return { screen: 'sessione', sessionId };

  const quizTopicId = segmentId(pathname, '/quiz/');
  if (quizTopicId) return { screen: 'quiz', topicId: quizTopicId };

  return { screen: 'altro' };
}

/** Which thread a message sent from this screen belongs to — an exam/session gets its own focused thread, everything else shares the global one. */
export function scopeForScreen(screen: AureyScreenContext): AureyThreadScope {
  if (screen.examId) return { examId: screen.examId };
  if (screen.sessionId) return { sessionId: screen.sessionId };
  return 'global';
}

const ALWAYS_CHIP = 'Come funziona Examly?';
const MAX_CHIPS = 3;

/** Quick prompts that change with the screen — always includes the one evergreen "how does Examly work" chip. */
export function buildContextualChips(context: AureyContext | null): string[] {
  const chips: string[] = [];
  const screen = context?.screen.screen;

  if (screen === 'esame' && context?.viewedExam) {
    chips.push(`Da dove inizio con ${context.viewedExam.name}?`);
  } else if (screen === 'home' && context?.focusExam) {
    chips.push(`Da dove inizio con ${context.focusExam.name}?`);
  }

  if (screen === 'argomento' && context?.activeTopic) {
    chips.push(`Spiegami ${context.activeTopic.title} in 5 punti`);
  }

  if (screen === 'sessione' && context?.activeTopic) {
    chips.push(`Dammi 3 domande su ${context.activeTopic.title}`);
  }

  if (screen === 'quiz' && context?.activeTopic) {
    chips.push(`Perché sbaglio spesso su ${context.activeTopic.title}?`);
  }

  if (screen === 'calendario') {
    chips.push('Ho saltato una sessione, cosa faccio?');
  }

  if (screen === 'planner') {
    chips.push('Come funziona il Planner AI?');
  }

  if (screen === 'progressi' || screen === 'esami') {
    chips.push('Cosa significa la padronanza?');
  }

  chips.push(ALWAYS_CHIP);

  return Array.from(new Set(chips)).slice(0, MAX_CHIPS);
}

export type AureyOpeningPrompt = {
  /** What the row says — phrased as the student would say it. */
  title: string;
  /** Why it's being offered, in real numbers. Never generic encouragement. */
  hint: string;
  icon: IconName;
  /** The message actually sent when the row is tapped. */
  message: string;
};

/**
 * What an empty Aurey offers instead of a blank page.
 *
 * Every row has to be earned by the student's own data — the weakest topic
 * names itself and says its percentage, the skipped sessions say how many.
 * A suggestion the semester doesn't justify isn't shown at all: three rows
 * of plausible-sounding prompts would make Aurey look attentive while
 * telling the student nothing they didn't already know.
 */
export function buildOpeningPrompts(context: AureyContext | null): AureyOpeningPrompt[] {
  const prompts: AureyOpeningPrompt[] = [];
  if (!context) return prompts;

  const exam = context.viewedExam ?? context.focusExam;

  if (context.todaysPlan.length > 0 || exam) {
    prompts.push({
      title: 'Cosa studio adesso?',
      hint:
        context.todaysPlan.length > 0
          ? `${context.todaysPlan.length} ${context.todaysPlan.length === 1 ? 'attività' : 'attività'} nel piano di oggi`
          : context.dailyMinutesBudget
            ? `Il tuo ritmo è ${context.dailyMinutesBudget} min al giorno`
            : 'Parto dagli esami più vicini',
      icon: 'plan',
      message: 'Cosa studio adesso?',
    });
  }

  const weakest = context.activeTopic ?? context.weakestTopics[0] ?? null;
  if (weakest) {
    prompts.push({
      title: `Spiegami ${weakest.title}`,
      hint: exam
        ? `Sei al ${weakest.masteryPercent}% — è fra i più indietro di ${exam.name}`
        : `Sei al ${weakest.masteryPercent}%`,
      icon: 'topic',
      message: `Spiegami ${weakest.title} in 5 punti`,
    });
  }

  if (context.skippedSessionsCount > 0) {
    prompts.push({
      title: 'Ho saltato delle sessioni',
      hint: `${context.skippedSessionsCount} da recuperare: posso rimettere a posto il piano`,
      icon: 'calendar',
      message: 'Ho saltato delle sessioni, puoi rimettere a posto il piano?',
    });
  }

  if (prompts.length === 0) {
    prompts.push({
      title: ALWAYS_CHIP,
      hint: 'Te lo spiego in mezzo minuto',
      icon: 'sparkle',
      message: ALWAYS_CHIP,
    });
  }

  return prompts.slice(0, 3);
}

/**
 * The one line that says what Aurey is grounded on right now, so an answer
 * about "il tuo esame" can be checked against which exam she actually has
 * in hand. `null` when there's nothing to stand on — better an absent line
 * than a reassuring one that means nothing.
 */
export function buildGroundingLine(context: AureyContext | null): string | null {
  if (!context) return null;

  if (context.activeTopic) {
    return `${context.activeTopic.title} · ${context.activeTopic.masteryPercent}%`;
  }

  const exam = context.viewedExam ?? context.focusExam;
  if (!exam) return null;

  const days = exam.daysLeft;
  if (days < 0) return exam.name;
  return `${exam.name} · ${days === 0 ? 'oggi' : `${days} ${days === 1 ? 'giorno' : 'giorni'}`}`;
}
