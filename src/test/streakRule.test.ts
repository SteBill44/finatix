import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STREAK_RULE } from "@/lib/studyActivity";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
const migration = read("drizzle/migrations/0006_server_side_study_streaks.sql");

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) && !p.includes("integrations/supabase/types")
      ? [p]
      : [];
  });
}

describe("streak rule: complete a lesson or a quiz each day", () => {
  it("advances from the database when a lesson is completed or a quiz is submitted", () => {
    expect(migration).toMatch(/AFTER INSERT OR UPDATE OF completed ON public\.lesson_progress/);
    expect(migration).toMatch(/AFTER INSERT ON public\.quiz_attempts/);
    expect(migration).toMatch(/OLD\.completed IS DISTINCT FROM TRUE/);
  });

  it("counts UK calendar days, one advance per day, +1 on consecutive days, otherwise 1", () => {
    expect(migration).toContain("now() AT TIME ZONE 'Europe/London'");
    expect(migration).toContain("WHERE s.last_activity_date IS DISTINCT FROM v_today");
    expect(migration).toMatch(/s\.last_activity_date = v_today - 1 THEN coalesce\(s\.current_streak, 0\) \+ 1\s+ELSE 1/);
    expect(migration).toMatch(/longest_streak = greatest\(/);
  });

  it("counts each lesson once, so un-ticking and re-ticking cannot farm it", () => {
    expect(migration).toContain("ON CONFLICT (user_id, lesson_id) DO NOTHING");
    expect(migration).toContain("public.has_course_access(NEW.user_id, v_course_id)");
  });

  it("uses fixed-search-path definer functions and removes student write access", () => {
    expect(migration.match(/SECURITY DEFINER\s+SET search_path = public/g)?.length).toBe(3);
    expect(migration).toContain(
      "REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.user_streaks FROM PUBLIC, anon, authenticated",
    );
    expect(migration).not.toMatch(/CREATE POLICY/);
  });

  it("no browser code writes the streak or advances it on a page visit", () => {
    const writers = sourceFiles("src").filter((p) => {
      const s = read(p);
      return /user_streaks"\)\s*\.(insert|update|upsert|delete)/.test(s.replace(/\n\s*/g, "")) || s.includes("useUpdateStreak");
    });
    expect(writers).toEqual([]);
  });

  it("refreshes the streak after a lesson or quiz completes", () => {
    expect(read("src/hooks/useLessonData.ts")).toContain("queryKey: STREAK_QUERY_KEY");
    expect(read("src/hooks/useSubmitQuiz.ts")).toContain("queryKey: STREAK_QUERY_KEY");
  });

  it("states the rule the same way everywhere", () => {
    expect(STREAK_RULE).toBe("Complete a lesson or a quiz each day to keep your streak");
    expect(read("src/components/dashboard/StreakWidget.tsx")).toContain("{STREAK_RULE}");
    expect(read("src/pages/Achievements.tsx")).toContain("{STREAK_RULE}");
    expect(read("src/pages/Achievements.tsx")).not.toMatch(/open this Achievements page/);
  });
});
