import { meetsPassRule, passRuleFor } from "@/lib/passMark";
import { ringFill } from "@/lib/quizStats";

interface Props {
  score: number;
  maxScore: number;
  /** quizzes.quiz_type, e.g. "mock_exam" */
  quizType?: string | null;
  courseSlug?: string | null;
}

const SIZE = 128;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Result ring for a quiz or exam: fills in proportion to the score (a full
 * ring at 100%) in the pass or not-passed colour for this kind of quiz.
 */
const ScoreRing = ({ score, maxScore, quizType, courseSlug }: Props) => {
  const fill = ringFill(score, maxScore);
  const percentage = Math.round(fill * 100);
  const passed = meetsPassRule(score, maxScore, passRuleFor(quizType, courseSlug));

  return (
    <div
      className="relative mx-auto mb-6 h-32 w-32"
      role="img"
      aria-label={`${percentage}% · ${passed ? "passed" : "not passed"}`}
    >
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className={`h-full w-full -rotate-90 ${passed ? "text-accent" : "text-destructive"}`}
        aria-hidden="true"
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          className="stroke-border"
        />
        <circle
          data-testid="score-ring-progress"
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          strokeLinecap={fill > 0 && fill < 1 ? "round" : "butt"}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fill)}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-foreground">
        {percentage}%
      </span>
    </div>
  );
};

export default ScoreRing;
