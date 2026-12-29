/**
 * When a Finatix certificate of completion may be issued. Single source: the
 * generate-certificate function uses it directly and the app re-exports it from
 * src/lib/certificateRule.ts, so the screen and the server cannot disagree.
 *
 *  - Every lesson in the course must be complete.
 *  - Where the course has a final exam with at least one question, one of the
 *    student's attempts at it must pass (the normal pass mark for a final exam).
 *  - Where the course has no final exam, or its final exam has no questions yet
 *    (the case study courses today), lessons alone are enough. This is decided
 *    from the question count, never from the course name, so the requirement
 *    starts by itself once questions are added.
 *  - A certificate that already exists is never taken away.
 */
import { isQuizPass } from "./passMark.ts";

export const FINAL_EXAM_QUIZ_TYPE = "final_exam";

/** Error returned by generate-certificate when the final exam still has to be passed. */
export const FINAL_EXAM_NOT_PASSED = "Final exam not passed yet";
/** Error returned when the final exam could not be checked; no certificate is issued. */
export const FINAL_EXAM_CHECK_FAILED = "Could not check the final exam";

export interface FinalExamInfo {
  id: string;
  /** Number of questions in the exam; 0 when it has none. */
  questionCount: number;
}

export interface AttemptScore {
  quiz_id?: string | null;
  score: number;
  max_score: number;
}

/** Final exams that count towards the certificate: only those with questions. */
export function requiredFinalExamIds(finals: readonly FinalExamInfo[] | null | undefined): string[] {
  return (finals ?? []).filter((f) => f.questionCount > 0).map((f) => f.id);
}

export function finalExamRequirement(
  finals: readonly FinalExamInfo[] | null | undefined,
  attempts: readonly AttemptScore[] | null | undefined,
  courseSlug?: string | null,
): { required: boolean; passed: boolean } {
  const ids = requiredFinalExamIds(finals);
  if (ids.length === 0) return { required: false, passed: false };
  const passed = (attempts ?? []).some(
    (a) =>
      !!a.quiz_id &&
      ids.includes(a.quiz_id) &&
      isQuizPass(a.score, a.max_score, FINAL_EXAM_QUIZ_TYPE, courseSlug),
  );
  return { required: true, passed };
}

export type CertificateState = "issued" | "lessons_incomplete" | "final_exam_required" | "eligible";

export function certificateState(input: {
  hasCertificate: boolean;
  lessonsTotal: number;
  lessonsCompleted: number;
  finals: readonly FinalExamInfo[] | null | undefined;
  attempts: readonly AttemptScore[] | null | undefined;
  courseSlug?: string | null;
}): CertificateState {
  if (input.hasCertificate) return "issued";
  if (input.lessonsTotal <= 0 || input.lessonsCompleted < input.lessonsTotal) return "lessons_incomplete";
  const exam = finalExamRequirement(input.finals, input.attempts, input.courseSlug);
  return exam.required && !exam.passed ? "final_exam_required" : "eligible";
}
