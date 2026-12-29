/**
 * Pure helpers for saving a quiz submission. No Deno or network imports, so
 * the app's test suite can check the saved fields against the live schema
 * (see src/test/quizSubmissionSchema.test.ts).
 *
 * Every key returned here must be a real column of the table it is written to.
 */

import { formatPassMark, meetsPassRule, passMarkPercent, passRuleFor } from "../_shared/passMark.ts";

const INT4_MAX = 2147483647;

/** Whole, non-negative number that fits an integer column, or null. */
export function toWholeNumber(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  return Math.min(Math.round(n), INT4_MAX);
}

export function percentage(score: number, maxScore: number): number {
  return maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
}

/**
 * Pass or fail for a submission, derived from the raw score; never stored.
 * quizType and courseSlug must come from the database, never from the client.
 */
export function passOutcome(
  score: number,
  maxScore: number,
  quizType: string | null | undefined,
  courseSlug: string | null | undefined,
) {
  const rule = passRuleFor(quizType, courseSlug);
  return {
    passed: meetsPassRule(score, maxScore, rule),
    /** Applicable pass mark as a percentage, to two decimal places. */
    passingScorePct: passMarkPercent(rule),
    passMarkLabel: formatPassMark(rule),
    passRule: rule.key,
  };
}

export interface AttemptInput {
  userId: string;
  courseId: string;
  quizId: string;
  score: number;
  maxScore: number;
  timeTakenSeconds: unknown;
  focusViolations: unknown;
}

/** Row for public.quiz_attempts. */
export function buildAttemptRow(input: AttemptInput) {
  const time = toWholeNumber(input.timeTakenSeconds);
  return {
    user_id: input.userId,
    course_id: input.courseId,
    quiz_id: input.quizId,
    score: input.score,
    max_score: input.maxScore,
    time_taken_seconds: time && time > 0 ? time : null,
    focus_violations: toWholeNumber(input.focusViolations) ?? 0,
  };
}

export interface QuestionOutcome {
  questionId: string;
  syllabusAreaIndex: number | null;
  isCorrect: boolean;
}

/** Rows for public.user_question_attempts. */
export function buildQuestionAttemptRows(
  userId: string,
  courseId: string,
  outcomes: QuestionOutcome[],
  timeTakenSeconds: unknown,
) {
  const time = toWholeNumber(timeTakenSeconds);
  const perQuestion = time && outcomes.length > 0 ? Math.floor(time / outcomes.length) : null;
  return outcomes.map((o) => ({
    user_id: userId,
    question_id: o.questionId,
    course_id: courseId,
    syllabus_area_index: o.syllabusAreaIndex,
    is_correct: o.isCorrect,
    time_taken_seconds: perQuestion,
  }));
}
