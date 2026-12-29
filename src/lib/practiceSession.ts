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
  /** True when the question belongs to this lesson. Only such lessons are linked now. */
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

/** Chapter notes for a textbook chapter that has no lesson: a title and a private storage path. */
export interface ChapterNotes {
  title: string;
  /** Object path in the private resources bucket, never a URL. */
  path: string;
}

/** One row of practice_chapter_notes. */
export interface ChapterNotesRow {
  source_topic: string;
  chapter_title: string;
  storage_path: string;
}

/** Reads the chapterNotes part of a practice answer reply; anything malformed is ignored. */
export function parseChapterNotes(value: unknown): ChapterNotes | null {
  const notes = value as { title?: unknown; path?: unknown } | null;
  if (!notes || typeof notes.path !== "string") return null;
  const path = notes.path.trim();
  if (!path || path.startsWith("/") || path.includes("://")) return null;
  const title = typeof notes.title === "string" && notes.title.trim() !== "" ? notes.title.trim() : "Chapter notes";
  return { title, path };
}

/** Chapter notes by textbook-chapter topic, from the course catalogue. */
export function chapterNotesByTopic(rows: ChapterNotesRow[] | null | undefined): Map<string, ChapterNotes> {
  const map = new Map<string, ChapterNotes>();
  for (const row of rows ?? []) {
    const topic = row.source_topic?.trim();
    const path = row.storage_path?.trim();
    if (!topic || !path) continue;
    map.set(topic, { title: row.chapter_title?.trim() || topic, path });
  }
  return map;
}

/**
 * What to point the student at after an answer. A lesson always wins: when
 * the question has one, the chapter PDF is not offered as well.
 */
export function answerReference(result: {
  lesson?: PracticeLessonLink | null;
  topic?: string | null;
  chapterNotes?: ChapterNotes | null;
}): { lesson: PracticeLessonLink | null; topic: string | null; chapterNotes: ChapterNotes | null } {
  const lesson = result.lesson ?? null;
  return {
    lesson,
    topic: result.topic?.trim() || null,
    chapterNotes: lesson ? null : (result.chapterNotes ?? null),
  };
}

export interface LessonRevisitRow extends LessonMasteryLike {
  lesson_title?: string | null;
  questions_correct?: number | null;
}

export interface TopicMasteryLike {
  source_topic: string;
  questions_attempted: number;
  questions_correct?: number | null;
  mastery_score: number;
}

/** Below this many answered questions a percentage says too little to show. */
export const MIN_ANSWERS_FOR_PERCENT = 5;

/**
 * How a mastery figure is shown. With only a few answers the smoothed score
 * (40% after 0 of 1, 60% after 1 of 1) reads as a verdict it is not, so the
 * plain count is shown until there are enough answers for a percentage.
 * The stored score and the question selection are not affected.
 */
export function masteryStatus(
  attempted: number | null | undefined,
  correct: number | null | undefined,
  score: number | null | undefined,
): string {
  const total = Math.max(0, Math.trunc(Number(attempted) || 0));
  const right = Math.min(total, Math.max(0, Math.trunc(Number(correct) || 0)));
  if (total === 0) return "Not practised yet";
  if (total < MIN_ANSWERS_FOR_PERCENT) return `${right} of ${total} correct · Building a picture`;
  return `${Math.round(Number(score) || 0)}% (${right} of ${total})`;
}

export interface RevisitItem {
  kind: "lesson" | "topic";
  key: string;
  title: string;
  /** Mastery as a percentage. */
  score: number;
  /** Distinct questions answered, and how many of them were right last time. */
  attempted: number;
  correct: number;
  /** Set for lessons, which can be opened; textbook chapters have no page of their own. */
  lessonId: string | null;
}

/**
 * Practised lessons and textbook-chapter topics below the strength line, in
 * one list, lowest mastery first. With fewer than five answers an entry is
 * only listed when at least one of them was wrong.
 */
