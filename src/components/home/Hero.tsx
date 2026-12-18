import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { EXAM_GROUPS, examName } from "@/lib/examPresentation";

const PILLARS = ["Enterprise", "Performance", "Financial", "Case study"];
const ROW = "grid grid-cols-4 sm:grid-cols-[7.5rem_repeat(4,minmax(0,1fr))]";
const LABEL = "col-span-4 border-b border-border px-4 py-2 text-sm font-semibold sm:col-span-1 sm:flex sm:items-center sm:border-b-0 sm:border-r sm:py-0";

/**
 * Says what Finatix is, then puts the whole qualification in reach:
 * every exam code in the grid opens its course. Real catalogue data only.
 */
const Hero = () => {
  const [certificate, ...professional] = EXAM_GROUPS;
  const cell = (exam: (typeof certificate.exams)[number], i: number) => (
    <Link
      key={exam.code}
      to={`/courses/${exam.courseSlug}`}
      title={examName(exam)}
      aria-label={`${exam.code}: ${examName(exam)}`}
      onClick={() => trackEvent("hero_cta_click", { cta: `exam_${exam.code.toLowerCase()}` })}
      className={`exam-cell ${i > 0 ? "border-l border-border" : ""}`}
    >
      {exam.code}
    </Link>
  );

  return (
    <section aria-labelledby="hero-title" className="border-b border-border bg-background">
      <div className="container grid items-center gap-12 px-5 py-14 md:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16 lg:py-20">
        <div className="min-w-0">
          <h1 id="hero-title" className="text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl xl:text-6xl">
            <span className="block text-foreground">Launch your career</span>
            <span className="block text-primary">in management accounting.</span>
          </h1>
          <p className="lede mt-6">
            Finatix is an independent study platform for all sixteen CIMA exams. Each course has lessons in syllabus order, marked practice questions and flashcards. The four Certificate courses are free.
          </p>
          <div className="mt-8 flex flex-col items-start gap-x-6 gap-y-4 sm:flex-row sm:items-center">
            <Button asChild size="lg">
              <Link to="/courses" onClick={() => trackEvent("hero_cta_click", { cta: "explore_courses" })}>Browse all exams<ArrowRight /></Link>
            </Button>
            <Link
              to="/cima-journey"
              onClick={() => trackEvent("hero_cta_click", { cta: "cima_journey" })}
              className="text-sm font-semibold underline decoration-primary decoration-2 underline-offset-4 hover:text-primary"
            >
              New to CIMA? See where to start
            </Link>
          </div>
        </div>

        <nav aria-label="Go straight to your exam" className="min-w-0">
          <p className="mb-3 text-sm font-semibold text-foreground">Know your exam? Go straight to it.</p>
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className={ROW}>
              <Link to="/courses?level=certificate" className={`${LABEL} hover:text-primary`}>{certificate.label}</Link>
              {certificate.exams.map(cell)}
            </div>
            <div className={`${ROW} border-y border-border bg-secondary/60 text-[11px] font-medium text-muted-foreground`}>
              <span className="hidden sm:block" aria-hidden="true" />
              {PILLARS.map((pillar) => <span key={pillar} className="px-1 py-2 text-center">{pillar}</span>)}
            </div>
            {professional.map((group, row) => (
              <div key={group.level} className={`${ROW} ${row > 0 ? "border-t border-border" : ""}`}>
                <Link to={`/courses?level=${group.level}`} className={`${LABEL} hover:text-primary`}>{group.label}</Link>
                {group.exams.map(cell)}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            After the Certificate, each level has one exam from each pillar, then a case study that combines them.
          </p>
        </nav>
      </div>
    </section>
  );
};

export default Hero;
