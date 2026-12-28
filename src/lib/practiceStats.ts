/**
 * One summary of practice-question performance for every page.
 * Syllabus mastery totals are the running record kept for each student, so
 * they are the source for "questions answered" and overall accuracy; the
 * individual attempt log only adds a recent-accuracy figure when it has rows.
 */
export interface MasteryTotalsRow {
  questions_attempted: number | null;
  questions_correct: number | null;
}

export interface AttemptLogStats {
  totalAttempted: number;
  totalCorrect: number;
  recentAccuracy: number;
}

export interface PracticeSummary {
  answered: number;
  correct: number;
  /** Overall accuracy as a whole percentage; null when nothing has been answered. */
  accuracy: number | null;
  /** Accuracy over the latest logged answers; null when there are none to report. */
  recentAccuracy: number | null;
}

export function summarisePractice(
  mastery: MasteryTotalsRow[] | null | undefined,
  log: AttemptLogStats | null | undefined,
): PracticeSummary {
  const masteryAnswered = (mastery ?? []).reduce((n, m) => n + (m.questions_attempted || 0), 0);
  const masteryCorrect = (mastery ?? []).reduce((n, m) => n + (m.questions_correct || 0), 0);
  const logAnswered = log?.totalAttempted ?? 0;

  // Prefer the mastery record; fall back to the log if mastery is empty.
  const useMastery = masteryAnswered > 0;
  const answered = useMastery ? masteryAnswered : logAnswered;
  const correct = useMastery ? masteryCorrect : log?.totalCorrect ?? 0;

  return {
    answered,
    correct,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : null,
    recentAccuracy: logAnswered > 0 ? log!.recentAccuracy : null,
  };
}
