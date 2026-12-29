import { CheckCircle, XCircle } from "lucide-react";
import { formatPassMark, meetsPassRule, passMarkBasis, passRuleFor } from "@/lib/passMark";

interface Props {
  score: number;
  maxScore: number;
  /** quizzes.quiz_type, e.g. "mock_exam" */
  quizType?: string | null;
  courseSlug?: string | null;
}

/** Pass or fail line for a results screen, measured against the pass mark for this kind of quiz. */
const PassStatus = ({ score, maxScore, quizType, courseSlug }: Props) => {
  const rule = passRuleFor(quizType, courseSlug);
  const passed = meetsPassRule(score, maxScore, rule);
  const basis = passMarkBasis(rule);
  return (
    <div className="mb-4">
      <p
        className={`flex flex-wrap items-center justify-center gap-2 text-sm font-semibold ${
          passed ? "text-accent" : "text-destructive"
        }`}
      >
        {passed ? (
          <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>
          {passed ? "Passed" : "Not passed"} · pass mark {formatPassMark(rule)}
        </span>
      </p>
      {basis && <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">{basis}</p>}
    </div>
  );
};

export default PassStatus;
