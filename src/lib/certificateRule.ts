/**
 * When a certificate of completion may be issued. The rule lives in one file
 * that the generate-certificate function also uses.
 */
export {
  FINAL_EXAM_QUIZ_TYPE,
  FINAL_EXAM_NOT_PASSED,
  FINAL_EXAM_CHECK_FAILED,
  requiredFinalExamIds,
  finalExamRequirement,
  certificateState,
} from "../../supabase/functions/_shared/certificateRule.ts";
export type {
  FinalExamInfo,
  AttemptScore,
  CertificateState,
} from "../../supabase/functions/_shared/certificateRule.ts";

/** One sentence used wherever the app says how a certificate is earned. */
export const CERTIFICATE_REQUIREMENT =
  "Complete every lesson in a course and pass its final exam to earn the certificate. Where a course has no final exam yet, completing every lesson is enough.";
