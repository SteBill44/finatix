import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { EXAM_GROUPS, examName } from "@/lib/examPresentation";
import { Button } from "@/components/ui/button";

export default function ExamDirectory({ standalone = false }: { standalone?: boolean }) {
  return <section id="levels" aria-labelledby="exam-directory-title" className="exam-directory section-space scroll-mt-24 border-b border-border bg-background">
    <div className="container px-5 md:px-8">
      <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <h2 id="exam-directory-title" className="section-title">All sixteen exams, by level</h2>
        <p className="max-w-sm text-muted-foreground">Open an exam to see its lessons, practice and price.</p>
      </div>
      <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
        {EXAM_GROUPS.map(({ level, label, exams }) => <div key={level} className="min-w-0">
          <div className="mb-3 border-t-2 border-foreground pt-4">
            <Link to={`/courses?level=${level}`} className="text-lg font-semibold hover:text-primary">{label}</Link>
          </div>
          <div className="divide-y divide-border">
            {exams.map((exam) => <Link key={exam.code} to={`/courses/${exam.courseSlug}`} className="exam-directory-link group">
              <span className="exam-code">{exam.code}</span>
              <span className="min-w-0 flex-1 text-sm font-medium leading-snug">{examName(exam)}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none" aria-hidden="true" />
            </Link>)}
          </div>
        </div>)}
      </div>
      {!standalone && <div className="mt-9 flex flex-col justify-between gap-4 border-t border-border pt-5 sm:flex-row sm:items-center">
        <p className="text-sm text-muted-foreground">Certificate courses are free with an account.</p>
        <Button asChild variant="outline"><Link to="/courses">Browse all exams <ArrowRight /></Link></Button>
      </div>}
    </div>
  </section>;
}
