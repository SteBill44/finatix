import { formatPassMark, meetsPassRule, passRuleFor } from "@/lib/passMark";
/**
 * Pure helpers for EnrolledCourseDashboard. No React, no I/O - easy to unit test.
 */

export interface SyllabusArea {
  title: string;
  weight: string;
  topics?: string[];
}

export interface Lesson {
  id: string;
  title: string;
  duration_minutes: number | null;
  order_index: number;
}

export interface AssessmentQuiz {
  id: string;
  title: string;
  description?: string | null;
  quiz_type?: string;
  order_index?: number;
  lesson_id?: string | null;
}

export interface QuizAttempt {
  quiz_id: string | null;
  score: number;
  max_score: number;
  attempted_at: string;
}

export type AssessmentItem = {
  id: string;
  title: string;
  type: "lesson_quiz" | "mock_exam" | "final_exam" | "other";
  description?: string | null;
  attemptsCount: number;
  bestScorePct: number | null;
  lastScorePct: number | null;
  lastAttemptedAt: string | null;
  passed: boolean;
  /** Pass mark that applies to this quiz, ready to show, e.g. "80%" or "66.67%". */
  passMark: string;
};


/**
 * Split a syllabus area title into a short prefix code (e.g. "A") and a subtitle.
 *  "A: Strategy Process"   → { prefix: "A",  subtitle: "Strategy Process" }
 *  "A. External Analysis"  → { prefix: "A",  subtitle: "External Analysis" }
 *  "Management Accounting" → { prefix: "",   subtitle: "Management Accounting" }
 */
export const splitAxisLabel = (title: string): { prefix: string; subtitle: string } => {
  const prefixMatch = title.match(/^([A-Z]\d*)\s*[:.\-)]\s*(.*)$/);
  if (prefixMatch) {
    return { prefix: prefixMatch[1], subtitle: prefixMatch[2].trim() };
  }
  return { prefix: "", subtitle: title.trim() };
};

/** Syllabus chart labels wrap in full; these sizes leave room for the longest area names. */
export const RADAR_LABEL = {
  maxLines: 6,
  mobile: { maxChars: 13 },
  desktop: { maxChars: 18 },
} as const;

/**
 * Wrap a label onto as many lines as it needs, each up to `maxChars` where the
 * words allow, breaking between words. The whole label is always returned:
 * nothing is cut short or ended with an ellipsis. `maxLines` is the number of
 * lines the chart leaves room for, kept for callers that size their margins.
 */
export const wrapSubtitle = (text: string, maxChars: number, _maxLines?: number): string[] => {
  const words = (text ?? "").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
};

export const getScoreColor = (score: number): string => {
  if (score >= 75) return "text-success";
  if (score >= 50) return "text-warning";
  if (score >= 25) return "text-warning";
  return "text-destructive";
};

export type ReadinessLevel = "not-started" | "beginning" | "developing" | "proficient" | "ready";

/** Exam Ready follows the readiness hook's gated level, not the raw percentage. */
export const getReadinessLabel = (level: ReadinessLevel): { label: string; color: string } => {
  if (level === "ready") return { label: "Exam Ready", color: "bg-success/15 text-success border-success/30" };
  if (level === "proficient") return { label: "Proficient", color: "bg-primary/15 text-primary border-primary/30" };
  if (level === "developing") return { label: "Developing", color: "bg-warning/15 text-warning border-warning/30" };
  if (level === "beginning") return { label: "Building", color: "bg-warning/15 text-warning border-warning/30" };
  return { label: "Getting Started", color: "bg-muted text-muted-foreground border-border" };
};

export const READINESS_EXPLANATION =
  "Readiness combines lesson completion, quiz coverage and mock exam coverage. Untaken quizzes and mocks count as zero. Exam Ready also needs a mock attempt when the course has mocks, recent study, and coverage of most of the course.";

/** Score trend: compare older half vs recent half of attempts. Returns delta % (rounded), or null. */
export const computeScoreTrend = (quizAttempts: QuizAttempt[] | null | undefined): number | null => {
  if (!quizAttempts || quizAttempts.length < 4) return null;
  const sorted = [...quizAttempts].sort(
    (a, b) => new Date(a.attempted_at).getTime() - new Date(b.attempted_at).getTime()
  );
  const mid = Math.floor(sorted.length / 2);
  const older = sorted.slice(0, mid);
  const recent = sorted.slice(mid);
  const olderAvg = older.reduce((s, a) => s + (a.score / a.max_score) * 100, 0) / older.length;
  const recentAvg = recent.reduce((s, a) => s + (a.score / a.max_score) * 100, 0) / recent.length;
  return Math.round(recentAvg - olderAvg);
};

/** Group quizzes by type and attach attempt history. */
export const buildAssessments = (
  quizzes: AssessmentQuiz[] | null | undefined,
  quizAttempts: QuizAttempt[] | null | undefined,
  courseSlug?: string | null,
) => {
  const empty = {
    practiceQuizzes: [] as AssessmentItem[],
    mockExams: [] as AssessmentItem[],
    finalExams: [] as AssessmentItem[],
  };
  if (!quizzes?.length) return empty;
  const sorted = [...quizzes].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
  const items: AssessmentItem[] = sorted.map((q) => {
    const attempts = (quizAttempts || []).filter(
      (a) => a.quiz_id === q.id && a.max_score > 0
    );
    const pcts = attempts.map((a) => Math.round((a.score / a.max_score) * 100));
    const best = pcts.length ? Math.max(...pcts) : null;
    const sortedAttempts = [...attempts].sort(
      (a, b) => new Date(b.attempted_at).getTime() - new Date(a.attempted_at).getTime()
    );
    const last = sortedAttempts[0]
      ? Math.round((sortedAttempts[0].score / sortedAttempts[0].max_score) * 100)
      : null;
    const rawType = q.quiz_type || "lesson_quiz";
    const type: AssessmentItem["type"] =
      rawType === "mock_exam" || rawType === "final_exam" || rawType === "lesson_quiz"
        ? rawType
        : "other";
    // Pass marks differ by quiz type; compare raw scores, never the rounded percentage.
    const rule = passRuleFor(rawType, courseSlug);
    return {
      id: q.id,
      title: q.title,
      type,
      description: q.description,
      attemptsCount: attempts.length,
      bestScorePct: best,
      lastScorePct: last,
      lastAttemptedAt: sortedAttempts[0]?.attempted_at || null,
      passed: attempts.some((a) => meetsPassRule(a.score, a.max_score, rule)),
      passMark: formatPassMark(rule),
    };
  });
  return {
    practiceQuizzes: items.filter((i) => i.type === "lesson_quiz" || i.type === "other"),
    mockExams: items.filter((i) => i.type === "mock_exam"),
    finalExams: items.filter((i) => i.type === "final_exam"),
  };
};
