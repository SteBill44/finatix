/**
 * One definition of "quiz average" for every page: the mean of the percentage
 * scored on each attempt in scope. Dashboard and course pages must both use it
 * so they can never show different figures for the same attempts.
 */
export interface AttemptLike {
  quiz_id?: string | null;
  score: number;
  max_score: number;
}

export interface QuizLike {
  id: string;
  quiz_type?: string | null;
}

/** Mock and final exams are reported separately from ordinary quizzes. */
export const isExamQuiz = (quiz: { quiz_type?: string | null }): boolean =>
  quiz.quiz_type === "mock_exam" || quiz.quiz_type === "final_exam";

/** Mean attempt percentage, unrounded; null when there is nothing to average. */
export function meanAttemptPercent(attempts: AttemptLike[] | null | undefined): number | null {
  const scored = (attempts ?? []).filter((a) => a.max_score > 0);
  if (scored.length === 0) return null;
  return scored.reduce((sum, a) => sum + (a.score / a.max_score) * 100, 0) / scored.length;
}

/** Mean attempt percentage rounded for display; null when there are no attempts. */
export function averageAttemptPercent(attempts: AttemptLike[] | null | undefined): number | null {
  const mean = meanAttemptPercent(attempts);
  return mean === null ? null : Math.round(mean);
}

/** Split attempts into ordinary quizzes and mock/final exams. */
export function splitAttemptsByKind<A extends AttemptLike>(
  attempts: A[] | null | undefined,
  quizzes: QuizLike[] | null | undefined,
): { regular: A[]; exams: A[] } {
  const examIds = new Set((quizzes ?? []).filter(isExamQuiz).map((q) => q.id));
  const regular: A[] = [];
  const exams: A[] = [];
  (attempts ?? []).forEach((a) => {
    if (a.quiz_id && examIds.has(a.quiz_id)) exams.push(a);
    else regular.push(a);
  });
  return { regular, exams };
}

/** Quiz progress bar: share of questions answered, so it is 0% before the first answer. */
export function quizProgressPercent(answered: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, (answered / total) * 100));
}

/** Where "Exit quiz" goes: the quiz's course page, or the dashboard when it has no course. */
export function quizExitPath(courseSlug: string | null | undefined): string {
  return courseSlug ? `/courses/${courseSlug}` : "/dashboard";
}

/** How much of a result ring is filled, from 0 (nothing right) to 1 (everything right). */
export function ringFill(score: number, maxScore: number): number {
  if (!(maxScore > 0) || !Number.isFinite(score)) return 0;
  return Math.min(Math.max(score / maxScore, 0), 1);
}
