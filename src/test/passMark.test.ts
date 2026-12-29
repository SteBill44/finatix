import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { QUIZ_PASS_PERCENT, isPassingPercent, isQuizPass } from "@/lib/passMark";
import { PASS_PERCENT, hasPassed } from "../../supabase/functions/submit-quiz/attempt";
import { PASS_THRESHOLD } from "@/components/course/EnrolledCourseDashboard/helpers";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("Finatix quiz pass mark", () => {
  it("is 80%", () => {
    expect(QUIZ_PASS_PERCENT).toBe(80);
  });

  it("is one value for the app, the course page and the quiz-submission function", () => {
    expect(PASS_PERCENT).toBe(QUIZ_PASS_PERCENT);
    expect(PASS_THRESHOLD).toBe(QUIZ_PASS_PERCENT);
  });

  it("passes at exactly 80% and fails just below", () => {
    expect(isQuizPass(8, 10)).toBe(true);
    expect(isQuizPass(4, 5)).toBe(true);
    expect(isQuizPass(7, 9)).toBe(false); // 77.8%
    expect(isQuizPass(79, 100)).toBe(false);
    expect(isQuizPass(5, 10)).toBe(false); // the old 50% mark no longer passes
    expect(isQuizPass(0, 0)).toBe(false);
    expect(hasPassed(8, 10)).toBe(true);
    expect(hasPassed(5, 10)).toBe(false);
    expect(isPassingPercent(80)).toBe(true);
    expect(isPassingPercent(79.9)).toBe(false);
    expect(isPassingPercent(null)).toBe(false);
  });

  it("the badge check in the database uses the same mark", () => {
    const dir = "drizzle/migrations";
    const latest = readdirSync(join(root, dir))
      .filter((f) => f.endsWith(".sql") && read(`${dir}/${f}`).includes("FUNCTION public.evaluate_my_badges()"))
      .sort()
      .pop()!;
    const sql = read(`${dir}/${latest}`);
    const mark = sql.match(/qa\.score::numeric \/ qa\.max_score >= ([0-9.]+)\) AS quizzes_passed/);
    expect(mark).not.toBeNull();
    expect(Number(mark![1]) * 100).toBe(QUIZ_PASS_PERCENT);
    expect(sql).toMatch(/SECURITY DEFINER\s+SET search_path = public/);
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.evaluate_my_badges() FROM PUBLIC, anon;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.evaluate_my_badges() TO authenticated, service_role;");
  });

  it("lessons and the server never hard-code their own pass mark", () => {
    expect(read("src/pages/Lesson.tsx")).not.toMatch(/max_score\)?\s*>=\s*0\.\d/);
    expect(read("supabase/functions/submit-quiz/attempt.ts")).toContain("PASS_PERCENT = QUIZ_PASS_PERCENT");
  });
});
