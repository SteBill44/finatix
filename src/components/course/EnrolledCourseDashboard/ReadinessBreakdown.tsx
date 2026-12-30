import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { BarChart3, Calendar, RotateCcw } from "lucide-react";
import { getScoreColor, READINESS_EXPLANATION } from "./helpers";
import type { ReadinessScore } from "@/hooks/useReadinessScore";

interface Props {
  readiness: ReadinessScore;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}

export const ReadinessBreakdown = ({ readiness, loading = false, error = false, onRetry }: Props) => {
  const items = [
    { label: "Lessons", value: readiness.lessonProgress },
    { label: "Quiz coverage (untaken quizzes count as zero)", value: readiness.quizPerformance },
    { label: "Mock exam coverage (untaken mocks count as zero)", value: readiness.mockExamPerformance },
  ];

  if (loading) {
    return (
      <Card className="p-5" aria-busy="true" aria-label="Loading readiness breakdown">
        <Skeleton className="mb-4 h-4 w-40" />
        <div className="space-y-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-5" role="alert">
        <p className="text-sm text-foreground">Readiness breakdown could not be loaded.</p>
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
    <Card className="p-5">
      <div className="flex items-center gap-2 text-xs font-medium text-foreground mb-4">
        <BarChart3 className="w-3.5 h-3.5 text-primary" />
        Readiness Breakdown
      </div>
      <div className="space-y-3">
        {items.map(({ label, value }) => (
          <div key={label}>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs mb-1">
              <span className="min-w-0 break-words text-muted-foreground">{label}</span>
              <span className={`font-medium ${getScoreColor(value)}`}>{value}%</span>
            </div>
            <Progress value={value} className="h-1.5" />
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground break-words">{READINESS_EXPLANATION}</p>
      {readiness.lastActivityDays !== null && (
        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border/50 text-xs text-muted-foreground">
          <Calendar className="w-3 h-3" />
          Last active{" "}
          {readiness.lastActivityDays === 0
            ? "today"
            : readiness.lastActivityDays === 1
            ? "yesterday"
            : `${readiness.lastActivityDays} days ago`}
        </div>
      )}
    </Card>
  );
};
