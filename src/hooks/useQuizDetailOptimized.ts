import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { queryKeys } from "@/lib/queryKeys";
import type { Database } from "@/integrations/supabase/types";

type QuizRow = Database["public"]["Tables"]["quizzes"]["Row"];
type QuizQuestionRow = Database["public"]["Tables"]["quiz_questions"]["Row"];

export interface QuizDetailResponse {
  quiz: QuizRow[];
  questions: QuizQuestionRow[];
  userAnswers: QuizQuestionRow[] | null;
}

export const useQuizDetailOptimized = (quizId: string) => {
  const { user } = useAuth();

  return useQuery({
    queryKey: [...queryKeys.quizzes.detail(quizId), user?.id],
    queryFn: async (): Promise<QuizDetailResponse> => {
      const [quizRes, questionsRes] = await Promise.all([
        supabase.from("quizzes").select("*").eq("id", quizId).maybeSingle(),
        supabase
          .from("quiz_questions")
          .select("*")
          .eq("quiz_id", quizId)
          .order("order_index", { ascending: true }),
      ]);

      if (quizRes.error) throw quizRes.error;
      if (questionsRes.error) throw questionsRes.error;

      return {
        quiz: quizRes.data ? [quizRes.data] : [],
        questions: questionsRes.data || [],
        userAnswers: null,
      };
    },
    enabled: !!quizId,
    staleTime: 30000, // 30 seconds
  });
};
