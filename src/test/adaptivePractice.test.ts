import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COOLDOWN_HOURS,
  DIAGNOSTIC_ANSWERS_PER_AREA,
  MAX_SESSION_QUESTIONS,
  MISSED_RETRY_HOURS,
  OLD_CORRECT_DAYS,
  PRIOR_WEIGHT,
  RECENT_BLEND,
  allocateSlots,
  areaWeight,
  clampQuestionCount,
  reviewTier,
  selectQuestions,
  sessionMode,
  smoothedMastery,
  type CandidateQuestion,
} from "@/lib/practicePlan";
import {
  buildSessionFocusSummary,
  difficultiesWithQuestions,
  lessonLinkLabel,
  practiceEmptyState,
  revisitItems,
  showDifficultyFilter,
  topicLabel,
  weakLessons,
  type SessionFocusRow,
} from "@/lib/practiceSession";
import { STRENGTH_THRESHOLD } from "@/lib/practiceStats";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const migration = read("drizzle/migrations/0009_adaptive_practice_improvements.sql");
const types = read("src/integrations/supabase/types.ts");
const validateFn = read("supabase/functions/validate-practice-answer/index.ts");
const hook = read("src/hooks/useAdaptivePractice.ts");
const submitHook = read("src/hooks/useSubmitQuiz.ts");
const page = read("src/pages/PracticeMode.tsx");

/** Body of one function in the migration, from its CREATE to the closing $$;. */
function sqlFunction(name: string): string {
  const start = migration.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  expect(start, name).toBeGreaterThanOrEqual(0);
  return migration.slice(start, migration.indexOf("\n$$;", start));
}

/** Argument names of a database function, from the types generated from the live schema. */
function functionArgs(name: string): string[] {
  const start = types.indexOf(`\n      ${name}: {`);
  expect(start, name).toBeGreaterThanOrEqual(0);
  const body = types.slice(start, types.indexOf("Returns", start));
  return [...body.matchAll(/(p_\w+)\??:/g)].map((m) => m[1]).sort();
}

const now = new Date("2026-12-29T12:00:00Z");
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const fixed = () => 0.5;

describe("session size", () => {
  it("keeps the count between 1 and 50, defaulting to 10", () => {
    expect(clampQuestionCount(0)).toBe(1);
    expect(clampQuestionCount(-4)).toBe(1);
    expect(clampQuestionCount(1)).toBe(1);
    expect(clampQuestionCount(2)).toBe(2);
    expect(clampQuestionCount(null)).toBe(10);
    expect(clampQuestionCount(undefined)).toBe(10);
    expect(clampQuestionCount(999)).toBe(MAX_SESSION_QUESTIONS);
  });

  it("never gives an area a negative share for 1 or 2 questions", () => {
    const areas = [0, 1, 2, 3].map((area) => ({ area, weight: 1 }));
    for (const count of [1, 2, 3]) {
      const slots = [...allocateSlots(areas, count).values()];
      expect(slots.every((n) => n >= 0)).toBe(true);
      expect(slots.reduce((a, b) => a + b, 0)).toBe(count);
    }
  });
});

