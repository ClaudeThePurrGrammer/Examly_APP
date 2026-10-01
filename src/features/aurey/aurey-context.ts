import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import type { AureyContext, AureyScreenContext } from '@/features/aurey/aurey.types';
import { pickFocusExam } from '@/services/deterministic-plan';
import { getPreferences } from '@/services/preferences.service';
import { getExams } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { ensureTopicsForExams, sortByPriority } from '@/services/topics.service';
import { daysUntil, fromISODate, toISODate } from '@/utils/date';

/**
 * Builds Aurey's grounding context for whichever screen it was opened from,
 * reduced to only the fields her system prompt actually needs (docs: never
 * the whole database).
 */
export function useAureyContext(screen: AureyScreenContext): AureyContext | null {
  const [context, setContext] = useState<AureyContext | null>(null);

  const load = useCallback(async () => {
    const [exams, sessions, preferences] = await Promise.all([
      getExams(),
      getSessions(),
      getPreferences(),
    ]);
    const topics = await ensureTopicsForExams(exams);

    const today = toISODate(new Date());
    const todayDate = fromISODate(today) ?? new Date();

    const focusExamEntity = pickFocusExam(exams, today);
    const focusExam = focusExamEntity
      ? {
          id: focusExamEntity.id,
          name: focusExamEntity.name,
          daysLeft: daysUntil(focusExamEntity.date, todayDate),
        }
      : null;

    const weakestTopics = focusExamEntity
      ? sortByPriority(topics.filter((topic) => topic.examId === focusExamEntity.id))
          .slice(0, 3)
          .map((topic) => ({ title: topic.title, masteryPercent: Math.round((topic.mastery / 4) * 100) }))
      : [];

    // A study session's own URL only carries `sessionId` — the topic/exam
    // it belongs to come from the session record itself, not the route.
    const activeSessionEntity = screen.sessionId
      ? (sessions.find((session) => session.id === screen.sessionId) ?? null)
      : null;
    const activeSession = activeSessionEntity
      ? {
          id: activeSessionEntity.id,
          title: activeSessionEntity.title,
          durationMinutes: activeSessionEntity.durationMinutes,
        }
      : null;

    const topicIdToResolve = screen.topicId ?? activeSessionEntity?.topicId;
    const activeTopicEntity = topicIdToResolve
      ? (topics.find((topic) => topic.id === topicIdToResolve) ?? null)
      : null;
    const activeTopic = activeTopicEntity
      ? {
          id: activeTopicEntity.id,
          title: activeTopicEntity.title,
          masteryPercent: Math.round((activeTopicEntity.mastery / 4) * 100),
        }
      : null;

    const examIdToResolve = screen.examId ?? activeSessionEntity?.examId;
    const viewedExamEntity = examIdToResolve
      ? (exams.find((exam) => exam.id === examIdToResolve) ?? null)
      : null;
    const viewedExam = viewedExamEntity
      ? {
          id: viewedExamEntity.id,
          name: viewedExamEntity.name,
          daysLeft: daysUntil(viewedExamEntity.date, todayDate),
        }
      : null;

    const todaysPlan = sessions
      .filter((session) => session.date === today && session.status === 'planned')
      .map((session) => session.title);

    setContext({
      screen,
      focusExam,
      viewedExam,
      activeTopic,
      activeSession,
      weakestTopics,
      skippedSessionsCount: sessions.filter((session) => session.status === 'skipped').length,
      dailyMinutesBudget: preferences.dailyMinutes,
      todaysPlan,
    });
  }, [screen.screen, screen.examId, screen.topicId, screen.sessionId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return context;
}
