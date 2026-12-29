import { useQuery } from "@tanstack/react-query";
import { from, tracked } from "@/lib/api/client";
import { useAuth } from "@/contexts/auth-context";

export interface SyllabusMastery {
  id: string;
  course_id: string;
  syllabus_area_index: number;
  syllabus_area_title: string | null;
  questions_attempted: number;
  questions_correct: number;
  mastery_score: number;
  last_attempted_at: string | null;
}

export interface MasteryLevel {
  level: "weak" | "medium" | "strong";
  color: string;
  label: string;
}

export function getMasteryLevel(score: number): MasteryLevel {
  if (score < 50) return { level: "weak", color: "text-destructive", label: "Needs Work" };
  if (score < 75) return { level: "medium", color: "text-yellow-500", label: "Developing" };
  return { level: "strong", color: "text-accent", label: "Strong" };
}

export function useSyllabusMastery(courseId?: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["syllabus-mastery", courseId, user?.id],
    queryFn: async () => {
      if (!courseId || !user) return [];
      const result = await tracked("mastery:list", () =>
        from("user_syllabus_mastery")
          .select("*")
          .eq("course_id", courseId)
          .eq("user_id", user.id)
          .order("syllabus_area_index")
      );
      if (result.error) throw result.error;
      return result.data as SyllabusMastery[];
    },
    enabled: !!courseId && !!user,
  });
}

export interface LessonMastery {
  id: string;
  course_id: string;
  lesson_id: string;
  questions_attempted: number;
  questions_correct: number;
  mastery_score: number;
  last_attempted_at: string | null;
  lesson_title: string | null;
  lesson_order: number | null;
}

/** Mastery per lesson, from questions that belong to a lesson's own quiz. */
export function useLessonMastery(courseId?: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["lesson-mastery", courseId, user?.id],
    queryFn: async () => {
      if (!courseId || !user) return [];
      const result = await tracked("mastery:lessons", () =>
        from("user_lesson_mastery")
          .select(
            "id, course_id, lesson_id, questions_attempted, questions_correct, mastery_score, last_attempted_at, lessons(title, order_index)",
          )
          .eq("course_id", courseId)
          .eq("user_id", user.id)
          .order("mastery_score")
      );
      if (result.error) throw result.error;
      return (result.data ?? []).map((row) => {
        const lesson = row.lessons as { title?: string | null; order_index?: number | null } | null;
        return {
          id: row.id,
          course_id: row.course_id,
          lesson_id: row.lesson_id,
          questions_attempted: row.questions_attempted,
          questions_correct: row.questions_correct,
          mastery_score: Number(row.mastery_score),
          last_attempted_at: row.last_attempted_at,
          lesson_title: lesson?.title ?? null,
          lesson_order: lesson?.order_index ?? null,
        } satisfies LessonMastery;
      });
    },
    enabled: !!courseId && !!user,
  });
}

export interface TopicMastery {
  id: string;
  course_id: string;
  source_topic: string;
  syllabus_area_index: number | null;
  questions_attempted: number;
  questions_correct: number;
  mastery_score: number;
  last_attempted_at: string | null;
}

/** Mastery per textbook-chapter topic, from questions that have no lesson of their own. */
export function useTopicMastery(courseId?: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["topic-mastery", courseId, user?.id],
    queryFn: async () => {
      if (!courseId || !user) return [];
      const result = await tracked("mastery:topics", () =>
        from("user_topic_mastery")
          .select(
            "id, course_id, source_topic, syllabus_area_index, questions_attempted, questions_correct, mastery_score, last_attempted_at",
          )
          .eq("course_id", courseId)
          .eq("user_id", user.id)
          .order("mastery_score")
          .order("source_topic")
      );
      if (result.error) throw result.error;
      return (result.data ?? []).map(
        (row) => ({ ...row, mastery_score: Number(row.mastery_score) }) satisfies TopicMastery,
      );
    },
    enabled: !!courseId && !!user,
  });
}

export function useQuestionAttemptStats(courseId?: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["question-attempt-stats", courseId, user?.id],
    queryFn: async () => {
      if (!courseId || !user) {
        return { totalAttempted: 0, totalCorrect: 0, recentAccuracy: 0, attemptsByArea: [] as Array<{ syllabus_area_index: number; total: number; correct: number }> };
      }

      const result = await tracked("mastery:attemptStats", () =>
        from("user_question_attempts")
          .select("*")
          .eq("course_id", courseId)
          .eq("user_id", user.id)
          .order("attempted_at", { ascending: false })
      );
      if (result.error) throw result.error;
      // Blank answers (skipped or timed out in a quiz) are not answered questions.
      const attempts = (result.data || []).filter((a) => a.was_answered !== false);

      const totalAttempted = attempts.length;
      const totalCorrect = attempts.filter((a) => a.is_correct).length;
      const recent = attempts.slice(0, 50);
      const recentCorrect = recent.filter((a) => a.is_correct).length;
      const recentAccuracy = recent.length > 0 ? Math.round((recentCorrect / recent.length) * 100) : 0;

      const byArea = new Map<number, { total: number; correct: number }>();
      attempts.forEach((a) => {
        if (a.syllabus_area_index !== null) {
          const existing = byArea.get(a.syllabus_area_index) || { total: 0, correct: 0 };
          existing.total++;
          if (a.is_correct) existing.correct++;
          byArea.set(a.syllabus_area_index, existing);
        }
      });

      const attemptsByArea = Array.from(byArea.entries()).map(([index, stats]) => ({
        syllabus_area_index: index, ...stats,
      }));

      return { totalAttempted, totalCorrect, recentAccuracy, attemptsByArea };
    },
    enabled: !!courseId && !!user,
  });
}
