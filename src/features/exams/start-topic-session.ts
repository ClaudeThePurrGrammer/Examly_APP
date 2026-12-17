import { router } from 'expo-router';

import { isExamMissingMaterial } from '@/services/exam-setup.service';
import { ensureSessionForTopic } from '@/services/sessions.service';
import type { Exam, Topic } from '@/types';
import { toISODate } from '@/utils/date';

/** Default focus length when starting straight from a topic, matching the product's own example. */
const DEFAULT_SESSION_MINUTES = 25;

/**
 * Same contract everywhere a topic can be studied from: one planned session
 * on this topic, today, reused if it already exists, then straight into it.
 *
 * An exam with no programme and no material only has the generic stand-in topics, which Aurey cannot order:
 * studying them would be studying nothing in particular, so the programme comes first.
 */
export async function startTopicSession(exam: Exam, topic: Topic): Promise<void> {
  if (await isExamMissingMaterial(exam)) {
    router.push({ pathname: '/program', params: { examId: exam.id } });
    return;
  }
  const session = await ensureSessionForTopic({
    topicId: topic.id,
    examId: exam.id,
    title: `Ripassa ${topic.title}`,
    date: toISODate(new Date()),
    durationMinutes: DEFAULT_SESSION_MINUTES,
  });
  router.push({ pathname: '/session/[sessionId]', params: { sessionId: session.id } });
}
