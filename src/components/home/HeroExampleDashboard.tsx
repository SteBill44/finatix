import { Link } from "react-router-dom";
import { Play, Zap } from "lucide-react";
import { CourseProgressSummary } from "@/components/course/CourseProgressSummary";
import { SyllabusMasteryPanel } from "@/components/course/SyllabusMasteryPanel";
import { BA2_COURSE_SLUG, BA2_COURSE_TITLE, HERO_DASHBOARD_SAMPLE } from "@/lib/heroDashboardSample";

export function HeroExampleDashboard() {
  const sample = HERO_DASHBOARD_SAMPLE;
  return (
    <aside
      aria-label="Example course dashboard"
      className="min-w-0 rounded-lg border border-border bg-background p-3 shadow-lg sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Example course dashboard</p>
        <span className="rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground">
          Sample figures
        </span>
      </div>
      <p className="mb-3 break-words text-lg font-medium leading-snug text-foreground sm:text-[1.375rem]">
        {BA2_COURSE_TITLE}
      </p>
      <div className="mb-2.5 grid gap-2.5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <CourseProgressSummary
          completedLessons={sample.completedLessons}
          totalLessons={sample.totalLessons}
          progressPercentage={sample.progressPercentage}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-primary/30 bg-primary/[0.06] p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            UP NEXT - Chapter {sample.nextChapter}
          </p>
          <Link
            to={`/courses/${BA2_COURSE_SLUG}`}
            className="row-span-2 inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover sm:text-sm"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Start Lesson
          </Link>
          <p className="break-words text-sm font-semibold leading-snug text-foreground sm:text-base">
            {sample.nextLessonTitle}
          </p>
        </div>
      </div>
      <SyllabusMasteryPanel
        areas={sample.areas.map((area) => ({
          index: area.index,
          title: `${area.prefix}: ${area.title}`,
          score: area.score,
          attempted: area.attempted,
        }))}
        interactive={false}
        headingAs="p"
      />
    </aside>
  );
}
