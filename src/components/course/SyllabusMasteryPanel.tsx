import { Link } from "react-router-dom";
import { Brain, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CompactMasteryRadar } from "@/components/course/CompactMasteryRadar";
import { splitAxisLabel } from "@/components/course/EnrolledCourseDashboard/helpers";
import { masteryBandStyle, practicePath } from "@/lib/masteryDisplay";

export interface MasteryPanelArea {
  index: number;
  title: string;
  score: number;
  attempted: number;
}

interface Props {
  areas: MasteryPanelArea[];
  courseSlug?: string;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  interactive?: boolean;
  headingAs?: "h2" | "h3" | "p";
}

export function SyllabusMasteryPanel({
  areas,
  courseSlug,
  loading = false,
  error = false,
  onRetry,
  interactive = true,
  headingAs = "h3",
}: Props) {
  const practised = areas.filter((area) => area.attempted > 0).length;
  const Heading = headingAs;
  const radarAreas = areas.map((area) => {
    const { prefix } = splitAxisLabel(area.title);
    return {
      label: prefix || String(area.index + 1),
      score: area.attempted > 0 ? area.score : 0,
    };
  });

  return (
    <section className="rounded-lg border border-border bg-card p-3 sm:p-4" aria-labelledby="syllabus-mastery-heading">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Brain className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <Heading id="syllabus-mastery-heading" className="text-[0.9375rem] font-semibold leading-snug text-foreground">
              Syllabus Mastery
            </Heading>
            <p className="text-xs text-muted-foreground">
              {loading
                ? "Loading mastery…"
                : error
                  ? "Mastery could not be loaded"
                  : areas.length === 0
                    ? "Syllabus areas will appear here"
                    : `${practised} of ${areas.length} area${areas.length === 1 ? "" : "s"} practised`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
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

      {loading ? (
        <div className="grid gap-3 md:grid-cols-[11rem_minmax(0,1fr)]" aria-busy="true" aria-label="Loading syllabus mastery">
          <Skeleton className="mx-auto h-40 w-40 rounded-full" />
          <div className="space-y-2">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-12 w-full" />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4" role="alert">
          <p className="text-sm text-foreground">Syllabus mastery could not be loaded.</p>
          {onRetry && (
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              <RotateCcw className="h-4 w-4" />
              Try again
            </Button>
          )}
        </div>
      ) : areas.length === 0 ? (
        <p className="text-sm text-muted-foreground">No syllabus areas are listed for this course yet.</p>
      ) : (
        <>
          <div className="grid items-center gap-3 min-[400px]:grid-cols-[8.5rem_minmax(0,1fr)] md:grid-cols-[11rem_minmax(0,1fr)] lg:grid-cols-[11.5rem_minmax(0,1fr)]">
            <div className="mx-auto w-full max-w-[11.5rem] min-[400px]:max-w-none">
              <CompactMasteryRadar areas={radarAreas} className="h-auto w-full overflow-visible" labelledBy="syllabus-mastery-heading" />
            </div>
            <ul className="grid min-w-0 gap-1">
              {areas.map((area) => {
                const { prefix, subtitle } = splitAxisLabel(area.title);
                const style = masteryBandStyle(area.score, area.attempted);
                const practisedArea = area.attempted > 0;
                const body = (
                  <>
                    <span className="min-w-0 break-words text-sm text-foreground">
                      {prefix ? <span className="mr-1 font-semibold text-muted-foreground">{prefix}:</span> : null}
                      {subtitle || area.title}
                    </span>
                    <span className={`text-sm font-bold tabular-nums ${style.textClass}`}>
                      {practisedArea ? `${Math.round(area.score)}%` : "—"}
                    </span>
                    <span className="col-span-2 flex items-center gap-2 sm:col-span-1">
                      <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
                        <span
                          className={`block h-full rounded-full ${style.barClass}`}
                          style={{ width: `${practisedArea ? Math.max(0, Math.min(100, area.score)) : 0}%` }}
                        />
                      </span>
                    </span>
                    <span className={`text-xs font-medium ${style.textClass}`}>{style.label}</span>
                  </>
                );
                const className = `grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 rounded-md px-2 py-2 ${style.rowClass}`;
                if (interactive && courseSlug) {
                  return (
                    <li key={area.index}>
                      <Link
                        to={practicePath(courseSlug, area.index)}
                        className={`${className} hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
                      >
                        {body}
                      </Link>
                    </li>
                  );
                }
                return (
                  <li key={area.index} className={className}>
                    {body}
                  </li>
                );
              })}
            </ul>
          </div>

          {interactive && courseSlug && (
            <div className="mt-3 flex flex-wrap gap-2">
              {practised === 0 ? (
                <Button asChild>
                  <Link to={practicePath(courseSlug)}>Start practising</Link>
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <Link to={practicePath(courseSlug)}>Practise weak areas</Link>
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
