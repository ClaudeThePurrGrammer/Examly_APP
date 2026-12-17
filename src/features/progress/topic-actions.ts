import { router } from 'expo-router';

import { hapticFor } from '@/components/ui/haptics';
import { ensureSessionForTopic, completeSession } from '@/services/sessions.service';
import type { Topic } from '@/types';
import { toISODate } from '@/utils/date';

/** Default length for a review started straight from a list, matching the topic screen. */
const DEFAULT_REVIEW_MINUTES = 25;

/** Today's slot for this topic: reused when it already exists, so a double tap never duplicates it. */
function ensureTodaySession(topic: Topic) {
  return ensureSessionForTopic({
    topicId: topic.id,
    examId: topic.examId,
    title: `Ripassa ${topic.title}`,
    date: toISODate(new Date()),
    durationMinutes: DEFAULT_REVIEW_MINUTES,
  });
}

/** Opens a timed session on this topic, creating today's slot if there isn't one. */
export async function studyTopic(topic: Topic): Promise<void> {
  const session = await ensureTodaySession(topic);
  router.push({ pathname: '/session/[sessionId]', params: { sessionId: session.id } });
}

/** Starts the quiz of a topic. */
export function openTopicQuiz(topic: Topic): void {
  router.push({ pathname: '/quiz/[topicId]', params: { topicId: topic.id } });
}

/**
 * "Ripassato" records a completed session for today. It deliberately does
 * *not* move the mastery percentage: only a quiz does that, and that rule is
 * the whole reason the number means anything (see the app guide). A button
 * that quietly inflated it would make preparation unfalsifiable.
 */
export async function markTopicReviewed(topic: Topic): Promise<void> {
  const session = await ensureTodaySession(topic);
  await completeSession(session.id);
  void hapticFor('completed');
}
