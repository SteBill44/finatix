/**
 * Finatix quiz pass marks. The rules live in one file that the quiz-submission
 * function also uses, so the app and the server cannot drift.
 */
export {
  QUIZ_PASS_PERCENT,
  STANDARD_PASS,
  OBJECTIVE_MOCK_PASS,
  CASE_STUDY_MOCK_PASS,
  MOCK_QUIZ_TYPE,
  CASE_STUDY_COURSE_SLUGS,
  passRuleFor,
  meetsPassRule,
  isQuizPass,
  passMarkPercent,
  formatPassMark,
  passMarkBasis,
} from "../../supabase/functions/_shared/passMark.ts";
export type { PassRule } from "../../supabase/functions/_shared/passMark.ts";
