import { Link } from "react-router-dom";
import { BookOpen, Brain, Play, Zap } from "lucide-react";
import { CompactMasteryRadar } from "@/components/course/CompactMasteryRadar";
import { masteryBandStyle } from "@/lib/masteryDisplay";
import { BA2_COURSE_SLUG, BA2_COURSE_TITLE, HERO_DASHBOARD_SAMPLE } from "@/lib/heroDashboardSample";

export function HeroExampleDashboard() {
  const sample = HERO_DASHBOARD_SAMPLE;
  const radarAreas = sample.areas.map((area) => ({ label: area.prefix, score: area.score }));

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

      <div className="mb-2.5 grid gap-2.5 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] xl:grid-cols-1">
        <div className="rounded-lg border border-border bg-card px-3.5 py-3 xl:px-4 xl:py-2.5">
          <div className="flex items-center justify-between gap-3 xl:grid xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:items-center">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              Course progress
            </p>
            <p className="hidden items-baseline justify-end gap-1 xl:flex">
              <span className="text-[1.375rem] font-bold leading-none text-foreground">{sample.completedLessons}</span>
              <span className="text-sm text-muted-foreground">/ {sample.totalLessons} lessons completed</span>
            </p>
            <span className="text-sm font-semibold text-foreground">{sample.progressPercentage}%</span>
          </div>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-1 xl:hidden">
            <span className="text-[1.75rem] font-bold leading-none text-foreground">{sample.completedLessons}</span>
            <span className="text-sm text-muted-foreground">/ {sample.totalLessons} lessons completed</span>
          </p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted xl:mt-2">
            <div className="h-full rounded-full bg-primary" style={{ width: `${sample.progressPercentage}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-primary/30 bg-primary/[0.06] px-3.5 py-3 xl:flex xl:items-center xl:justify-between xl:gap-3 xl:px-4 xl:py-2.5">
          <div className="contents xl:block xl:min-w-0">
            <p className="col-start-1 row-start-1 flex items-center gap-1.5 text-xs font-medium text-primary xl:mb-0.5">
              <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              UP NEXT · Chapter {sample.nextChapter}
            </p>
            <p className="col-span-2 row-start-2 break-words text-sm font-semibold leading-snug text-foreground sm:text-base xl:col-auto xl:row-auto xl:whitespace-nowrap">
              {sample.nextLessonTitle}
            </p>
          </div>
          <Link
            to={`/courses/${BA2_COURSE_SLUG}`}
            className="col-start-2 row-start-1 inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover sm:text-sm xl:col-auto xl:row-auto"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Start Lesson
          </Link>
        </div>
      </div>

      <section className="rounded-lg border border-border bg-card p-3 sm:p-3.5" aria-labelledby="hero-syllabus-mastery">
        <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)] lg:grid-cols-[11rem_minmax(0,1fr)]">
          <div className="col-start-2 row-start-1 mb-2 sm:col-span-2 sm:mb-2 sm:flex sm:items-center sm:justify-between sm:gap-3">
            <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
              <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary sm:flex">
                <Brain className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p id="hero-syllabus-mastery" className="text-[0.9375rem] font-semibold leading-snug text-foreground">
                  Syllabus Mastery
                </p>
                <p className="text-xs text-muted-foreground">4 of 4 areas practised</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground sm:mt-0 sm:flex-row sm:items-center sm:gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-3.5 rounded-sm border border-primary bg-primary/25" />
                Your score
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3.5 border-t border-dashed border-muted-foreground" />
                75% target
              </span>
            </div>
          </div>
          <div className="col-start-1 row-start-1 mx-auto w-full max-w-[9.5rem] sm:col-start-1 sm:row-start-2 sm:max-w-[10.5rem] xl:max-w-[9.75rem]">
            <CompactMasteryRadar
              areas={radarAreas}
              labelledBy="hero-syllabus-mastery"
              className="h-auto w-full overflow-visible"
            />
          </div>
          <ul className="col-span-2 mt-2 grid min-w-0 gap-0.5 border-t border-border pt-2 sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:mt-0 sm:border-0 sm:pt-0">
            {sample.areas.map((area) => {
              const style = masteryBandStyle(area.score, area.attempted);
              return (
                <li
                  key={area.index}
                  className={`grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 rounded-md px-1.5 py-1.5 ${style.rowClass}`}
                >
                  <span className="col-span-3 min-w-0 break-words text-[0.8125rem] leading-snug text-foreground">
                    <span className="mr-1 font-semibold text-muted-foreground">{area.prefix}:</span>
                    {area.title}
                  </span>
                  <span className="h-1.5 min-w-0 overflow-hidden rounded-full bg-secondary">
                    <span className={`block h-full rounded-full ${style.barClass}`} style={{ width: `${area.score}%` }} />
                  </span>
                  <span className={`text-right text-xs font-medium ${style.textClass}`}>{style.label}</span>
                  <span className={`text-right text-xs font-bold tabular-nums ${style.textClass}`}>{area.score}%</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </aside>
  );
}
