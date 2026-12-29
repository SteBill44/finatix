import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import FinatixLogo from "@/components/FinatixLogo";
import { Progress } from "@/components/ui/progress";
import { quizProgressPercent } from "@/lib/quizStats";

interface QuizFocusHeaderProps {
  title: string;
  exitTo?: string; // link-based exit
  onExit?: () => void; // callback-based exit (e.g. reset session state)
  current: number; // 1-based question number
  total: number;
  /** Questions answered so far. When given, the bar shows this, so it starts at 0%. */
  answered?: number;
  right?: ReactNode; // timer, mode switch, etc.
}

/**
 * Minimal sticky header for full-screen quiz/exam focus mode.
 * Replaces the old gradient hero that pushed questions below the fold.
 */
const QuizFocusHeader = ({ title, exitTo, onExit, current, total, answered, right }: QuizFocusHeaderProps) => {
  const progress = quizProgressPercent(answered ?? current, total);

  const exitClasses =
    "flex items-center justify-center w-9 h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors shrink-0";

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border">
      <div className="flex items-center gap-3 px-3 sm:px-5 md:px-8 min-h-16 py-2">
        {exitTo ? (
          <Link to={exitTo} aria-label="Exit quiz" className={exitClasses}>
            <X className="w-5 h-5" />
          </Link>
        ) : (
          <Button variant="ghost" size="icon" type="button" onClick={onExit} aria-label="Exit quiz" className={exitClasses}>
            <X className="w-5 h-5" />
          </Button>
        )}

        <div className="hidden md:block mr-3 border-r border-border pr-5"><FinatixLogo size="sm" /></div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold leading-snug text-foreground break-words">{title}</p>
          <p className="text-xs text-muted-foreground">
            Question {current} of {total}
          </p>
        </div>

        {right && <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 max-w-[55%]">{right}</div>}
      </div>

      <Progress value={progress} className="h-1 rounded-none" aria-label={`${Math.round(progress)}% complete`} />
    </header>
  );
};

export default QuizFocusHeader;