describe("smoothed mastery", () => {
  it("does not jump to strong or weak on one answer", () => {
    expect(smoothedMastery(1, 1, 1, 1)).toBe(60);
    expect(smoothedMastery(1, 0, 1, 0)).toBe(40);
    expect(smoothedMastery(1, 1, 1, 1)).toBeLessThan(STRENGTH_THRESHOLD);
  });

  it("is neutral with no answers and settles towards the true rate", () => {
    expect(smoothedMastery(0, 0, 0, 0)).toBe(50);
    expect(smoothedMastery(4, 4, 4, 4)).toBe(75);
    expect(smoothedMastery(4, 0, 4, 0)).toBe(25);
    expect(smoothedMastery(46, 46, 46, 46)).toBe(96);
  });

  it("blends 70% of the last seven days with 30% of all time", () => {
    // Recent 0 of 4 distinct questions, lifetime 10 of 14.
    const expected = 100 * (0.7 * (2 / 8) + 0.3 * (12 / 18));
    expect(smoothedMastery(4, 0, 14, 10)).toBeCloseTo(expected, 1);
    // Nothing recent: lifetime only.
    expect(smoothedMastery(0, 0, 6, 6)).toBeCloseTo(80, 1);
  });

  it("uses the same prior and blend as the database", () => {
    const sql = sqlFunction("smoothed_mastery");
    expect(PRIOR_WEIGHT).toBe(4);
    expect(RECENT_BLEND).toBe(0.7);
    expect(sql).toContain("+ 2.0) / (p_recent_total + 4.0)");
    expect(sql).toContain("+ 2.0) / (p_all_total + 4.0)");
    expect(sql).toMatch(/0\.7 \*/);
    expect(sql).toMatch(/0\.3 \*/);
  });

  it("counts each question once by its latest answer and ignores blank answers", () => {
    for (const name of ["practice_area_mastery", "practice_lesson_mastery"]) {
      const sql = sqlFunction(name);
      expect(sql).toContain("AND a.was_answered");
      expect(sql).toMatch(/row_number\(\) OVER \(\s*PARTITION BY [\w.]+, a\.question_id\s*ORDER BY a\.attempted_at DESC/);
      expect(sql).toContain("WHERE s.rn = 1");
      expect(sql).toContain("interval '7 days'");
    }
    // Lesson mastery only follows a question's real lesson quiz.
    expect(sqlFunction("practice_lesson_mastery")).toContain("q.lesson_id IS NOT NULL");
  });
});

describe("starter diagnostic", () => {
  it("applies until the student averages two answers per covered area", () => {
    expect(DIAGNOSTIC_ANSWERS_PER_AREA).toBe(2);
    expect(sessionMode(0, 4, false)).toBe("diagnostic");
    expect(sessionMode(7, 4, false)).toBe("diagnostic");
    expect(sessionMode(8, 4, false)).toBe("tailored");
    expect(sessionMode(0, 4, true)).toBe("focused");
    expect(sqlFunction("practice_session_plan")).toContain("c.answered < 2 * c.n_areas");
  });

  it("spreads questions evenly across every covered area", () => {
    const areas = [0, 1, 2, 3].map((area) => ({ area, weight: 1 }));
    expect([...allocateSlots(areas, 10).values()]).toEqual([3, 3, 2, 2]);
    expect([...allocateSlots(areas, 20).values()]).toEqual([5, 5, 5, 5]);
    expect([...allocateSlots(areas, 4).values()]).toEqual([1, 1, 1, 1]);
  });
});

describe("tailored weighting", () => {
  it("weighs weak areas above strong ones and boosts areas with few answers", () => {
    expect(areaWeight(25, 10)).toBeGreaterThan(areaWeight(85, 10));
    expect(areaWeight(50, 0)).toBeGreaterThan(areaWeight(50, 20));
    expect(areaWeight(100, 1000)).toBeGreaterThan(0);
    expect(areaWeight(250, -3)).toBeGreaterThan(0);
  });

  it("matches the weights the live database returned in the trial run", () => {
    expect(areaWeight(25, 4)).toBe(1);
    expect(areaWeight(75, 4)).toBe(0.5);
    expect(areaWeight(50, 0)).toBe(0.9);
    const sql = sqlFunction("practice_area_weight");
    expect(sql).toContain("0.1");
    expect(sql).toContain("0.3 * (4.0 /");
  });

  it("matches the allocations the live database returned in the trial run", () => {
    const areas = [
      { area: 0, weight: 1 },
      { area: 1, weight: 0.5 },
      { area: 2, weight: 0.9 },
      { area: 3, weight: 0.9 },
    ];
    expect([...allocateSlots(areas, 10).values()]).toEqual([3, 2, 3, 2]);
    expect([...allocateSlots(areas, 3).values()]).toEqual([1, 0, 1, 1]);
    expect([...allocateSlots(areas, 50).values()]).toEqual([15, 8, 14, 13]);
  });

  it("gives every covered area at least one question when there are enough to go round", () => {
    const areas = [
      { area: 0, weight: 1.4 },
      { area: 1, weight: 0.13 },
      { area: 2, weight: 0.13 },
      { area: 3, weight: 0.13 },
      { area: 4, weight: 0.13 },
    ];
    for (const count of [5, 6, 10, 20, 50]) {
      const slots = [...allocateSlots(areas, count).values()];
      expect(slots.every((n) => n >= 1), `count ${count}`).toBe(true);
      expect(slots.reduce((a, b) => a + b, 0)).toBe(count);
    }
  });

  it("allocates by weight, not by how many questions an area holds", () => {
    // BA2: area 1 holds 208 questions and area 0 only 40.
    const pool: CandidateQuestion[] = [
      ...Array.from({ length: 40 }, (_, i) => ({ id: `a0-${i}`, area: 0, lastCorrect: null, lastAt: null, wrongCount: 0 })),
      ...Array.from({ length: 208 }, (_, i) => ({ id: `a1-${i}`, area: 1, lastCorrect: null, lastAt: null, wrongCount: 0 })),
    ];
    const picked = selectQuestions(pool, [{ area: 0, weight: 1 }, { area: 1, weight: 1 }], 10, now, fixed);
    expect(picked.filter((id) => id.startsWith("a0-")).length).toBe(5);
    expect(picked.length).toBe(10);
  });
});

describe("spaced review", () => {
  it("ranks missed and due, then unseen, then older correct answers", () => {
    expect(reviewTier(false, ago(48), now)).toBe(1);
    expect(reviewTier(null, null, now)).toBe(2);
    expect(reviewTier(true, ago(24 * 8), now)).toBe(3);
    expect(reviewTier(true, ago(24 * 3), now)).toBe(4);
    expect(reviewTier(false, ago(5), now)).toBe(5);
    expect(reviewTier(false, ago(1), now)).toBe(6);
    expect(reviewTier(true, ago(5), now)).toBe(6);
  });

  it("uses the same time limits as the database", () => {
    const sql = sqlFunction("practice_review_tier");
    expect([COOLDOWN_HOURS, MISSED_RETRY_HOURS, OLD_CORRECT_DAYS]).toEqual([24, 4, 7]);
    expect(sql).toContain("interval '24 hours'");
    expect(sql).toContain("interval '4 hours'");
    expect(sql).toContain("interval '7 days'");
  });

  const area0 = [{ area: 0, weight: 1 }];
  const q = (id: string, lastCorrect: boolean | null, hours: number | null, wrongCount = 0): CandidateQuestion => ({
    id, area: 0, lastCorrect, lastAt: hours === null ? null : ago(hours), wrongCount,
  });

  it("brings back a missed question before unseen and older correct ones", () => {
    const pool = [q("unseen", null, null), q("old-right", true, 24 * 10), q("missed", false, 48, 1), q("fresh-right", true, 30)];
    expect(selectQuestions(pool, area0, 4, now, fixed)).toEqual(["missed", "unseen", "old-right", "fresh-right"]);
  });

  it("puts questions missed more often first", () => {
    const pool = [q("missed-once", false, 48, 1), q("missed-thrice", false, 30, 3)];
    expect(selectQuestions(pool, area0, 1, now, fixed)).toEqual(["missed-thrice"]);
  });

  it("holds back questions answered in the last 24 hours while others remain", () => {
    const pool = [q("recent", true, 2), q("recent-miss", false, 6, 1), q("u1", null, null), q("u2", null, null)];
    const picked = selectQuestions(pool, area0, 2, now, fixed);
    expect(picked.sort()).toEqual(["u1", "u2"]);
  });

  it("backfills from recent questions so a session is not cut short", () => {
    const pool = [q("recent", true, 2), q("older-recent", true, 20), q("recent-miss", false, 6, 1), q("u1", null, null)];
    // The missed one (over 4 hours old) first, then the oldest-attempted.
    expect(selectQuestions(pool, area0, 4, now, fixed)).toEqual(["u1", "recent-miss", "older-recent", "recent"]);
    expect(selectQuestions(pool, area0, 3, now, fixed)).toEqual(["u1", "recent-miss", "older-recent"]);
  });

  it("returns the whole pool when it is smaller than the request", () => {
    const pool = [q("a", null, null), q("b", true, 1)];
    expect(selectQuestions(pool, area0, 50, now, fixed).length).toBe(2);
  });

  it("fills from other areas when one area runs out", () => {
    const pool: CandidateQuestion[] = [
      { id: "small", area: 0, lastCorrect: null, lastAt: null, wrongCount: 0 },
      ...Array.from({ length: 20 }, (_, i) => ({ id: `big-${i}`, area: 1, lastCorrect: null, lastAt: null, wrongCount: 0 })),
    ];
    const picked = selectQuestions(pool, [{ area: 0, weight: 5 }, { area: 1, weight: 0.2 }], 10, now, fixed);
    expect(picked.length).toBe(10);
    expect(picked).toContain("small");
  });
});

describe("database selection function", () => {
  const select = sqlFunction("get_adaptive_practice_questions");

  it("keeps its old arguments and adds two optional ones", () => {
    expect(select).toMatch(
      /p_course_id uuid, p_count integer DEFAULT 10,\s*p_syllabus_area_index integer DEFAULT NULL, p_difficulty_level text DEFAULT NULL/,
    );
    expect(functionArgs("get_adaptive_practice_questions")).toEqual(
      ["p_count", "p_course_id", "p_difficulty_level", "p_syllabus_area_index"],
    );
    // The old two-argument version is removed so calls cannot become ambiguous.
    expect(migration).toContain("DROP FUNCTION IF EXISTS public.get_adaptive_practice_questions(uuid, integer);");
  });

  it("returns exactly the columns the published site reads", () => {
    expect(select).toMatch(
      /RETURNS TABLE\(\s*id uuid, quiz_id uuid, question text, question_type text, options jsonb, difficulty_level text,\s*syllabus_area_index integer, image_url text, hotspot_regions jsonb, drag_items jsonb, drag_targets jsonb\s*\)/,
    );
  });

  it("clamps the count and filters by area and difficulty before choosing", () => {
    expect(select).toContain("v_count := GREATEST(1, LEAST(COALESCE(p_count, 10), 50));");
    expect(select).toContain("(p_syllabus_area_index IS NULL OR qq.syllabus_area_index = p_syllabus_area_index)");
    expect(select).toContain("(v_diff IS NULL OR coalesce(qq.difficulty_level, 'medium') = v_diff)");
    expect(select.indexOf("p_syllabus_area_index IS NULL OR")).toBeLessThan(select.indexOf("LIMIT v_count"));
    // The fixed 60/30/10 buckets are gone.
    expect(select).not.toMatch(/0\.6|0\.3|v_weak_count|v_strong_count/);
  });

  it("checks the student and never returns answers or explanations", () => {
    expect(select).toContain("SECURITY DEFINER");
    expect(select).toContain("auth.uid()");
    expect(select).toContain("public.has_course_access(v_user_id, p_course_id)");
    expect(select).toContain("public.strip_hotspot_answers(c.hotspot_regions)");
    expect(select).toContain("public.strip_drag_item_answers(c.drag_items)");
    const returned = select.slice(select.lastIndexOf("SELECT c.id"));
    expect(returned).not.toMatch(/correct_answer|explanation|number_answer/);
  });

  it("only counts answered attempts as history", () => {
    expect(select).toMatch(/hist AS \([\s\S]*AND a\.was_answered[\s\S]*GROUP BY a\.question_id/);
  });
});

describe("recording and access rules", () => {
  it("adds the answered flag without touching existing rows", () => {
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS was_answered boolean NOT NULL DEFAULT true");
    expect(types).toMatch(/user_question_attempts: \{\s*Row: \{[\s\S]*?was_answered: boolean/);
  });

  it("keeps lesson mastery read-only for students", () => {
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS public.user_lesson_mastery");
    expect(migration).toContain("UNIQUE (user_id, lesson_id)");
    expect(migration).toContain("ALTER TABLE public.user_lesson_mastery ENABLE ROW LEVEL SECURITY;");
    expect(migration).toContain("REVOKE ALL ON public.user_lesson_mastery FROM PUBLIC, anon, authenticated;");
    expect(migration).toContain("GRANT SELECT ON public.user_lesson_mastery TO authenticated;");
    const policies = [...migration.matchAll(/CREATE POLICY[\s\S]*?;/g)].map((m) => m[0]);
    expect(policies.length).toBe(1);
    expect(policies[0]).toMatch(/ON public\.user_lesson_mastery\s+FOR SELECT\s+TO authenticated\s+USING \(\(select auth\.uid\(\)\) = user_id\)/);
  });

  it("does not loosen the existing lockdown", () => {
    expect(migration).not.toMatch(/GRANT (INSERT|UPDATE|DELETE|ALL)[^;]*TO (authenticated|anon)/);
    expect(migration).not.toMatch(/ON public\.quiz_questions\s+FOR/);
    expect(migration).not.toMatch(/DROP POLICY IF EXISTS "(?!Users can view their own lesson mastery)/);
    expect(migration).not.toMatch(/quiz_attempt_passed|evaluate_my_badges/);
  });

  it("lets only the server record answers or recalculate mastery", () => {
    const serverOnly = [
      "record_practice_answer(uuid, uuid, uuid, integer, uuid, boolean, integer, text)",
      "record_quiz_submission_details(uuid, uuid, uuid, integer, jsonb)",
      "refresh_practice_mastery(uuid, uuid, integer[], uuid[], text)",
      "update_syllabus_mastery(uuid, uuid, integer, text, boolean)",
      "get_practice_question_lesson(uuid)",
      "practice_session_plan(uuid, uuid, integer, integer, text)",
    ];
    for (const signature of serverOnly) {
      expect(migration, signature).toContain(
        `REVOKE ALL ON FUNCTION public.${signature} FROM PUBLIC, anon, authenticated;`,
      );
      expect(migration, signature).toContain(`GRANT EXECUTE ON FUNCTION public.${signature} TO service_role;`);
    }
    expect(migration).not.toMatch(/GRANT EXECUTE ON FUNCTION public\.record_\w+\([^)]*\) TO [^;]*authenticated/);
  });

  it("keeps the old mastery call working with its existing arguments", () => {
    expect(functionArgs("update_syllabus_mastery")).toEqual(
      ["p_course_id", "p_is_correct", "p_syllabus_area_index", "p_syllabus_area_title", "p_user_id"],
    );
    expect(sqlFunction("update_syllabus_mastery")).toContain("public.refresh_practice_mastery(");
  });

  it("records a practice answer, its statistics and both mastery records in one call", () => {
    const sql = sqlFunction("record_practice_answer");
    expect(sql).toContain("INSERT INTO public.user_question_attempts");
    expect(sql).toContain("times_shown = coalesce(qq.times_shown, 0) + 1");
    expect(sql).toContain("public.refresh_practice_mastery(");
    expect(sql).toContain("question does not belong to this course");
    expect(functionArgs("record_practice_answer")).toEqual(
      ["p_area_title", "p_course_id", "p_is_correct", "p_lesson_id", "p_question_id", "p_syllabus_area_index", "p_time_taken_seconds", "p_user_id"],
    );
    const call = validateFn.slice(validateFn.indexOf('rpc("record_practice_answer"'));
    const sent = [...call.slice(0, call.indexOf("});")).matchAll(/(p_\w+):/g)].map((m) => m[1]).sort();
    expect(sent).toEqual(functionArgs("record_practice_answer"));
  });

  it("records a quiz's details together and refuses questions from another quiz", () => {
    const sql = sqlFunction("record_quiz_submission_details");
    expect(sql).toContain("qq.quiz_id = p_quiz_id");
    expect(sql).toContain("some questions do not belong to this quiz");
    expect(sql).toContain("(o.is_correct AND o.was_answered), o.was_answered");
    expect(sql).toContain("FILTER (WHERE i.was_answered AND i.syllabus_area_index IS NOT NULL)");
  });
});

describe("answer checking function", () => {
  it("returns the explanation and lesson only after the answer is recorded", () => {
    const record = validateFn.indexOf('rpc("record_practice_answer"');
    const failure = validateFn.indexOf('errorResponse("Could not record practice attempt"');
    const success = validateFn.indexOf("jsonResponse({ isCorrect, explanation, lesson, topic, chapterNotes }");
    expect(record).toBeGreaterThan(0);
    expect(failure).toBeGreaterThan(record);
    expect(success).toBeGreaterThan(failure);
    expect(validateFn.match(/jsonResponse\(/g)?.length).toBe(1);
  });

  it("never sends the correct answer, and nothing about the answer on an error", () => {
    const responses = [...validateFn.matchAll(/(?:jsonResponse|errorResponse)\(([^;]*);/g)].map((m) => m[1]);
    expect(responses.length).toBeGreaterThan(3);
    for (const response of responses) {
      expect(response).not.toMatch(/correct_answer|correctAnswer|number_answer|hotspot|drag_items/);
    }
    for (const error of [...validateFn.matchAll(/errorResponse\(([^;]*);/g)].map((m) => m[1])) {
      expect(error).not.toMatch(/explanation|isCorrect|lesson/);
    }
  });

  it("keeps isCorrect at the top level for the published site", () => {
    expect(validateFn).toMatch(/jsonResponse\(\{ isCorrect,/);
  });
});

describe("practice screen wiring", () => {
  it("sends the area and difficulty to the database and keys the query on both", () => {
    expect(hook).toContain("p_syllabus_area_index: config.focusSyllabusArea ?? undefined");
    expect(hook).toContain("p_difficulty_level: config.difficultyFilter ?? undefined");
    const key = hook.slice(hook.indexOf('"adaptive-practice"'), hook.indexOf("queryFn"));
    expect(key).toContain("config?.focusSyllabusArea");
    expect(key).toContain("config?.difficultyFilter");
    // No filtering after selection, which used to cut sessions short.
    const selection = hook.slice(0, hook.indexOf("export function usePracticeSessionFocus"));
    expect(selection).not.toMatch(/questions\.filter\(/);
  });

  it("refreshes mastery after every quiz or mock", () => {
    for (const key of ['["syllabus-mastery"]', '["lesson-mastery"]', '["question-attempt-stats"]']) {
      expect(submitHook).toContain(`queryKey: ${key}`);
    }
  });

  it("never shows a result when the answer could not be checked", () => {
    const handler = page.slice(page.indexOf("const handleAnswerSubmit"), page.indexOf("const handleNext"));
    const failure = handler.slice(handler.indexOf("} catch"));
    expect(failure).toContain("setSubmitError(true)");
    expect(failure).not.toContain("setShowResult");
    expect(page).toContain("Your answer could not be checked");
    expect(hook).toContain('typeof data?.isCorrect !== "boolean"');
  });

  it("does not mark options right or wrong without knowing the answer", () => {
    expect(read("src/components/quiz/PracticeQuestionCard.tsx")).toMatch(/showResult=\{false\}/);
    expect(page).toContain("<PracticeQuestionCard");
  });
});

describe("session focus summary", () => {
  const titles = ["A: Context", "B: Costing", "C: Planning", "D: Decisions"];
  const row = (index: number, mode: string, mastery = 50, answered = 0): SessionFocusRow => ({
    syllabus_area_index: index, pool_count: 40, distinct_answered: answered,
    mastery_score: mastery, weight: 1, allocation: 2, session_mode: mode,
  });

  it("explains the starter diagnostic", () => {
    expect(buildSessionFocusSummary([0, 1, 2, 3].map((i) => row(i, "diagnostic")), titles)).toBe(
      "Starter diagnostic: balanced questions across all 4 syllabus areas to build your baseline.",
    );
    expect(buildSessionFocusSummary([row(0, "diagnostic")], titles)).toBe(
      "Starter diagnostic: questions from this course's syllabus area to build your baseline.",
    );
  });

  it("names the two weakest practised areas with their scores", () => {
    const plan = [row(0, "tailored", 55.4, 6), row(1, "tailored", 41.6, 9), row(2, "tailored", 90, 12), row(3, "tailored", 60, 5)];
    expect(buildSessionFocusSummary(plan, titles)).toBe(
      "Tailored to your weak areas: focusing on B: Costing (42%) and A: Context (55%), while keeping all areas fresh.",
    );
  });

  it("names one weak area on its own", () => {
    const plan = [row(0, "tailored", 80, 8), row(1, "tailored", 62, 8)];
    expect(buildSessionFocusSummary(plan, titles)).toBe(
      "Tailored to your weak areas: focusing on B: Costing (62%), while keeping all areas fresh.",
    );
  });

  it("never calls an unpractised or strong area weak", () => {
    const untouched = [row(0, "tailored", 85, 9), row(1, "tailored", 50, 0)];
    expect(buildSessionFocusSummary(untouched, titles)).toBe(
      "Tailored to your progress: more questions from B: Costing, which you have not practised yet, while keeping all areas fresh.",
    );
    const strong = [row(0, "tailored", 85, 9), row(1, "tailored", STRENGTH_THRESHOLD, 9)];
    expect(buildSessionFocusSummary(strong, titles)).toBe(
      "Tailored to your progress: no weak areas right now, so questions are spread across all areas to keep them fresh.",
    );
  });

  it("explains a chosen focus area and falls back to a numbered name", () => {
    expect(buildSessionFocusSummary([row(2, "focused")], titles)).toBe(
      "Focused practice: every question comes from C: Planning.",
    );
    expect(buildSessionFocusSummary([row(5, "focused")], titles)).toBe(
      "Focused practice: every question comes from Area 6.",
    );
  });

  it("says nothing when there is no plan", () => {
    expect(buildSessionFocusSummary([], titles)).toBeNull();
    expect(buildSessionFocusSummary(null, titles)).toBeNull();
    expect(buildSessionFocusSummary(undefined)).toBeNull();
  });
});

describe("practice screen wording", () => {
  it("tells an empty course from a filter that matches nothing", () => {
    const none = practiceEmptyState({ poolTotal: 0, focusAreaTitle: "B: Costing" });
    expect(none.kind).toBe("no-pool");
    expect(none.message).toContain("no practice questions in this course yet");

    const filtered = practiceEmptyState({ poolTotal: 507, focusAreaTitle: "B: Costing" });
    expect(filtered.kind).toBe("no-match");
    expect(filtered.title).toBe("No questions match your filter");
    expect(filtered.message).toContain('the focus area "B: Costing"');

    const both = practiceEmptyState({ poolTotal: 507, focusAreaTitle: "B: Costing", difficulty: "hard" });
    expect(both.message).toContain("with the hard difficulty");

    expect(practiceEmptyState({ poolTotal: 507 }).kind).toBe("unknown");
    expect(practiceEmptyState({ poolTotal: undefined }).kind).toBe("unknown");
  });

  it("hides the Difficulty filter unless two or more levels have questions", () => {
    expect(showDifficultyFilter({ easy: 0, medium: 2790, hard: 0 })).toBe(false);
    expect(showDifficultyFilter(null)).toBe(false);
    expect(showDifficultyFilter({ easy: 10, medium: 2790, hard: 0 })).toBe(true);
    expect(difficultiesWithQuestions({ easy: 10, medium: 5, hard: 0 })).toEqual(["easy", "medium"]);
    expect(page).toContain("{canFilterDifficulty && (");
  });

  it("labels a direct lesson differently from one matched by syllabus area", () => {
    expect(lessonLinkLabel({ id: "l", title: "Marginal Costing", isDirect: true })).toBe("Review lesson: Marginal Costing");
    expect(lessonLinkLabel({ id: "l", title: "Marginal Costing", isDirect: false })).toBe("Related lesson: Marginal Costing");
  });

  it("lists practised lessons below the strength line, weakest first", () => {
    const rows = [
      { lesson_id: "a", questions_attempted: 5, mastery_score: 80 },
      { lesson_id: "b", questions_attempted: 5, mastery_score: 40 },
      { lesson_id: "c", questions_attempted: 0, mastery_score: 0 },
      { lesson_id: "d", questions_attempted: 3, mastery_score: 60 },
    ];
    expect(weakLessons(rows).map((r) => r.lesson_id)).toEqual(["b", "d"]);
    expect(weakLessons(rows, 1).map((r) => r.lesson_id)).toEqual(["b"]);
    expect(weakLessons(null)).toEqual([]);
  });
});

describe("textbook-chapter topic mastery", () => {
  const topicMigration = read("drizzle/migrations/0010_source_topic_mastery.sql");
  const body = (name: string) => {
    const start = topicMigration.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
    expect(start, name).toBeGreaterThanOrEqual(0);
    return topicMigration.slice(start, topicMigration.indexOf("\n$$;", start));
  };

  it("labels a topic and ignores an empty one", () => {
    expect(topicLabel("  Standard Costing ")).toBe("Textbook chapter: Standard Costing");
    expect(topicLabel("")).toBeNull();
    expect(topicLabel("   ")).toBeNull();
    expect(topicLabel(null)).toBeNull();
  });

  it("lists weak lessons and topics together, lowest mastery first", () => {
    const lessons = [
      { lesson_id: "l1", lesson_title: "Marginal Costing", questions_attempted: 6, mastery_score: 55 },
      { lesson_id: "l2", lesson_title: "Budgeting", questions_attempted: 4, mastery_score: 90 },
      { lesson_id: "l3", lesson_title: "Variances", questions_attempted: 0, mastery_score: 0 },
    ];
    const topics = [
      { source_topic: "Chapter 9: Standard Costing", questions_attempted: 8, mastery_score: 42.9 },
      { source_topic: "Chapter 12: Budgeting", questions_attempted: 3, mastery_score: 74.9 },
      { source_topic: "Chapter 3: Cost Behaviour", questions_attempted: 5, mastery_score: STRENGTH_THRESHOLD },
      { source_topic: "Chapter 4: Unanswered", questions_attempted: 0, mastery_score: 0 },
      { source_topic: "   ", questions_attempted: 2, mastery_score: 10 },
    ];
    const items = revisitItems(lessons, topics);
    expect(items.map((i) => [i.kind, i.title, i.score])).toEqual([
      ["topic", "Chapter 9: Standard Costing", 42.9],
      ["lesson", "Marginal Costing", 55],
      ["topic", "Chapter 12: Budgeting", 74.9],
    ]);
    // Only lessons can be opened; a textbook chapter has no page of its own.
    expect(items.map((i) => i.lessonId)).toEqual([null, "l1", null]);
    expect(revisitItems(lessons, topics, 1).map((i) => i.title)).toEqual(["Chapter 9: Standard Costing"]);
  });

  it("orders equal scores by name and copes with missing data", () => {
    const topics = [
      { source_topic: "B topic", questions_attempted: 1, mastery_score: 40 },
      { source_topic: "A topic", questions_attempted: 1, mastery_score: 40 },
    ];
    expect(revisitItems(null, topics).map((i) => i.title)).toEqual(["A topic", "B topic"]);
    expect(revisitItems(undefined, undefined)).toEqual([]);
    expect(revisitItems([{ lesson_id: "x", questions_attempted: 2, mastery_score: "30" as unknown as number }], [])[0])
      .toMatchObject({ kind: "lesson", title: "Lesson", score: 30 });
  });

  it("adds the topic field and a read-only table without loosening access", () => {
    expect(topicMigration).toContain("ADD COLUMN IF NOT EXISTS source_topic text;");
    expect(topicMigration).toContain("CREATE TABLE IF NOT EXISTS public.user_topic_mastery");
    expect(topicMigration).toContain("UNIQUE (user_id, course_id, source_topic)");
    expect(topicMigration).toContain("ALTER TABLE public.user_topic_mastery ENABLE ROW LEVEL SECURITY;");
    expect(topicMigration).toContain("REVOKE ALL ON public.user_topic_mastery FROM PUBLIC, anon, authenticated;");
    const policies = [...topicMigration.matchAll(/CREATE POLICY[\s\S]*?;/g)].map((m) => m[0]);
    expect(policies.length).toBe(1);
    expect(policies[0]).toMatch(/ON public\.user_topic_mastery\s+FOR SELECT\s+TO authenticated\s+USING \(\(select auth\.uid\(\)\) = user_id\)/);
    expect(topicMigration).not.toMatch(/GRANT (INSERT|UPDATE|DELETE|ALL)[^;]*TO (authenticated|anon)/);
    expect(topicMigration).not.toMatch(/ON public\.quiz_questions\s+FOR/);
    expect(topicMigration).not.toMatch(/DROP FUNCTION/);
    expect(types).toMatch(/user_topic_mastery: \{\s*Row: \{/);
  });

  it("uses the same mastery rule as areas and lessons, for unlinked questions only", () => {
    const sql = body("practice_topic_mastery");
    expect(sql).toContain("AND a.was_answered");
    expect(sql).toContain("AND q.lesson_id IS NULL");
    expect(sql).toContain("nullif(btrim(qq.source_topic), '') IS NOT NULL");
    expect(sql).toMatch(/PARTITION BY btrim\(qq\.source_topic\), a\.question_id\s*ORDER BY a\.attempted_at DESC/);
    expect(sql).toContain("public.smoothed_mastery(");
    expect(sql).toContain("interval '7 days'");
    expect(topicMigration).toContain(
      "REVOKE ALL ON FUNCTION public.practice_topic_mastery(uuid, uuid) FROM PUBLIC, anon, authenticated;",
    );
  });

  it("keeps the recalculation function's signature and still server-only", () => {
    expect(body("refresh_practice_mastery")).toContain("INSERT INTO public.user_topic_mastery");
    expect(topicMigration).toMatch(
      /refresh_practice_mastery\(\s*p_user_id uuid, p_course_id uuid, p_area_indexes integer\[\], p_lesson_ids uuid\[\], p_area_title text DEFAULT NULL\s*\) RETURNS void/,
    );
    expect(topicMigration).toContain(
      "REVOKE ALL ON FUNCTION public.refresh_practice_mastery(uuid, uuid, integer[], uuid[], text) FROM PUBLIC, anon, authenticated;",
    );
  });

  it("returns the topic only after the answer is recorded", () => {
    const record = validateFn.indexOf('rpc("record_practice_answer"');
    expect(validateFn.indexOf("const topic =")).toBeGreaterThan(record);
    expect(validateFn).toMatch(/jsonResponse\(\{ isCorrect, explanation, lesson, topic, chapterNotes \}/);
    for (const error of [...validateFn.matchAll(/errorResponse\(([^;]*);/g)].map((m) => m[1])) {
      expect(error).not.toMatch(/topic/);
    }
  });

  it("refreshes topic mastery after practice answers and quizzes, and clears it with the account", () => {
    expect(hook).toContain('queryKey: ["topic-mastery", variables.courseId]');
    expect(submitHook).toContain('queryKey: ["topic-mastery"]');
    expect(read("src/hooks/useSyllabusMastery.ts")).toContain('queryKey: ["topic-mastery", courseId, user?.id]');
    expect(read("supabase/functions/delete-account/index.ts")).toContain('"user_topic_mastery"');
    expect(page).toContain("Lessons and topics to revisit");
    expect(page).toContain("What to review next");
  });
});
