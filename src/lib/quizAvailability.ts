import { supabase } from "@/integrations/supabase/client";

/**
 * Which exams a learner can actually sit. Students cannot read quiz questions
 * (admin-only), so the database function get_quiz_question_counts tells the app
 * how many questions each quiz has: a quiz id and a number, never any content.
 *
 * A mock exam with no questions is hidden from learners and never counted
 * (lists, "x/y passed", readiness, search). Counts that are not known — still
 * loading, the request failed, or the viewer is signed out — do not hide
 * mocks: a populated exam must still appear. Only a known count of zero hides
 * a mock. Signed-out pages that cannot ask for counts omit mock exams from
 * lists that would otherwise send someone into an exam they cannot open.
 */
export type QuestionCounts = Record<string, number>;

export const MOCK_EXAM_TYPE = "mock_exam";

type QuizLike = { id: string; quiz_type?: string | null };

export const isMockExam = (quiz: { quiz_type?: string | null }): boolean => quiz.quiz_type === MOCK_EXAM_TYPE;

/** True only when this mock is known to have no questions. Unknown counts stay visible. */
export const isKnownEmptyMock = (quiz: QuizLike, counts: QuestionCounts | null | undefined): boolean =>
  isMockExam(quiz) && counts != null && !((counts[quiz.id] ?? 0) > 0);

/**
 * @deprecated Use isKnownEmptyMock. Kept so older callers do not hide mocks
 * whose counts failed to load.
 */
export const isUnavailableMock = isKnownEmptyMock;

/** The quizzes a learner should see and be counted against. Other quiz types are untouched. */
export function hideEmptyMocks<T extends QuizLike>(
  quizzes: readonly T[] | null | undefined,
  counts: QuestionCounts | null | undefined,
): T[] {
  return (quizzes ?? []).filter((q) => !isKnownEmptyMock(q, counts));
}

/** Signed-out viewers cannot load question counts, so mock exams stay off those lists. */
export function hideMocksWhenSignedOut<T extends QuizLike>(
  quizzes: readonly T[] | null | undefined,
  signedIn: boolean,
): T[] {
  if (signedIn) return [...(quizzes ?? [])];
  return (quizzes ?? []).filter((q) => !isMockExam(q));
}

/** Ids of the quizzes whose question count matters: mock exams. */
export const mockExamIds = (quizzes: readonly QuizLike[] | null | undefined): string[] =>
  (quizzes ?? []).filter(isMockExam).map((q) => q.id);

/** Question counts for these quizzes. Throws when the request fails. */
export async function loadQuizQuestionCounts(quizIds: readonly string[]): Promise<QuestionCounts> {
  const ids = [...new Set(quizIds)];
  if (ids.length === 0) return {};
  const { data, error } = await supabase.rpc("get_quiz_question_counts", { p_quiz_ids: ids });
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((r) => [r.quiz_id, Number(r.question_count) || 0]));
}

/**
 * As loadQuizQuestionCounts, but null when the counts cannot be loaded.
 * Callers must treat null as unknown and keep showing mocks, rather than
 * hiding every mock on a transient error.
 */
export async function tryLoadQuizQuestionCounts(quizIds: readonly string[]): Promise<QuestionCounts | null> {
  try {
    return await loadQuizQuestionCounts(quizIds);
  } catch (error) {
    console.warn("Could not load quiz question counts; mock exams stay visible until they load.", error);
    return null;
  }
}
