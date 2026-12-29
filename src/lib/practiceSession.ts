/**
 * Plain-English wording for the practice screens. Pure functions only, so
 * the copy can be unit tested (see src/test/adaptivePractice.test.ts).
 */
import { STRENGTH_THRESHOLD } from "@/lib/practiceStats";
import type { SessionMode } from "@/lib/practicePlan";

/** One row of get_practice_session_focus: the plan for one syllabus area. */
export interface SessionFocusRow {
  syllabus_area_index: number;
  pool_count: number;
  distinct_answered: number;
  mastery_score: number;
  weight: number;
  allocation: number;
  session_mode: SessionMode | string;
}

const areaName = (index: number, titles: Array<string | null | undefined>) =>
  titles[index]?.trim() || `Area ${index + 1}`;

const joinNames = (names: string[]) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/**
 * One sentence explaining why a session contains the questions it does.
 * Returns null when there is nothing to explain (no plan yet).
 */
export function buildSessionFocusSummary(
  plan: SessionFocusRow[] | null | undefined,
  areaTitles: Array<string | null | undefined> = [],
): string | null {
  const rows = (plan ?? []).filter((r) => r.syllabus_area_index >= 0);
  if (rows.length === 0) return null;
  const mode = rows[0].session_mode;

  if (mode === "focused") {
    return `Focused practice: every question comes from ${areaName(rows[0].syllabus_area_index, areaTitles)}.`;
  }

  if (mode === "diagnostic") {
    return rows.length === 1
      ? "Starter diagnostic: questions from this course's syllabus area to build your baseline."
      : `Starter diagnostic: balanced questions across all ${rows.length} syllabus areas to build your baseline.`;
  }

  const weak = rows
    .filter((r) => r.distinct_answered > 0 && r.mastery_score < STRENGTH_THRESHOLD)
    .sort((a, b) => a.mastery_score - b.mastery_score || a.syllabus_area_index - b.syllabus_area_index)
    .slice(0, 2)
    .map((r) => `${areaName(r.syllabus_area_index, areaTitles)} (${Math.round(r.mastery_score)}%)`);

  if (weak.length > 0) {
    return `Tailored to your weak areas: focusing on ${joinNames(weak)}, while keeping all areas fresh.`;
  }

  const unpractised = rows.filter((r) => r.distinct_answered === 0);
  if (unpractised.length > 0) {
    const names = unpractised.slice(0, 2).map((r) => areaName(r.syllabus_area_index, areaTitles));
    return `Tailored to your progress: more questions from ${joinNames(names)}, which you have not practised yet, while keeping all areas fresh.`;
  }
  return "Tailored to your progress: no weak areas right now, so questions are spread across all areas to keep them fresh.";
}

export interface EmptyStateInput {
  /** Practice questions in the whole course; null when not known yet. */
  poolTotal: number | null | undefined;
  /** Title of the chosen focus area, if one was chosen. */
  focusAreaTitle?: string | null;
  /** Chosen difficulty, if one was chosen. */
  difficulty?: string | null;
}

/** Wording for a session with no questions: nothing in the course, or nothing matching the filter. */
export function practiceEmptyState({ poolTotal, focusAreaTitle, difficulty }: EmptyStateInput): {
  kind: "no-pool" | "no-match" | "unknown";
  title: string;
  message: string;
} {
  const filters: string[] = [];
  if (focusAreaTitle) filters.push(`the focus area "${focusAreaTitle}"`);
  if (difficulty) filters.push(`the ${difficulty} difficulty`);

  if (poolTotal === 0) {
    return {
      kind: "no-pool",
      title: "No practice questions yet",
      message: "There are no practice questions in this course yet. Lesson quizzes and mock exams are still available from the course page.",
    };
  }
  if (filters.length > 0) {
    return {
      kind: "no-match",
      title: "No questions match your filter",
      message: `This course has practice questions, but none match ${filters.join(" with ")}. Go back and choose all areas${difficulty ? " and all difficulties" : ""}.`,
    };
  }
  return {
    kind: "unknown",
    title: "No practice questions available",
    message: "We could not find any practice questions for this session. Go back and try again.",
  };
}

