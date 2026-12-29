import { memo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Play, ArrowRight, Target, FileQuestion, GraduationCap } from "lucide-react";
import { useCourseProgress, useQuizAttempts } from "@/hooks/useStudentProgress";
import { useReadinessScore } from "@/hooks/useReadinessScore";
import { useQuizzes } from "@/hooks/useQuizzes";
import { useLearnerQuizzes } from "@/hooks/useLearnerQuizzes";
import { averageAttemptPercent, splitAttemptsByKind } from "@/lib/quizStats";
import { courseActionLabel } from "@/lib/courseProgress";

interface Props {
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  courseLevel?: string;
  nextLessonId: string;
  nextLessonTitle: string;
}

const LEVEL_LABELS: Record<string, string> = {
  certificate: "Certificate",
  operational: "Operational",
  management: "Management",
  strategic: "Strategic",
};

const READINESS_LABELS: Record<string, string> = {
  "not-started": "Not started",
  beginning: "Building",
  developing: "Developing",
  proficient: "Developing",
  ready: "On track",
};

const getScoreColor = (score: number) => {
  if (score >= 75) return "text-accent";
  if (score >= 50) return "text-primary";
  if (score > 0) return "text-yellow-500";
  return "text-muted-foreground";
};

const CurrentCourseCard = ({
  courseId,
  courseTitle,
  courseSlug,
  courseLevel,
  nextLessonId,
  nextLessonTitle,
}: Props) => {
  const navigate = useNavigate();
  const { completedLessons, totalLessons, percentage, isLoading: progressLoading } = useCourseProgress(courseId);
  const { data: readiness } = useReadinessScore(courseId);
  const { data: quizAttempts } = useQuizAttempts();
  const { data: quizzes } = useQuizzes(courseId);
  const { quizzes: learnerQuizzes } = useLearnerQuizzes(quizzes);

  const courseAttempts = (quizAttempts || []).filter((a) => a.course_id === courseId);

  // Same split and same average as the course page (src/lib/quizStats).
  const { regular: regularAttempts, exams: mockAttempts } = splitAttemptsByKind(courseAttempts, learnerQuizzes);
  const quizAvg = averageAttemptPercent(regularAttempts);
  const mockAvg = averageAttemptPercent(mockAttempts);

  const readinessScore = readiness?.overall ?? 0;
  const readinessLabel = readiness ? READINESS_LABELS[readiness.level] : "Not started";

  const allComplete = totalLessons > 0 && completedLessons >= totalLessons;
  const levelLabel = courseLevel ? LEVEL_LABELS[courseLevel.toLowerCase()] : null;
  const notStarted = courseActionLabel(percentage) === "Start";

  // Resume the lesson itself; the course overview stays one click away.
  const handleContinue = () => {
    navigate(allComplete || !nextLessonId ? `/courses/${courseSlug}` : `/courses/${courseId}/lesson/${nextLessonId}`);
  };

  // Lesson totals not known yet: hold the card back rather than flash
  // "0/0 lessons" and a "Start" label that then changes.
  if (progressLoading) {
    return (
      <Card className="p-5" aria-busy="true" aria-label="Loading your current course">
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="h-10 w-36 shrink-0" />
        </div>
        <Skeleton className="mb-4 h-6 w-full" />
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-3 min-[380px]:gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-xs font-semibold text-muted-foreground">
              {notStarted ? "Your current course" : "Continue where you left off"}
            </p>
            {levelLabel && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                {levelLabel}
              </Badge>
            )}
          </div>
          <h3 className="text-base md:text-lg font-semibold text-foreground break-words">
            {courseTitle}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5 break-words">
            {allComplete ? (
              <span>All lessons complete. Revisit any lesson or retake a quiz.</span>
            ) : (
              <>
                <span>{notStarted ? "First lesson: " : "Next lesson: "}</span>
                {nextLessonTitle}
              </>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!allComplete && (
            <Button variant="outline" onClick={() => navigate(`/courses/${courseSlug}`)}>
              Course overview
            </Button>
          )}
          <Button onClick={handleContinue} className="gap-1.5">
            <Play className="w-3.5 h-3.5" />
            {allComplete ? "Review course" : notStarted ? "Start lesson" : "Resume lesson"}
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-muted-foreground">
            {completedLessons}/{totalLessons} lessons
          </span>
          <span className="font-medium text-foreground">{percentage}%</span>
        </div>
        <Progress value={percentage} className="h-1.5" />
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-3 min-[380px]:gap-4">
        <div className="min-w-0 border-l border-border pl-3 py-1 break-words">
          <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground mb-1">
            <Target className="mt-0.5 w-3 h-3 shrink-0" />
            Readiness estimate
          </div>
          <p className={`text-xl font-bold ${readiness ? getScoreColor(readinessScore) : "text-foreground"}`}>
            {readiness ? `${readinessScore}%` : "–"}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 break-words">{readiness ? readinessLabel : "Calculating"}</p>
        </div>

        <div className="min-w-0 border-l border-border pl-3 py-1 break-words">
          <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground mb-1">
            <FileQuestion className="mt-0.5 w-3 h-3 shrink-0" />
            Quiz average
          </div>
          <p className={`text-xl font-bold ${quizAvg !== null ? getScoreColor(quizAvg) : "text-foreground"}`}>
            {quizAvg !== null ? `${quizAvg}%` : "-"}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {regularAttempts.length > 0
              ? `${regularAttempts.length} attempt${regularAttempts.length !== 1 ? "s" : ""}`
              : "no quizzes yet"}
          </p>
        </div>

        <div className="min-w-0 border-l border-border pl-3 py-1 break-words">
          <div className="flex items-start gap-1.5 text-[11px] text-muted-foreground mb-1">
            <GraduationCap className="mt-0.5 w-3 h-3 shrink-0" />
            Mock average
          </div>
          <p className={`text-xl font-bold ${mockAvg !== null ? getScoreColor(mockAvg) : "text-foreground"}`}>
            {mockAvg !== null ? `${mockAvg}%` : "-"}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {mockAttempts.length > 0
              ? `${mockAttempts.length} attempt${mockAttempts.length !== 1 ? "s" : ""}`
              : "no mocks yet"}
          </p>
        </div>
      </div>
    </Card>
  );
};

export default memo(CurrentCourseCard);
