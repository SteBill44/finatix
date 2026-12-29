import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const createSignedUrl = vi.fn();
const getPublicUrl = vi.fn();
const storageFrom = vi.fn(() => ({ createSignedUrl, getPublicUrl }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: (...args: unknown[]) => storageFrom(...(args as [])) } },
}));

import { isStorageObjectPath, openResourceInNewTab, signedResourceUrl } from "@/lib/storageUrl";
import {
  answerReference,
  chapterNotesByTopic,
  parseChapterNotes,
  reviewNextItems,
} from "@/lib/practiceSession";
import ChapterNotesLink from "@/components/quiz/ChapterNotesLink";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const migration = read("drizzle/migrations/0012_question_lesson_links_and_chapter_notes.sql");
const edge = read("supabase/functions/validate-practice-answer/index.ts");
const types = read("src/integrations/supabase/types.ts");

const body = (name: string) => {
  const start = migration.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  expect(start, name).toBeGreaterThanOrEqual(0);
  return migration.slice(start, migration.indexOf("\n$$;", start));
};
const flat = (sql: string) => sql.replace(/\s+/g, " ");
const SAME_COURSE_LESSON = "l.id = COALESCE(qq.lesson_id, q.lesson_id) AND l.course_id = q.course_id";

describe("question-level lesson links (database)", () => {
  it("adds the three nullable columns without touching access to questions", () => {
    const sql = flat(migration);
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS lesson_id uuid REFERENCES public.lessons(id)");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS chapter_notes_path text");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS chapter_notes_title text");
    expect(sql).not.toMatch(/POLICY[^;]*ON public\.quiz_questions/i);
    expect(sql).not.toMatch(/GRANT[^;]*ON (TABLE )?public\.quiz_questions/i);
    for (const column of ["lesson_id", "chapter_notes_path", "chapter_notes_title"]) {
      const table = types.slice(types.indexOf("quiz_questions: {"));
      expect(table.slice(0, table.indexOf("Relationships"))).toContain(`${column}: string | null`);
    }
  });

  it("refuses a lesson from another course", () => {
    const trigger = flat(body("quiz_question_links_valid"));
    expect(trigger).toContain("JOIN public.lessons l ON l.course_id = q.course_id");
    expect(trigger).toContain("WHERE q.id = NEW.quiz_id AND l.id = NEW.lesson_id");
    expect(trigger).toContain("RAISE EXCEPTION");
    expect(flat(migration)).toContain(
      "BEFORE INSERT OR UPDATE OF lesson_id, quiz_id, chapter_notes_path ON public.quiz_questions",
    );
  });

  it("uses the question's own lesson before the quiz's, in every function", () => {
    for (const name of [
      "get_practice_question_lesson",
      "practice_lesson_mastery",
      "practice_topic_mastery",
      "record_practice_answer",
      "record_quiz_submission_details",
      "get_practice_question_notes",
    ]) {
      expect(flat(body(name)), name).toContain(SAME_COURSE_LESSON);
    }
  });

  it("returns a lesson only when one is directly linked: no area fallback", () => {
    const fn = flat(body("get_practice_question_lesson"));
    expect(fn).toContain(`JOIN public.lessons l ON ${SAME_COURSE_LESSON}`);
    expect(fn).not.toContain("LEFT JOIN");
    expect(fn).not.toMatch(/syllabus_area_index/);
    expect(fn).not.toMatch(/ORDER BY/i);
    expect(fn).toContain("SELECT l.id, l.title, true");
    expect(flat(migration)).toContain(
      "REVOKE ALL ON FUNCTION public.get_practice_question_lesson(uuid) FROM PUBLIC, anon, authenticated",
    );
  });

  it("counts lesson mastery by the resolved lesson, not only quizzes.lesson_id", () => {
    const fn = flat(body("practice_lesson_mastery"));
    expect(fn).toContain("PARTITION BY l.id, a.question_id");
    expect(fn).not.toContain("q.lesson_id IS NOT NULL");
  });

  it("leaves lesson-linked questions out of topic mastery", () => {
    const fn = flat(body("practice_topic_mastery"));
    expect(fn).toContain(`LEFT JOIN public.lessons l ON ${SAME_COURSE_LESSON}`);
    expect(fn).toContain("AND l.id IS NULL");
    expect(fn).toContain("nullif(btrim(qq.source_topic), '') IS NOT NULL");
    expect(fn).not.toContain("AND q.lesson_id IS NULL");
  });

  it("refreshes every lesson among the answered questions of a quiz", () => {
    const fn = flat(body("record_quiz_submission_details"));
    expect(fn).toContain("array_agg(DISTINCT l.id)");
    expect(fn).toContain("WHERE coalesce((e ->> 'was_answered')::boolean, true)");
    expect(fn).toContain("refresh_practice_mastery(p_user_id, p_course_id, v_areas, v_lessons, NULL)");
  });
});

