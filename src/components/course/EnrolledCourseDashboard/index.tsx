import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ReadinessScore, WeakArea } from "@/hooks/useReadinessScore";
import { useSyllabusMastery } from "@/hooks/useSyllabusMastery";
import {
  computeScoreTrend,
  buildAssessments,
  type SyllabusArea,
  type Lesson,
  type AssessmentQuiz,
  type QuizAttempt,
  type AssessmentItem,
} from "./helpers";
import { StatsStrip } from "./StatsStrip";
import { summarisePractice } from "@/lib/practiceStats";
import { NextLessonCard } from "./NextLessonCard";
import { AssessmentsPanel } from "./AssessmentsPanel";
import { useLearnerQuizzes } from "@/hooks/useLearnerQuizzes";
import { ReadinessBreakdown } from "./ReadinessBreakdown";
import { LessonsList } from "./LessonsList";
import { CourseProgressSummary } from "@/components/course/CourseProgressSummary";
import { SyllabusMasteryPanel } from "@/components/course/SyllabusMasteryPanel";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";

interface EnrolledCourseDashboardProps {
  course: {
    id: string;
    title: string;
    slug: string;
    level: string;
    duration_hours: number | null;
  };
  lessons: Lesson[];
  lessonProgress: Array<{ lesson_id: string; completed: boolean; completed_at: string | null }> | null;
  readinessScore: ReadinessScore | null | undefined;
  syllabusAreas: SyllabusArea[];
  quizAttempts: QuizAttempt[] | null;
  quizzes?: AssessmentQuiz[] | null;
  levelColor: string;
  levelBgColor: string;
  onUnenroll: () => void;
  unenrollPending: boolean;
  syllabusLoading?: boolean;
  syllabusError?: boolean;
  onRetrySyllabus?: () => void;
  readinessLoading?: boolean;
  readinessError?: boolean;
  onRetryReadiness?: () => void;
  masteryOverride?: Array<{
    syllabus_area_index: number;
    mastery_score: number;
    questions_attempted: number;
    questions_correct: number;
  }>;
}

const emptyReadiness: ReadinessScore = {
  overall: 0, lessonProgress: 0, quizPerformance: 0, mockExamPerformance: 0,
  lessonsCompleted: 0, totalLessons: 0, quizzesTaken: 0, averageQuizScore: 0,
  mockExamsTaken: 0, averageMockScore: 0, level: "not-started",
  weakAreas: [] as WeakArea[], confidence: 0, confidenceLevel: "very-low",
  lastActivityDays: null, dataPoints: 0,
};

