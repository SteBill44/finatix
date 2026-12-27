import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth-context";
import { queryKeys } from "@/lib/queryKeys";
import type { AssessmentQuiz, Lesson } from "@/components/course/EnrolledCourseDashboard/helpers";
import type { Database } from "@/integrations/supabase/types";

type CourseRow = Database["public"]["Tables"]["courses"]["Row"];

interface LessonProgressSummary {
  lesson_id: string;
  completed: boolean;
  completed_at: string | null;
}

export interface CourseDetailResponse {
  course: CourseRow[];
  lessons: Lesson[];
  progress: LessonProgressSummary[] | null;
  quizzes: AssessmentQuiz[];
}

export const useCourseDetailOptimized = (courseId: string) => {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.courses.detail(courseId),
    queryFn: async (): Promise<CourseDetailResponse> => {
      const [courseRes, lessonsRes, quizzesRes] = await Promise.all([
        supabase.from("courses").select("*").eq("id", courseId).maybeSingle(),
        // Curriculum preview only - lesson content stays locked until purchase
        supabase.rpc("get_course_curriculum", { p_course_id: courseId }),
        supabase.from("quizzes").select("*").eq("course_id", courseId),
      ]);

      if (courseRes.error) throw courseRes.error;
      if (lessonsRes.error) throw lessonsRes.error;
      if (quizzesRes.error) throw quizzesRes.error;

      const lessons = lessonsRes.data || [];


      let progress: LessonProgressSummary[] | null = null;
      if (user?.id && lessons.length > 0) {
        const lessonIds = lessons.map((l) => l.id);
        const { data, error } = await supabase
          .from("lesson_progress")
          .select("*")
          .eq("user_id", user.id)
          .in("lesson_id", lessonIds);
        if (error) throw error;
        progress = data || [];
      }

      return {
        course: courseRes.data ? [courseRes.data] : [],
        lessons,
        progress,
        quizzes: quizzesRes.data || [],
      };
    },
    enabled: !!courseId,
    staleTime: 30000,
  });
};
