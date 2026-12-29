import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/auth-context";
import { loadQuizQuestionCounts, type QuestionCounts } from "@/lib/quizAvailability";

/**
 * How many questions each of these quizzes has (counts only, no content).
 * `data` is undefined while loading or after a failure, and callers treat an
 * unknown count as "not available" - see src/lib/quizAvailability.ts.
 */
export const useQuizQuestionCounts = (quizIds: readonly string[]) => {
  const { user } = useAuth();
  const ids = [...new Set(quizIds)].sort();
  return useQuery<QuestionCounts>({
    queryKey: ["quiz-question-counts", ids, user?.id],
    queryFn: () => loadQuizQuestionCounts(ids),
    // Only signed-in users may ask; signed-out pages never list mock exams.
    enabled: !!user && ids.length > 0,
    staleTime: 60_000,
  });
};
