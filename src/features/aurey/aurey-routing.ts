import type { IconName } from '@/components/ui/icon';
import type { AureyContext, AureyScreenContext, AureyThreadScope } from '@/features/aurey/aurey.types';

/**
 * Everything that depends on "where in the app is the student right now" —
 * derived once from `usePathname()`, so no individual screen needs to
 * register itself with Aurey. Keeping this centralized also means the
 * launcher/sheet mounted once at the root layout can reason about every
 * screen without importing anything screen-specific.
 */

// The four tab roots have Aurey's orb beside the tab bar (v2), so the
// floating bubble there would be a second door to the same room, parked over
// the last rows of each list. Agenda hides it for the same reason.
const HIDDEN_EXACT = new Set([
  '/assistant',
  '/assistant-style',
  '/',
  '/calendario',
  '/agenda',
  '/esami',
  '/progressi',
  // Profile: the white bubble over the hero card adds nothing there.
  '/profile',
  // The paywall is a decision screen: Aurey's bubble would only pull the eye away.
  '/paywall',
  // The free timer has Aurey's own button beside its controls: the bubble would be a second door.
  '/timer',
  // Programma and Materiale are step-by-step flows with their button pinned at the bottom, right where
  // the bubble sits: it would cover the one thing to press.
  '/program',
  '/materials',
]);
const HIDDEN_PREFIXES = ['/onboarding', '/add/', '/calendar-event/', '/session/', '/quiz/'];

/**
 * Onboarding, forms and full-screen immersive flows (the study timer, the
 * quiz — asking Aurey for an answer mid-quiz would undercut the same
 * academic-honesty rule her own persona follows) hide the launcher. The
 * fullscreen `/assistant` view hides it too — you're already inside Aurey —
 * and so do the tab roots, where the orb next to the tab bar replaces it. Pushed
 * pages (an exam, a topic) keep the launcher; the two step flows (Programma,
 * Materiale) hide it, as their pinned button would sit under it.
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

/** Which thread a message sent from this screen belongs to — an exam/topic/session gets its own focused thread, everything else shares the global one. */
export function scopeForScreen(screen: AureyScreenContext): AureyThreadScope {
  if (screen.examId) return { examId: screen.examId };
  if (screen.sessionId) return { sessionId: screen.sessionId };
  if (screen.topicId) return { topicId: screen.topicId };
  return 'global';
}

/**
 * The storage key of a scope's thread. Lives here (pure, no storage import) so
 * the key format — which is persisted — can be pinned by a test. The three
 * pre-existing prefixes must never change, or saved threads would be orphaned.
 */
export function scopeKey(scope: AureyThreadScope): string {
  if (scope === 'global') return 'global';
  if ('examId' in scope) return `exam:${scope.examId}`;
  if ('topicId' in scope) return `topic:${scope.topicId}`;
  return `session:${scope.sessionId}`;
}

/** The `/assistant` route params that reopen the same thread (inverse of `scopeFromParams`). */
export function scopeToParams(scope: AureyThreadScope): Record<string, string> {
  if (scope === 'global') return {};
  if ('examId' in scope) return { scopeType: 'exam', scopeId: scope.examId };
  if ('topicId' in scope) return { scopeType: 'topic', scopeId: scope.topicId };
  return { scopeType: 'session', scopeId: scope.sessionId };
}

export function scopeFromParams(scopeType?: string, scopeId?: string): AureyThreadScope {
  if (!scopeId) return 'global';
  if (scopeType === 'exam') return { examId: scopeId };
  if (scopeType === 'topic') return { topicId: scopeId };
  if (scopeType === 'session') return { sessionId: scopeId };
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

  // Fullscreen Aurey (global scope): the board offers exactly these two, each
  // only when the data behind it exists.
  if (screen === 'assistente') {
    const exam = context?.viewedExam ?? context?.focusExam;
    if (exam) chips.push(`Da dove inizio con ${exam.name}?`);
    if ((context?.skippedSessionsCount ?? 0) > 0) chips.push('Ho saltato una sessione, cosa faccio?');
    if (chips.length > 0) return chips.slice(0, MAX_CHIPS);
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

  // Screen-specific rows go first, then the generic ones fill what is left.
  const specific = buildScreenPrompts(context);
  if (specific.length >= 2) return specific.slice(0, 3);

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

  const seen = new Set(specific.map((prompt) => prompt.title));
  return [...specific, ...prompts.filter((prompt) => !seen.has(prompt.title))].slice(0, 3);
}

/**
 * Rows that only make sense on one tab (docs/revamp/AUREY-QUICK.md §2.4). Each
 * hint comes from a field `AureyContext` really has: where the context has no
 * weekly or streak data the row is simply not offered, not guessed.
 */
function buildScreenPrompts(context: AureyContext): AureyOpeningPrompt[] {
  const prompts: AureyOpeningPrompt[] = [];
  const screen = context.screen.screen;

  if (screen === 'calendario') {
    if (context.dailyMinutesBudget) {
      prompts.push({
        title: 'Come organizzo la settimana?',
        hint: `Il tuo ritmo è ${context.dailyMinutesBudget} min al giorno`,
        icon: 'calendar',
        message: 'Come organizzo la settimana?',
      });
    }
    if (context.skippedSessionsCount > 0) {
      prompts.push({
        title: 'Ho saltato delle sessioni',
        hint: `${context.skippedSessionsCount} da recuperare`,
        icon: 'plan',
        message: 'Ho saltato delle sessioni, puoi rimettere a posto il piano?',
      });
    }
  }

  if (screen === 'esami') {
    const exam = context.focusExam;
    if (exam && exam.daysLeft >= 0) {
      prompts.push({
        title: `Da dove inizio con ${exam.name}?`,
        hint:
          exam.daysLeft === 0
            ? 'È oggi'
            : `${exam.daysLeft} ${exam.daysLeft === 1 ? 'giorno' : 'giorni'} all'esame`,
        icon: 'exam',
        message: `Da dove inizio con ${exam.name}?`,
      });
    }
    const weakest = context.weakestTopics[0];
    if (weakest) {
      prompts.push({
        title: 'Quale argomento è più indietro?',
        hint: `${weakest.title} è al ${weakest.masteryPercent}%`,
        icon: 'topic',
        message: 'Quale argomento è più indietro e come lo recupero?',
      });
    }
  }

  if (screen === 'progressi') {
    const weakest = context.weakestTopics[0];
    if (weakest) {
      prompts.push({
        title: 'Cosa miglioro questa settimana?',
        hint: `${weakest.title} è al ${weakest.masteryPercent}%`,
        icon: 'topic',
        message: 'Cosa posso migliorare questa settimana?',
      });
    }
    if (context.skippedSessionsCount > 0) {
      prompts.push({
        title: 'Come recupero il ritmo?',
        hint: `${context.skippedSessionsCount} sessioni da recuperare`,
        icon: 'plan',
        message: 'Come recupero il ritmo dopo le sessioni saltate?',
      });
    }
  }

  return prompts;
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
