/**
 * The Finatix quiz pass mark, for every quiz type (lesson quizzes, practice
 * quizzes, mock exams and final exams).
 *
 * This is the single source: the quiz-submission function uses it directly and
 * the app re-exports it from src/lib/passMark.ts. The badge check in the
 * database (public.evaluate_my_badges) repeats the figure as 0.8, and a test
 * keeps the two in step. Keep this file free of imports so both sides can load it.
 *
 * It is Finatix's own mark, not CIMA's official exam pass mark.
 */
export const QUIZ_PASS_PERCENT = 80;

/** True when score out of maxScore reaches the pass mark. */
export function isQuizPass(score: number, maxScore: number): boolean {
  return maxScore > 0 && score * 100 >= QUIZ_PASS_PERCENT * maxScore;
}

/** True when a whole-number or fractional percentage reaches the pass mark. */
export function isPassingPercent(percent: number | null | undefined): boolean {
  return typeof percent === "number" && percent >= QUIZ_PASS_PERCENT;
}
