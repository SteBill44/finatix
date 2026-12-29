import { CheckCircle, XCircle } from "lucide-react";
import { QUIZ_PASS_PERCENT, isQuizPass } from "@/lib/passMark";

/** Pass or fail line for a results screen, measured against the Finatix pass mark. */
const PassStatus = ({ score, maxScore }: { score: number; maxScore: number }) => {
  const passed = isQuizPass(score, maxScore);
  return (
    <p
      className={`mb-4 flex flex-wrap items-center justify-center gap-2 text-sm font-semibold ${
        passed ? "text-accent" : "text-destructive"
      }`}
    >
      {passed ? (
        <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>
        {passed ? "Passed" : "Not passed"} · pass mark {QUIZ_PASS_PERCENT}%
      </span>
    </p>
  );
};

export default PassStatus;