const EnrolledCourseDashboard = ({
  course,
  lessons,
  lessonProgress,
  readinessScore,
  syllabusAreas,
  quizAttempts,
  quizzes,
  levelBgColor,
  syllabusLoading = false,
  syllabusError = false,
  onRetrySyllabus,
  readinessLoading = false,
  readinessError = false,
  onRetryReadiness,
  masteryOverride,
}: EnrolledCourseDashboardProps) => {
  const navigate = useNavigate();
  const masteryQuery = useSyllabusMastery(masteryOverride ? undefined : course.id);
  const masteryData = masteryOverride ?? masteryQuery.data;

  const completedLessons = lessonProgress?.filter((p) => p.completed).length || 0;
  const totalLessons = lessons.length;
  const progressPercentage = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const isLessonCompleted = (lessonId: string) =>
    lessonProgress?.some((p) => p.lesson_id === lessonId && p.completed);

  const nextLesson = useMemo(() => {
    const sorted = [...lessons].sort((a, b) => a.order_index - b.order_index);
    return sorted.find((l) => !isLessonCompleted(l.id)) || null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, lessonProgress]);

  const nextLessonIndex = nextLesson
    ? [...lessons].sort((a, b) => a.order_index - b.order_index).findIndex((l) => l.id === nextLesson.id) + 1
    : null;

  const scoreTrend = useMemo(() => computeScoreTrend(quizAttempts), [quizAttempts]);

  const totalQuestionsAttempted = useMemo(
    () => quizAttempts?.reduce((s, a) => s + a.max_score, 0) || 0,
    [quizAttempts]
  );

  const masteryAreas = useMemo(() => {
    return syllabusAreas.map((area, index) => {
      const mastery = masteryData?.find((m) => m.syllabus_area_index === index);
      const attempted = mastery?.questions_attempted || 0;
      const score = attempted > 0 ? Math.round(Number(mastery!.mastery_score)) : 0;
      return {
        index,
        title: area.title,
        score,
        attempted,
      };
    });
  }, [syllabusAreas, masteryData]);

  const { quizzes: learnerQuizzes } = useLearnerQuizzes(quizzes);
  const assessments = useMemo(
    () => buildAssessments(learnerQuizzes, quizAttempts, course.slug),
    [learnerQuizzes, quizAttempts, course.slug]
  );

  const launchAssessment = (item: AssessmentItem) => {
    if (item.type === "mock_exam" || item.type === "final_exam") {
      navigate(`/mock-exam/${item.id}`);
    } else {
      navigate(`/quiz/${item.id}`);
    }
  };

  const readiness = readinessScore || emptyReadiness;
  const masteryLoading = masteryOverride ? syllabusLoading : syllabusLoading || masteryQuery.isLoading;
  const masteryError = masteryOverride ? syllabusError : syllabusError || masteryQuery.isError;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-medium text-foreground leading-tight break-words">{course.title}</h1>
          {readiness.lastActivityDays !== null && !readinessLoading && (
            <p className="text-sm text-muted-foreground mt-0.5">
              Last active{" "}
              {readiness.lastActivityDays === 0
                ? "today"
                : readiness.lastActivityDays === 1
                ? "yesterday"
                : `${readiness.lastActivityDays} days ago`}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <CourseProgressSummary
          completedLessons={completedLessons}
          totalLessons={totalLessons}
          progressPercentage={progressPercentage}
        />
        <NextLessonCard
          courseId={course.id}
          nextLesson={nextLesson}
          nextLessonIndex={nextLessonIndex}
          totalLessons={totalLessons}
        />
      </div>

      <StatsStrip
        readiness={readiness}
        completedLessons={completedLessons}
        totalLessons={totalLessons}
        progressPercentage={progressPercentage}
        scoreTrend={scoreTrend}
        totalQuestionsAttempted={totalQuestionsAttempted}
        practiceQuestionsAnswered={summarisePractice(masteryData, null).answered}
        loading={readinessLoading}
        error={readinessError}
        onRetry={onRetryReadiness}
      />

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          {syllabusLoading && syllabusAreas.length === 0 && !syllabusError ? (
            <div className="rounded-lg border border-border bg-card p-4" aria-busy="true" aria-label="Loading syllabus">
              <Skeleton className="mb-3 h-5 w-40" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : syllabusError ? (
            <div className="rounded-lg border border-destructive/30 bg-card p-4" role="alert">
              <p className="text-sm text-foreground">The course syllabus could not be loaded.</p>
              {onRetrySyllabus && (
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetrySyllabus}>
                  <RotateCcw className="h-4 w-4" />
                  Try again
                </Button>
              )}
            </div>
          ) : (
            <SyllabusMasteryPanel
              areas={masteryAreas}
              courseSlug={course.slug}
              loading={masteryLoading}
              error={masteryError}
              onRetry={() => {
                onRetrySyllabus?.();
                void masteryQuery.refetch();
              }}
            />
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <AssessmentsPanel
            practiceQuizzes={assessments.practiceQuizzes}
            mockExams={assessments.mockExams}
            finalExams={assessments.finalExams}
            onLaunch={launchAssessment}
          />

          <ReadinessBreakdown
            readiness={readiness}
            loading={readinessLoading}
            error={readinessError}
            onRetry={onRetryReadiness}
          />
        </div>
      </div>

      <LessonsList
        courseId={course.id}
        lessons={lessons}
        isLessonCompleted={isLessonCompleted}
        nextLessonId={nextLesson?.id || null}
        completedLessons={completedLessons}
        totalLessons={totalLessons}
        progressPercentage={progressPercentage}
        levelBgColor={levelBgColor}
      />
    </div>
  );
};

export default EnrolledCourseDashboard;
