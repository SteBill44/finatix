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

/** At or above this mastery an area is a strength; below it, it still needs work. */
export const STRENGTH_THRESHOLD = 75;

export interface AreaScore {
  /** Position of the area in the course syllabus. */
  index: number;
  /** Mastery as a percentage. */
  score: number;
  attempted: number;
}

/**
 * Splits practised syllabus areas into focus areas and strengths. The two
 * lists share one threshold, so an area can never appear in both, and each
 * area is counted once even if it was recorded twice.
 */
export function classifyAreas<T extends AreaScore>(
  areas: T[] | null | undefined,
  limit = 3,
): { focus: T[]; strengths: T[] } {
  const seen = new Set<number>();
  const practised = (areas ?? []).filter((a) => {
    if (!(a.attempted > 0) || seen.has(a.index)) return false;
    seen.add(a.index);
    return true;
  });
  const strengths = practised
    .filter((a) => a.score >= STRENGTH_THRESHOLD)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit);
  const focus = practised
    .filter((a) => a.score < STRENGTH_THRESHOLD)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, limit);
  return { focus, strengths };
}
