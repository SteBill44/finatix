import { BookOpen } from "lucide-react";

interface Props {
  completedLessons: number;
  totalLessons: number;
  progressPercentage: number;
}

export function CourseProgressSummary({ completedLessons, totalLessons, progressPercentage }: Props) {
  return (
    <div className="rounded-lg border border-border bg-card p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          Course progress
        </p>
        <span className="text-sm font-semibold text-foreground">{progressPercentage}%</span>
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-1 text-[1.375rem] font-bold leading-none tracking-tight text-foreground sm:text-[1.75rem]">
        <span>{completedLessons}</span>
        <span className="text-sm font-normal tracking-normal text-muted-foreground">
          / {totalLessons} lessons completed
        </span>
      </p>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary" style={{ width: `${progressPercentage}%` }} />
      </div>
    </div>
  );
}