describe("chapter notes (database and server function)", () => {
  it("keeps the catalogue read-only and limited to course access", () => {
    const sql = flat(migration);
    expect(sql).toContain("ALTER TABLE public.practice_chapter_notes ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("GRANT SELECT ON public.practice_chapter_notes TO authenticated");
    expect(sql).not.toMatch(/GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*practice_chapter_notes TO authenticated/);
    expect(sql).not.toMatch(/practice_chapter_notes TO anon/);
    expect(sql.match(/CREATE POLICY[^;]*ON public\.practice_chapter_notes/g)).toHaveLength(1);
    expect(sql).toContain("FOR SELECT TO authenticated USING (public.has_course_access((SELECT auth.uid()), course_id))");
  });

  it("opens only listed objects in storage and keeps the existing conditions", () => {
    const start = migration.indexOf('ALTER POLICY "Enrolled users can view resources" ON storage.objects');
    const policy = flat(migration.slice(start, migration.indexOf(";", start)));
    expect(policy).toContain("bucket_id = 'resources'");
    expect(policy).toContain("public.has_role(auth.uid(), 'admin'::public.app_role)");
    expect(policy).toContain("lr.file_url LIKE ('%/' || objects.name)");
    expect(policy).toContain("name LIKE 'lesson-pdfs/%'");
    expect(policy).toContain("OR public.can_read_practice_notes(objects.name)");
    const check = flat(body("can_read_practice_notes"));
    expect(check).toContain("n.storage_path = p_object_name AND public.has_course_access(auth.uid(), n.course_id)");
    expect(check).toContain("qq.chapter_notes_path = p_object_name AND public.has_course_access(auth.uid(), q.course_id)");
    expect(flat(migration)).not.toMatch(/storage\.buckets/);
  });

  it("offers notes only for a question without a lesson, server-side only, with no answers", () => {
    const fn = flat(body("get_practice_question_notes"));
    expect(fn).toContain("RETURNS TABLE(chapter_title text, storage_path text)");
    expect(fn).toContain("AND l.id IS NULL");
    expect(fn).toContain("n.source_topic = btrim(qq.source_topic)");
    expect(fn).not.toMatch(/correct_answer|explanation|drag_items|hotspot_regions|number_answer/);
    expect(flat(migration)).toContain(
      "REVOKE ALL ON FUNCTION public.get_practice_question_notes(uuid) FROM PUBLIC, anon, authenticated",
    );
  });

  it("returns chapter notes only after recording, only without a lesson, and never the answer", () => {
    const record = edge.indexOf('rpc("record_practice_answer"');
    const lesson = edge.indexOf('rpc("get_practice_question_lesson"');
    const notes = edge.indexOf('rpc("get_practice_question_notes"');
    expect(record).toBeGreaterThan(0);
    expect(lesson).toBeGreaterThan(record);
    expect(notes).toBeGreaterThan(lesson);
    expect(edge).toContain("if (!lesson && !lessonError)");
    expect(edge).toContain("jsonResponse({ isCorrect, explanation, lesson, topic, chapterNotes }");
    expect(edge).not.toMatch(/getPublicUrl|createSignedUrl/);
    expect(edge).not.toMatch(/jsonResponse\(\{[^}]*correct_?answer/i);
  });
});

describe("chapter notes on the practice screen", () => {
  beforeEach(() => {
    createSignedUrl.mockReset();
    getPublicUrl.mockReset();
    storageFrom.mockClear();
  });

  it("prefers the lesson and drops the chapter PDF when a question has both", () => {
    const lesson = { id: "l1", title: "Supply and Demand", isDirect: true };
    const chapterNotes = { title: "Chapter 13: Markets", path: "lesson-pdfs/ba1/ch13.pdf" };
    expect(answerReference({ lesson, topic: "Markets", chapterNotes })).toEqual({
      lesson,
      topic: "Markets",
      chapterNotes: null,
    });
    expect(answerReference({ lesson: null, topic: " Markets ", chapterNotes })).toEqual({
      lesson: null,
      topic: "Markets",
      chapterNotes,
    });
  });

  it("accepts only a storage object path from the server", () => {
    expect(parseChapterNotes({ title: " Chapter 13 ", path: " lesson-pdfs/ba2/ba2-chapter-13.pdf " })).toEqual({
      title: "Chapter 13",
      path: "lesson-pdfs/ba2/ba2-chapter-13.pdf",
    });
    expect(parseChapterNotes({ title: "x", path: "https://example.com/a.pdf" })).toBeNull();
    expect(parseChapterNotes({ title: "x", path: "/a.pdf" })).toBeNull();
    expect(parseChapterNotes({ title: "x" })).toBeNull();
    expect(parseChapterNotes(null)).toBeNull();
  });

  it("turns textbook chapters with notes into links in the review list, lessons unchanged", () => {
    const items = reviewNextItems({
      lessons: [{ lesson_id: "l1", lesson_title: "Budgeting", questions_attempted: 6, questions_correct: 2, mastery_score: 40 }],
      topics: [
        { source_topic: "Chapter 13", questions_attempted: 6, questions_correct: 1, mastery_score: 30 },
        { source_topic: "Chapter 14", questions_attempted: 6, questions_correct: 3, mastery_score: 50 },
      ],
      missedTopics: ["Chapter 15"],
      chapterNotes: [
        { source_topic: "Chapter 13", chapter_title: "Chapter 13: Markets", storage_path: "lesson-pdfs/ba2/ba2-chapter-13.pdf" },
      ],
      sessionNotes: { "Chapter 15": { title: "Chapter 15: Trade", path: "lesson-pdfs/ba2/ba2-chapter-15.pdf" } },
    });
    const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
    expect(byKey["topic:Chapter 13"].notes).toEqual({
      title: "Chapter 13: Markets",
      path: "lesson-pdfs/ba2/ba2-chapter-13.pdf",
    });
    expect(byKey["topic:Chapter 14"].notes).toBeNull();
    expect(byKey["topic:Chapter 15"].notes?.path).toBe("lesson-pdfs/ba2/ba2-chapter-15.pdf");
    expect(byKey["lesson:l1"]).toMatchObject({ lessonId: "l1", notes: null });
    expect(chapterNotesByTopic(null).size).toBe(0);
  });

  it("signs the PDF from the private resources bucket and never asks for a public URL", async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://signed.example/ch13?token=t" }, error: null });
    await expect(signedResourceUrl("lesson-pdfs/ba2/ba2-chapter-13.pdf")).resolves.toBe(
      "https://signed.example/ch13?token=t",
    );
    expect(storageFrom).toHaveBeenCalledWith("resources");
    expect(createSignedUrl).toHaveBeenCalledWith("lesson-pdfs/ba2/ba2-chapter-13.pdf", 3600);
    expect(getPublicUrl).not.toHaveBeenCalled();

    createSignedUrl.mockClear();
    expect(isStorageObjectPath("https://x.example/storage/v1/object/public/resources/a.pdf")).toBe(false);
    await expect(signedResourceUrl("https://x.example/a.pdf")).resolves.toBeNull();
    await expect(signedResourceUrl("/lesson-pdfs/a.pdf")).resolves.toBeNull();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it("opens the signed link when the chapter title is clicked", async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://signed.example/ch13?token=t" }, error: null });
    const tab = { opener: {} as unknown, location: { href: "" }, close: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);

    render(<ChapterNotesLink notes={{ title: "Chapter 13: Markets", path: "lesson-pdfs/ba2/ba2-chapter-13.pdf" }} />);
    fireEvent.click(screen.getByRole("button", { name: /Chapter 13: Markets/ }));

    await waitFor(() => expect(tab.location.href).toBe("https://signed.example/ch13?token=t"));
    expect(open).toHaveBeenCalledWith("", "_blank");
    expect(tab.opener).toBeNull();
    expect(createSignedUrl).toHaveBeenCalledWith("lesson-pdfs/ba2/ba2-chapter-13.pdf", 3600);
    expect(screen.queryByRole("alert")).toBeNull();
    open.mockRestore();
  });

  it("says so when the file cannot be opened", async () => {
    createSignedUrl.mockResolvedValue({ data: null, error: { message: "not allowed" } });
    const tab = { opener: {} as unknown, location: { href: "" }, close: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    await expect(openResourceInNewTab("lesson-pdfs/ba2/missing.pdf")).resolves.toBe(false);
    expect(tab.close).toHaveBeenCalled();
    expect(tab.location.href).toBe("");
    open.mockRestore();
  });

  it("keeps lesson links on the lesson route and uses the signed link component for notes", () => {
    const page = read("src/pages/PracticeMode.tsx");
    expect(page).toContain("`/courses/${course?.id}/lesson/${lessonId}`");
    expect(page).toContain("<ChapterNotesLink notes={item.notes} />");
    expect(page).toContain("{!resultLesson && resultNotes && (");
    expect(page).not.toContain("getPublicUrl");
  });
});
