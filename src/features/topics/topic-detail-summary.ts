// API for the v2 topic detail (pure, `today` = local `YYYY-MM-DD`):
//   summarizeTopicDetail(input: TopicDetailInput, today: ISODate): TopicDetailSummary
// Load threads with `listThreads()` (aurey-store), attempts with `getQuizAttempts()` (quiz-scoring).

import { sessionConversationLabel, topicMasterySummary } from '@/constants/copy';
import type { AureyThread } from '@/features/aurey/aurey.types';
import { topicStatus, type TopicStatus } from '@/services/progress.service';
import { findUpcomingSessionsForTopic } from '@/services/study-plan.service';
import type { Exam, ISODate, Material, QuizAttempt, StudyPreferences, StudySession, Topic } from '@/types';
import { formatExamDate, fromISODate } from '@/utils/date';

export type TopicDetailInput = {
  topic: Topic;
  /** Null when the exam was deleted: no plan, so no upcoming sessions. */
  exam: Exam | null;
  /** All topics; the plan needs the exam's other ones to know this topic's slot. */
  topics: Topic[];
  preferences: StudyPreferences;
  sessions: StudySession[];
  threads: AureyThread[];
  quizAttempts: QuizAttempt[];
  materials: Material[];
};

export type TopicConversation = {
  sessionId: string;
  /** "Sessione del 1 ottobre". */
  label: string;
  updatedAt: string;
};

export type TopicDetailSummary = {
  /** 0–100, the "padronanza" ring. */
  percent: number;
  status: TopicStatus;
  /** "Necessita attenzione" / "In corso" / "Consolidato". */
  statusLabel: string;
  summary: string;
  /** False until a quiz is taken: the "non verificato" state. */
  verified: boolean;
  /** Upcoming days in the plan for this topic, as the screen showed before v2. */
  upcomingSessions: { date: ISODate; durationMinutes: number }[];
  /** Newest first. */
  conversations: TopicConversation[];
  materialCount: number;
};

/**
 * Aurey threads have no topic scope (`'global' | examId | sessionId`): a
 * topic's conversations are the non-empty threads of its own sessions.
 */
export function topicConversations(
  topicId: string,
  sessions: StudySession[],
  threads: AureyThread[],
): TopicConversation[] {
  const sessionsById = new Map(
    sessions.filter((session) => session.topicId === topicId).map((session) => [session.id, session]),
  );
  return threads
    .flatMap((thread) => {
      if (thread.scope === 'global' || !('sessionId' in thread.scope) || thread.messages.length === 0)
        return [];
      const session = sessionsById.get(thread.scope.sessionId);
      if (!session) return [];
      return [
        {
          sessionId: session.id,
          label: sessionConversationLabel(formatExamDate(session.date)),
          updatedAt: thread.updatedAt,
        },
      ];
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function summarizeTopicDetail(input: TopicDetailInput, today: ISODate): TopicDetailSummary {
  const { topic, exam } = input;
  const percent = Math.round((topic.mastery / 4) * 100);
  const { label, status } = topicStatus(topic.mastery);
  const examTopics = exam ? input.topics.filter((candidate) => candidate.examId === exam.id) : [];

  return {
    percent,
    status,
    statusLabel: label,
    summary: topicMasterySummary(percent),
    verified: input.quizAttempts.some((attempt) => attempt.topicId === topic.id),
    upcomingSessions: exam
      ? findUpcomingSessionsForTopic(
          topic,
          exam,
          examTopics,
          input.preferences,
          fromISODate(today) ?? new Date(),
        )
      : [],
    conversations: topicConversations(topic.id, input.sessions, input.threads),
    materialCount: input.materials.filter((material) => material.topicId === topic.id).length,
  };
}