export function revisitItems(
  lessons: LessonRevisitRow[] | null | undefined,
  topics: TopicMasteryLike[] | null | undefined,
  limit = 5,
): RevisitItem[] {
  const weak = (attempted: number, correct: number, score: number) =>
    attempted > 0 &&
    Number(score) < STRENGTH_THRESHOLD &&
    (attempted >= MIN_ANSWERS_FOR_PERCENT || correct < attempted);
  const items: RevisitItem[] = [
    ...(lessons ?? []).map((l) => ({
      kind: "lesson" as const,
      key: `lesson:${l.lesson_id}`,
      title: l.lesson_title?.trim() || "Lesson",
      score: Number(l.mastery_score),
      attempted: Number(l.questions_attempted) || 0,
      correct: Number(l.questions_correct) || 0,
      lessonId: l.lesson_id,
    })),
    ...(topics ?? [])
      .filter((t) => t.source_topic?.trim())
      .map((t) => ({
        kind: "topic" as const,
        key: `topic:${t.source_topic.trim()}`,
        title: t.source_topic.trim(),
        score: Number(t.mastery_score),
        attempted: Number(t.questions_attempted) || 0,
        correct: Number(t.questions_correct) || 0,
        lessonId: null,
      })),
  ];
  return items
    .filter((i) => weak(i.attempted, i.correct, i.score))
    .sort((a, b) => a.score - b.score || a.title.localeCompare(b.title) || a.key.localeCompare(b.key))
    .slice(0, limit);
}

export interface ReviewNextItem {
  kind: "lesson" | "topic";
  key: string;
  title: string;
  /** Set for lessons, which can be opened. */
  lessonId: string | null;
  /** Set for textbook chapters that have a notes PDF, which can be opened. */
  notes: ChapterNotes | null;
  missedThisSession: boolean;
  /** One line saying where the student stands, e.g. "Missed in this session · 1 of 2 correct · Building a picture". */
  status: string;
}

export const MISSED_THIS_SESSION = "Missed in this session";

/**
 * The single "What to review next" list for the end of a session: what was
 * missed in the session first, then other weak lessons and textbook chapters,
 * each shown once.
 */
export function reviewNextItems(input: {
  lessons?: LessonRevisitRow[] | null;
  topics?: TopicMasteryLike[] | null;
  missedLessons?: Array<Pick<PracticeLessonLink, "id" | "title">> | null;
  missedTopics?: string[] | null;
  /** The course's chapter notes catalogue (practice_chapter_notes). */
  chapterNotes?: ChapterNotesRow[] | null;
  /** Notes returned with answers in this session, by topic; used when the catalogue has none. */
  sessionNotes?: Record<string, ChapterNotes> | null;
  limit?: number;
}): ReviewNextItem[] {
  const limit = input.limit ?? 6;
  const catalogue = chapterNotesByTopic(input.chapterNotes);
  const notesFor = (topic: string): ChapterNotes | null =>
    catalogue.get(topic) ?? input.sessionNotes?.[topic] ?? null;
  const lessonRows = new Map((input.lessons ?? []).map((l) => [l.lesson_id, l]));
  const topicRows = new Map(
    (input.topics ?? []).filter((t) => t.source_topic?.trim()).map((t) => [t.source_topic.trim(), t]),
  );
  const missedStatus = (row?: { questions_attempted: number; questions_correct?: number | null; mastery_score: number }) =>
    row && Number(row.questions_attempted) > 0
      ? `${MISSED_THIS_SESSION} · ${masteryStatus(row.questions_attempted, row.questions_correct, row.mastery_score)}`
      : MISSED_THIS_SESSION;

  const result: ReviewNextItem[] = [];
  const seen = new Set<string>();
  const add = (item: ReviewNextItem) => {
    if (seen.has(item.key)) return;
    seen.add(item.key);
    result.push(item);
  };

  for (const lesson of input.missedLessons ?? []) {
    if (!lesson?.id) continue;
    const row = lessonRows.get(lesson.id);
    add({
      kind: "lesson",
      key: `lesson:${lesson.id}`,
      title: lesson.title?.trim() || row?.lesson_title?.trim() || "Lesson",
      lessonId: lesson.id,
      notes: null,
      missedThisSession: true,
      status: missedStatus(row),
    });
  }
  for (const raw of input.missedTopics ?? []) {
    const topic = raw?.trim();
    if (!topic) continue;
    add({
      kind: "topic",
      key: `topic:${topic}`,
      title: topic,
      lessonId: null,
      notes: notesFor(topic),
      missedThisSession: true,
      status: missedStatus(topicRows.get(topic)),
    });
  }

  for (const item of revisitItems(input.lessons, input.topics, Number.POSITIVE_INFINITY)) {
    if (result.length >= limit) break;
    add({
      kind: item.kind,
      key: item.key,
      title: item.title,
      lessonId: item.lessonId,
      notes: item.kind === "topic" ? notesFor(item.title) : null,
      missedThisSession: false,
      status: masteryStatus(item.attempted, item.correct, item.score),
    });
  }
  return result;
}
