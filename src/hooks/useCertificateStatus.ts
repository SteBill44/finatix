import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth-context";
import { useCourseProgress } from "@/hooks/useLessonData";
import { useCertificates } from "@/hooks/useCertificates";
import { loadQuizQuestionCounts } from "@/lib/quizAvailability";
import {
  FINAL_EXAM_QUIZ_TYPE,
  certificateState,
  finalExamRequirement,
  type AttemptScore,
  type CertificateState,
  type FinalExamInfo,
} from "@/lib/certificateRule";

export const CERTIFICATE_STATUS_KEY = ["certificate-status"] as const;

export interface CertificateStatus {
  /** Undefined while loading. "unknown" when the final exam could not be checked. */
  state: CertificateState | "unknown" | undefined;
  isLoading: boolean;
  lessonsTotal: number;
  lessonsCompleted: number;
  finalExamRequired: boolean;
  finalExamPassed: boolean;
  /** The final exam to sit, when one is required. */
  finalExamId: string | null;
  issuedAt: string | null;
}

/**
 * Where a student stands towards a course certificate. This only decides what
 * the screen says: the generate-certificate function applies the same rule
 * again before it issues anything.
 */
export const useCertificateStatus = (courseId: string, courseSlug?: string | null): CertificateStatus => {
  const { user } = useAuth();
  const progress = useCourseProgress(courseId);
  const certificates = useCertificates();

  const exam = useQuery({
    queryKey: [...CERTIFICATE_STATUS_KEY, courseId, user?.id],
    queryFn: async (): Promise<{ finals: FinalExamInfo[]; attempts: AttemptScore[] }> => {
      const { data: quizzes, error } = await supabase
        .from("quizzes")
        .select("id")
        .eq("course_id", courseId)
        .eq("quiz_type", FINAL_EXAM_QUIZ_TYPE)
        .order("order_index", { ascending: true });
      if (error) throw error;
      const ids = (quizzes ?? []).map((q) => q.id);
      if (ids.length === 0) return { finals: [], attempts: [] };

      const counts = await loadQuizQuestionCounts(ids);
      const finals = ids.map((id) => ({ id, questionCount: counts[id] ?? 0 }));

      // Best attempts first, so a pass is always within the rows returned.
      const { data: attempts, error: attemptsError } = await supabase
        .from("quiz_attempts")
        .select("quiz_id, score, max_score")
        .eq("user_id", user!.id)
        .in("quiz_id", ids)
        .order("score", { ascending: false })
        .limit(200);
      if (attemptsError) throw attemptsError;
      return { finals, attempts: attempts ?? [] };
    },
    enabled: !!user && !!courseId,
    staleTime: 30_000,
  });

  const certificate = certificates.data?.find((c) => c.course_id === courseId) ?? null;
  const isLoading = progress.isLoading || certificates.isLoading || exam.isLoading;
  const requirement = finalExamRequirement(exam.data?.finals, exam.data?.attempts, courseSlug);

  let state: CertificateStatus["state"];
  if (certificate) state = "issued";
  else if (isLoading) state = undefined;
  else if (progress.totalLessons <= 0 || progress.completedLessons < progress.totalLessons) state = "lessons_incomplete";
  else if (exam.isError || !exam.data) state = "unknown";
  else
    state = certificateState({
      hasCertificate: false,
      lessonsTotal: progress.totalLessons,
      lessonsCompleted: progress.completedLessons,
      finals: exam.data.finals,
      attempts: exam.data.attempts,
      courseSlug,
    });

  return {
    state,
    isLoading: !certificate && isLoading,
    lessonsTotal: progress.totalLessons,
    lessonsCompleted: progress.completedLessons,
    finalExamRequired: requirement.required,
    finalExamPassed: requirement.passed,
    finalExamId: exam.data?.finals.find((f) => f.questionCount > 0)?.id ?? null,
    issuedAt: certificate?.issued_at ?? null,
  };
};
