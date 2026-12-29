import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { loadQuizQuestionCounts, type QuestionCounts } from "@/lib/quizAvailability";

/**
 * How many questions each of these quizzes has (counts only, no content).
 * `data` is undefined while loading, after a failure, or when signed out.
 * Callers treat an unknown count as "keep showing the mock" — see
 * src/lib/quizAvailability.ts — so a transient error never hides a populated exam.
 */
export const useQuizQuestionCounts = (quizIds: readonly string[]) => {
  const { user } = useAuth();
  const ids = [...new Set(quizIds)].sort();
  return useQuery<QuestionCounts>({
    queryKey: ["quiz-question-counts", ids, user?.id],
    queryFn: () => loadQuizQuestionCounts(ids),
    // Only signed-in users may ask; signed-out pages omit mock exams instead.
    enabled: !!user && ids.length > 0,
    staleTime: 60_000,
    retry: 2,
  });
};