/** Difficulty levels that actually have questions, easiest first. */
export function difficultiesWithQuestions(
  distribution: { easy?: number; medium?: number; hard?: number } | null | undefined,
): Array<"easy" | "medium" | "hard"> {
  return (["easy", "medium", "hard"] as const).filter((level) => (distribution?.[level] ?? 0) > 0);
}

/** The Difficulty filter is only worth showing when it can change the result. */
export function showDifficultyFilter(
  distribution: { easy?: number; medium?: number; hard?: number } | null | undefined,
): boolean {
  return difficultiesWithQuestions(distribution).length >= 2;
}

export interface PracticeLessonLink {
  id: string;
  title: string;
  /** True when the question belongs to this lesson; false when matched by syllabus area. */
  isDirect: boolean;
}

export function lessonLinkLabel(lesson: PracticeLessonLink): string {
  const title = lesson.title?.trim() || "this lesson";
  return lesson.isDirect ? `Review lesson: ${title}` : `Related lesson: ${title}`;
}

export interface LessonMasteryLike {
  lesson_id: string;
  questions_attempted: number;
  mastery_score: number;
}

/** Practised lessons below the strength line, weakest first. */
export function weakLessons<T extends LessonMasteryLike>(rows: T[] | null | undefined, limit = 3): T[] {
  return (rows ?? [])
    .filter((r) => r.questions_attempted > 0 && Number(r.mastery_score) < STRENGTH_THRESHOLD)
    .sort((a, b) => Number(a.mastery_score) - Number(b.mastery_score) || a.lesson_id.localeCompare(b.lesson_id))
    .slice(0, limit);
}

/** A question's source topic as shown after answering, e.g. "Textbook chapter: Standard Costing". */
export function topicLabel(topic: string | null | undefined): string | null {
  const name = topic?.trim();
  return name ? `Textbook chapter: ${name}` : null;
}

export interface LessonRevisitRow extends LessonMasteryLike {
  lesson_title?: string | null;
}

export interface TopicMasteryLike {
  source_topic: string;
  questions_attempted: number;
  mastery_score: number;
}

export interface RevisitItem {
  kind: "lesson" | "topic";
  key: string;
  title: string;
  /** Mastery as a percentage. */
  score: number;
  /** Set for lessons, which can be opened; textbook chapters have no page of their own. */
  lessonId: string | null;
}

/**
 * Practised lessons and textbook-chapter topics below the strength line, in
 * one list, lowest mastery first.
 */
export function revisitItems(
  lessons: LessonRevisitRow[] | null | undefined,
  topics: TopicMasteryLike[] | null | undefined,
  limit = 5,
): RevisitItem[] {
  const weak = (attempted: number, score: number) => attempted > 0 && Number(score) < STRENGTH_THRESHOLD;
  const items: RevisitItem[] = [
    ...(lessons ?? [])
      .filter((l) => weak(l.questions_attempted, l.mastery_score))
      .map((l) => ({
        kind: "lesson" as const,
        key: `lesson:${l.lesson_id}`,
        title: l.lesson_title?.trim() || "Lesson",
        score: Number(l.mastery_score),
        lessonId: l.lesson_id,
      })),
    ...(topics ?? [])
      .filter((t) => t.source_topic?.trim() && weak(t.questions_attempted, t.mastery_score))
      .map((t) => ({
        kind: "topic" as const,
        key: `topic:${t.source_topic.trim()}`,
        title: t.source_topic.trim(),
        score: Number(t.mastery_score),
        lessonId: null,
      })),
  ];
  return items
    .sort((a, b) => a.score - b.score || a.title.localeCompare(b.title) || a.key.localeCompare(b.key))
    .slice(0, limit);
}
