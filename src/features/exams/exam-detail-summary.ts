// API for the v2 exam detail (pure, `today` = local `YYYY-MM-DD`):
//   summarizeExamDetail(exam: Exam, topics: Topic[], today: ISODate): ExamDetailSummary

import {
  examCountdown,
  examTopicsSectionTitle,
  paceLineByDate,
  showAllTopicsLabel,
  topicMasterySummary,
} from '@/constants/copy';
import { computeExamPace } from '@/features/exams/exam-pace';
import { computeExamProgress, topicStatus, type TopicStatus } from '@/services/progress.service';
import { comparePlanPriority } from '@/services/study-plan.service';
import type { Exam, ISODate, Topic } from '@/types';
import { formatDayMonthYear, formatExamDate, fromISODate } from '@/utils/date';

/** Rows shown before "Mostra tutti (N)". */
export const VISIBLE_TOPIC_ROWS = 6;

export type ExamTopicRow = {
  topic: Topic;
  /** 0–100. */
  percent: number;
  /** Lit ticks out of 4: the mastery itself. */
  ticks: number;
  status: TopicStatus;
  /** "Necessita attenzione" / "In corso" / "Consolidato"; warm only for `attenzione`. */
  statusLabel: string;
};

export type ExamDetailSummary = {
  /** 0–100, the "pronto" ring. */
  percent: number;
  daysLeft: number;
  /** "26 giorni", "Domani", "Oggi", "Passato". */
  countdown: string;
  /** "29 ottobre 2026". */
  dateLong: string;
  /** "12 argomenti da consolidare entro il 29 ottobre". */
  paceLine: string;
  /** The "In ritardo" pill (exam-pace.ts rule). */
  behind: boolean;
  summaryLine: string;
  /** "Da riprendere" or "Argomenti". */
  sectionTitle: string;
  /** Every topic, weakest first. */
  topics: ExamTopicRow[];
  /** The first `VISIBLE_TOPIC_ROWS`; render `topics` once expanded. */
  visibleTopics: ExamTopicRow[];
  /** "Mostra tutti (12)", or null when everything already fits. */
  showAllLabel: string | null;
};

export function toTopicRow(topic: Topic): ExamTopicRow {
  const { label, status } = topicStatus(topic.mastery);
  return {
    topic,
    percent: Math.round((topic.mastery / 4) * 100),
    ticks: topic.mastery,
    status,
    statusLabel: label,
  };
}

export function summarizeExamDetail(exam: Exam, topics: Topic[], today: ISODate): ExamDetailSummary {
  const now = fromISODate(today) ?? new Date();
  const examTopics = topics.filter((topic) => topic.examId === exam.id);
  const progress = computeExamProgress(exam, examTopics, now);
  const pace = computeExamPace(exam, examTopics, now);
  const percent = Math.round(progress.completion * 100);
  const examDate = fromISODate(exam.date);
  const rows = [...examTopics].sort(comparePlanPriority).map(toTopicRow);

  return {
    percent,
    daysLeft: progress.daysLeft,
    countdown: examCountdown(progress.daysLeft),
    dateLong: examDate ? formatDayMonthYear(examDate) : exam.date,
    paceLine: paceLineByDate(pace.toConsolidate, examTopics.length, formatExamDate(exam.date)),
    behind: pace.behind,
    // The v2 board reuses the topic sentence for the exam (designer's text).
    summaryLine: topicMasterySummary(percent),
    sectionTitle: examTopicsSectionTitle(pace.toConsolidate),
    topics: rows,
    visibleTopics: rows.slice(0, VISIBLE_TOPIC_ROWS),
    showAllLabel: rows.length > VISIBLE_TOPIC_ROWS ? showAllTopicsLabel(rows.length, false) : null,
  };
}
