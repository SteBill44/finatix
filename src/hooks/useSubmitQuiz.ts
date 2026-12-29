import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth-context";
import { STREAK_QUERY_KEY } from "@/lib/studyActivity";
import { Answer } from "@/components/quiz/QuestionRenderer";

interface SubmitQuizParams {
  quizId: string;
  answers: Record<number, Answer | null>;
  timeTakenSeconds?: number;
  focusViolations?: number;
}

interface SubmitQuizResponse {
  success: boolean;
  score: number;
  maxScore: number;
  percentage: number;
  attemptId: string;
  /** Derived by the server from score and max score (see src/lib/passMark.ts). */
  passed?: boolean;
  /** The pass mark that applied, e.g. 80, 66.67 (objective-test mock) or 53.33 (case-study mock). */
  passingScorePct?: number;
  passMarkLabel?: string;
}

/** The server's own message for a failed submission, when it sent one. */
async function serverErrorMessage(error: unknown): Promise<string | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!(context instanceof Response)) return null;
  try {
    const body = await context.clone().json();
    return typeof body?.error === "string" ? body.error : null;
  } catch {
    return null;
  }
}

export const useSubmitQuiz = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({ quizId, answers, timeTakenSeconds, focusViolations }: SubmitQuizParams): Promise<SubmitQuizResponse> => {
      if (!user) {
        throw new Error("You must be signed in to submit a quiz");
      }

      // Convert Answer objects to simple values for the edge function
      const simplifiedAnswers: Record<number, number | number[] | string | string[] | Record<string, string> | null> = {};
      Object.entries(answers).forEach(([index, answer]) => {
        const idx = parseInt(index);
        if (answer === null || answer === undefined) {
          simplifiedAnswers[idx] = null;
        } else {
          simplifiedAnswers[idx] = answer;
        }
      });

      const { data, error } = await supabase.functions.invoke("submit-quiz", {
        body: { 
          quizId, 
          answers: simplifiedAnswers,
          timeTakenSeconds,
          focusViolations: focusViolations || 0,
        },
      });

      if (error) {
        throw new Error((await serverErrorMessage(error)) || error.message || "Failed to submit quiz");
      }

      if (data.error) {
        throw new Error(data.error);
      }

      return data as SubmitQuizResponse;
    },
    onSuccess: () => {
      // Invalidate quiz attempts to refresh data
      queryClient.invalidateQueries({ queryKey: ["quiz-attempts"] });
      queryClient.invalidateQueries({ queryKey: ["quiz"] });
      // The database advances the streak when a quiz is submitted.
      queryClient.invalidateQueries({ queryKey: STREAK_QUERY_KEY });
      // Every quiz and mock updates syllabus and lesson mastery on the server.
      queryClient.invalidateQueries({ queryKey: ["syllabus-mastery"] });
      queryClient.invalidateQueries({ queryKey: ["lesson-mastery"] });
      queryClient.invalidateQueries({ queryKey: ["topic-mastery"] });
      queryClient.invalidateQueries({ queryKey: ["question-attempt-stats"] });
      queryClient.invalidateQueries({ queryKey: ["certificate-status"] });
      queryClient.invalidateQueries({ queryKey: ["readiness_score"] });
    },
  });
};
