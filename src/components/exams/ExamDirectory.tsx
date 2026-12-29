import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { EXAM_GROUPS, examName } from "@/lib/examPresentation";
import type { CimaLevel, Paper } from "@/lib/papers";

/** Homepage tiles stay short: case papers read as "Case study", with the full name kept for assistive tech. */
const directoryExamLabel = (exam: Paper) =>
  exam.kind === "case-study" ? "Case study" : examName(exam);

/** Full class names so the stylesheet keeps a colour for every level. */
const PANEL_CLASS: Record<CimaLevel, string> = {
  certificate: "exam-directory-panel exam-directory-panel-certificate",
  operational: "exam-directory-panel exam-directory-panel-operational",
  management: "exam-directory-panel exam-directory-panel-management",
  strategic: "exam-directory-panel exam-directory-panel-strategic",
};

export default function ExamDirectory({ standalone = false }: { standalone?: boolean }) {
  return (
    <section id="levels" aria-labelledby="exam-directory-title" className="exam-directory scroll-mt-24">
      <div className="container px-5 md:px-8">
        <div className="exam-directory-head">
          <div className="exam-directory-head-copy">
            <h2 id="exam-directory-title" className="section-title">Courses</h2>
            {!standalone && (
              <p className="exam-directory-free">Certificate courses are free with an account.</p>
            )}
          </div>
          {!standalone && (
            <Link to="/courses" className="exam-directory-all">
              Browse all exams
              <ArrowRight className="exam-directory-all-icon" aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="exam-directory-grid">
          {EXAM_GROUPS.map(({ level, label, exams }) => (
            <div key={level} className={PANEL_CLASS[level]}>
              <div className="exam-directory-panel-head">
                <h3 className="exam-directory-level">
                  <Link to={`/courses?level=${level}`}>{label}</Link>
                </h3>
              </div>
              <div className="exam-directory-list">
                {exams.map((exam) => (
                  <Link
                    key={exam.code}
                    to={`/courses/${exam.courseSlug}`}
                    className="exam-directory-exam"
                    aria-label={`${exam.code} ${examName(exam)}`}
                  >
                    <span className="exam-directory-code">{exam.code}</span>
                    <span className="exam-directory-name">{directoryExamLabel(exam)}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
