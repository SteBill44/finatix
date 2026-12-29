/**
 * The Finatix quiz pass mark. The value lives in one file that the
 * quiz-submission function also uses, so the app and the server cannot drift.
 */
export {
  QUIZ_PASS_PERCENT,
  isQuizPass,
  isPassingPercent,
} from "../../supabase/functions/_shared/passMark.ts";
