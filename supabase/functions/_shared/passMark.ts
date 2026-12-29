/**
 * Finatix quiz pass marks. This is the single source: the quiz-submission
 * function uses it directly and the app re-exports it from src/lib/passMark.ts.
 * The database repeats the same rule in public.quiz_attempt_passed, and a test
 * keeps the two in step. Keep this file free of imports so both sides can load it.
 *
 *  - Non-mock quizzes (lesson quizzes, practice, final exams, anything else,
 *    and attempts with no quiz): Finatix's own mark of 80%.
 *  - Mock exams follow CIMA's standard pass mark. CIMA marks on a scaled score
 *    out of 150: 100 for objective tests (including BA1 to BA4) and 80 for the
 *    case study exams (OCS, MCS, SCS). Finatix stores raw scores and cannot
 *    reproduce CIMA's scaling, so the same proportion is applied to the raw
 *    score. It is an approximation and must never be shown as a CIMA scaled score.
 */

export interface PassRule {
  key: "standard" | "objective_mock" | "case_study_mock";
  /** Marks needed … */
  pass: number;
  /** … out of this many. Both are whole numbers so comparisons are exact. */
  outOf: number;
}

export const STANDARD_PASS: PassRule = { key: "standard", pass: 80, outOf: 100 };
export const OBJECTIVE_MOCK_PASS: PassRule = { key: "objective_mock", pass: 100, outOf: 150 };
export const CASE_STUDY_MOCK_PASS: PassRule = { key: "case_study_mock", pass: 80, outOf: 150 };

export const MOCK_QUIZ_TYPE = "mock_exam";

export const CASE_STUDY_COURSE_SLUGS: readonly string[] = [
  "ocs-operational-case-study",
  "mcs-management-case-study",
  "scs-strategic-case-study",
];

/** The pass mark for non-mock quizzes, as a percentage. */
export const QUIZ_PASS_PERCENT = STANDARD_PASS.pass;

/** The one place that decides which pass mark applies. */
export function passRuleFor(quizType?: string | null, courseSlug?: string | null): PassRule {
  if (quizType !== MOCK_QUIZ_TYPE) return STANDARD_PASS;
  return courseSlug && CASE_STUDY_COURSE_SLUGS.includes(courseSlug)
    ? CASE_STUDY_MOCK_PASS
    : OBJECTIVE_MOCK_PASS;
}

/** Exact comparison on the raw score: a rounded percentage is never used. */
export function meetsPassRule(score: number, maxScore: number, rule: PassRule): boolean {
  return (
    Number.isFinite(score) &&
    Number.isFinite(maxScore) &&
    maxScore > 0 &&
    score * rule.outOf >= rule.pass * maxScore
  );
}

/** True when score out of maxScore passes this kind of quiz in this course. */
export function isQuizPass(
  score: number,
  maxScore: number,
  quizType?: string | null,
  courseSlug?: string | null,
): boolean {
  return meetsPassRule(score, maxScore, passRuleFor(quizType, courseSlug));
}

/** The pass mark as a percentage, to two decimal places (80, 66.67, 53.33). */
export function passMarkPercent(rule: PassRule): number {
  return Math.round((rule.pass / rule.outOf) * 10000) / 100;
}

/** The pass mark for display: "80%", "66.67%", "53.33%". */
export function formatPassMark(rule: PassRule): string {
  const exact = (rule.pass * 100) / rule.outOf;
  return Number.isInteger(exact) ? `${exact}%` : `${exact.toFixed(2)}%`;
}

/** Plain statement of where a mock pass mark comes from; null for other quizzes. */
export function passMarkBasis(rule: PassRule): string | null {
  if (rule.key === "standard") return null;
  return `Based on CIMA's pass standard of ${rule.pass} out of ${rule.outOf}, applied in proportion to your raw score. It is an approximation, not a CIMA scaled score.`;
}
