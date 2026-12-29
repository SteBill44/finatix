import { useMemo } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useQuizQuestionCounts } from "@/hooks/useQuizQuestionCounts";
import {
  hideEmptyMocks,
  hideMocksWhenSignedOut,
  mockExamIds,
} from "@/lib/quizAvailability";

type QuizLike = { id: string; quiz_type?: string | null };

/**
 * Quizzes a learner should see. Empty mock exams drop out once counts are
 * known. While counts are unknown, populated mocks stay in the list.
 * Signed-out viewers never see mock exams here, because the count function
 * is not available to anonymous users.
 */
export function useLearnerQuizzes<T extends QuizLike>(quizzes: readonly T[] | null | undefined) {
  const { user } = useAuth();
  const signedIn = !!user;
  const visibleToSession = useMemo(
    () => hideMocksWhenSignedOut(quizzes, signedIn),
    [quizzes, signedIn],
  );
  const ids = mockExamIds(visibleToSession);
  const countsQuery = useQuizQuestionCounts(ids);
  const learnerQuizzes = useMemo(
    () => hideEmptyMocks(visibleToSession, countsQuery.data),
    [visibleToSession, countsQuery.data],
  );

  return {
    quizzes: learnerQuizzes,
    counts: countsQuery.data,
    countsLoading: signedIn && ids.length > 0 && countsQuery.isLoading,
    countsError: countsQuery.isError,
  };
}
