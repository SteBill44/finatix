import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Target, BookOpen, FileQuestion, GraduationCap,
  TrendingUp, TrendingDown, Minus, RotateCcw,
} from "lucide-react";
import { getScoreColor, getReadinessLabel, READINESS_EXPLANATION } from "./helpers";
import type { ReadinessScore } from "@/hooks/useReadinessScore";

interface Props {
  readiness: ReadinessScore;
  completedLessons: number;
  totalLessons: number;
  progressPercentage: number;
  scoreTrend: number | null;
  totalQuestionsAttempted: number;
  /** Practice questions answered, from the same mastery record the practice page shows. */
  practiceQuestionsAnswered?: number;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}

export const StatsStrip = ({
  readiness,
  completedLessons,
  totalLessons,
  progressPercentage,
  scoreTrend,
  totalQuestionsAttempted,
  practiceQuestionsAnswered = 0,
  loading = false,
  error = false,
  onRetry,
}: Props) => {
  const readinessLabel = getReadinessLabel(readiness.level);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy="true" aria-label="Loading course figures">
        {[0, 1, 2, 3].map((key) => (
          <Card key={key} className="p-4">
            <Skeleton className="mb-3 h-3 w-24" />
            <Skeleton className="h-8 w-16" />
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-4" role="alert">
        <p className="text-sm text-foreground">Readiness figures could not be loaded.</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            <RotateCcw className="h-4 w-4" />
            Try again
          </Button>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Exam Readiness */}
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <Target className="w-3.5 h-3.5" />
            Exam Readiness
          </div>
          <p className={`text-3xl font-bold ${getScoreColor(readiness.overall)}`}>
            {readiness.overall}%
          </p>
          <Badge variant="outline" className={`mt-2 text-xs ${readinessLabel.color}`}>
            {readinessLabel.label}
          </Badge>
        </Card>

        {/* Lessons */}
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            Lessons
          </div>
          <div className="flex items-end gap-1">
            <span className="text-3xl font-bold text-foreground">{completedLessons}</span>
            <span className="text-sm text-muted-foreground mb-1">/ {totalLessons}</span>
          </div>
          <Progress value={progressPercentage} className="h-1.5 mt-2" />
        </Card>

        {/* Quiz Average + trend + questions count */}
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <FileQuestion className="w-3.5 h-3.5" />
            Quiz Average
          </div>
          <div className="flex items-end gap-2">
            <span className={`text-3xl font-bold ${readiness.quizzesTaken > 0 ? getScoreColor(readiness.averageQuizScore) : "text-muted-foreground"}`}>
              {readiness.quizzesTaken > 0 ? `${readiness.averageQuizScore}%` : "-"}
            </span>
            {scoreTrend !== null && (
              <span className={`flex items-center gap-0.5 text-xs font-medium mb-1 ${
                scoreTrend > 0 ? "text-success" : scoreTrend < 0 ? "text-destructive" : "text-muted-foreground"
              }`}>
                {scoreTrend > 0 ? <TrendingUp className="w-3 h-3" /> : scoreTrend < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {scoreTrend > 0 ? "+" : ""}{scoreTrend}%
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {totalQuestionsAttempted > 0
              ? `${totalQuestionsAttempted.toLocaleString()} quiz ${totalQuestionsAttempted === 1 ? "question" : "questions"} answered`
              : "No quizzes taken yet"}
            {practiceQuestionsAnswered > 0 &&
              ` · ${practiceQuestionsAnswered.toLocaleString()} practice ${practiceQuestionsAnswered === 1 ? "question" : "questions"}`}
          </p>
        </Card>

        {/* Mock Exam */}
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <GraduationCap className="w-3.5 h-3.5" />
            Mock Exam Avg
          </div>
          <p className={`text-3xl font-bold ${readiness.mockExamsTaken > 0 ? getScoreColor(readiness.averageMockScore) : "text-muted-foreground"}`}>
            {readiness.mockExamsTaken > 0 ? `${readiness.averageMockScore}%` : "-"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {readiness.mockExamsTaken > 0
              ? `${readiness.mockExamsTaken} exam${readiness.mockExamsTaken !== 1 ? "s" : ""} taken`
              : "No mocks attempted"}
          </p>
        </Card>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground break-words">{READINESS_EXPLANATION}</p>
    </div>
  );
};
