import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CASE_STUDY_COURSE_SLUGS,
  CASE_STUDY_MOCK_PASS,
  OBJECTIVE_MOCK_PASS,
  QUIZ_PASS_PERCENT,
  STANDARD_PASS,
  formatPassMark,
  isQuizPass,
  passMarkBasis,
  passMarkPercent,
  passRuleFor,
} from "@/lib/passMark";
import { passOutcome } from "../../supabase/functions/submit-quiz/attempt";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
const BA1 = "ba1-business-economics";
const OCS = "ocs-operational-case-study";

describe("which pass mark applies", () => {
  it("non-mock quizzes use 80%, in every course", () => {
    expect(QUIZ_PASS_PERCENT).toBe(80);
    for (const type of ["lesson_quiz", "practice", "final_exam", "something_else", null, undefined]) {
      expect(passRuleFor(type, BA1)).toBe(STANDARD_PASS);
      expect(passRuleFor(type, OCS)).toBe(STANDARD_PASS);
    }
  });

  it("mock exams use CIMA's standard: 100/150 for objective tests, 80/150 for case studies", () => {
    expect(OBJECTIVE_MOCK_PASS).toMatchObject({ pass: 100, outOf: 150 });
    expect(CASE_STUDY_MOCK_PASS).toMatchObject({ pass: 80, outOf: 150 });
    expect(passRuleFor("mock_exam", BA1)).toBe(OBJECTIVE_MOCK_PASS);
    expect(passRuleFor("mock_exam", "f3-financial-strategy")).toBe(OBJECTIVE_MOCK_PASS);
    expect(passRuleFor("mock_exam", null)).toBe(OBJECTIVE_MOCK_PASS);
    expect(CASE_STUDY_COURSE_SLUGS).toEqual([
      "ocs-operational-case-study",
      "mcs-management-case-study",
      "scs-strategic-case-study",
    ]);
    for (const slug of CASE_STUDY_COURSE_SLUGS) {
      expect(passRuleFor("mock_exam", slug)).toBe(CASE_STUDY_MOCK_PASS);
    }
  });

  it("shows friendly pass marks", () => {
    expect(formatPassMark(STANDARD_PASS)).toBe("80%");
    expect(formatPassMark(OBJECTIVE_MOCK_PASS)).toBe("66.67%");
    expect(formatPassMark(CASE_STUDY_MOCK_PASS)).toBe("53.33%");
    expect(passMarkPercent(OBJECTIVE_MOCK_PASS)).toBe(66.67);
    expect(passMarkPercent(CASE_STUDY_MOCK_PASS)).toBe(53.33);
  });

  it("never presents a mock pass mark as a CIMA scaled score", () => {
    expect(passMarkBasis(STANDARD_PASS)).toBeNull();
    expect(passMarkBasis(OBJECTIVE_MOCK_PASS)).toContain("100 out of 150");
    expect(passMarkBasis(OBJECTIVE_MOCK_PASS)).toContain("not a CIMA scaled score");
    expect(passMarkBasis(CASE_STUDY_MOCK_PASS)).toContain("80 out of 150");
  });
});

describe("pass boundaries", () => {
  it("non-mock quizzes: 79/100 fails, 80/100 passes", () => {
    for (const type of ["lesson_quiz", "practice", "final_exam", null]) {
      expect(isQuizPass(79, 100, type, BA1)).toBe(false);
      expect(isQuizPass(80, 100, type, BA1)).toBe(true);
    }
    expect(isQuizPass(7, 9, "lesson_quiz", BA1)).toBe(false); // 77.8%
    expect(isQuizPass(4, 5, "practice", BA1)).toBe(true);
    // Non-mock quizzes in case-study courses still need 80%.
    expect(isQuizPass(79, 100, "final_exam", OCS)).toBe(false);
    expect(isQuizPass(80, 100, "practice", OCS)).toBe(true);
  });

  it("objective-test mocks: 39/60 fails, 40/60 passes, 70/100 passes", () => {
    expect(isQuizPass(39, 60, "mock_exam", BA1)).toBe(false);
    expect(isQuizPass(40, 60, "mock_exam", BA1)).toBe(true);
    expect(isQuizPass(70, 100, "mock_exam", BA1)).toBe(true);
    expect(isQuizPass(66, 100, "mock_exam", BA1)).toBe(false);
    expect(isQuizPass(67, 100, "mock_exam", BA1)).toBe(true);
    // 199/300 shows as 66% and 2/3 exactly is 200/300: rounding must not help.
    expect(isQuizPass(199, 300, "mock_exam", BA1)).toBe(false);
    expect(isQuizPass(200, 300, "mock_exam", BA1)).toBe(true);
    // 666/1000 rounds to a displayed 67% but is below two thirds.
    expect(isQuizPass(666, 1000, "mock_exam", BA1)).toBe(false);
  });

  it("case-study mocks: 7/15 fails, 8/15 passes, 53/100 fails, 54/100 passes", () => {
    expect(isQuizPass(7, 15, "mock_exam", OCS)).toBe(false);
    expect(isQuizPass(8, 15, "mock_exam", OCS)).toBe(true);
    expect(isQuizPass(53, 100, "mock_exam", "mcs-management-case-study")).toBe(false);
    expect(isQuizPass(54, 100, "mock_exam", "scs-strategic-case-study")).toBe(true);
    expect(isQuizPass(79, 150, "mock_exam", OCS)).toBe(false);
    expect(isQuizPass(80, 150, "mock_exam", OCS)).toBe(true);
    // The same score is a fail on an objective-test mock.
    expect(isQuizPass(8, 15, "mock_exam", BA1)).toBe(false);
  });

  it("never passes an empty or invalid attempt", () => {
    expect(isQuizPass(0, 0, "mock_exam", BA1)).toBe(false);
    expect(isQuizPass(0, 0, "lesson_quiz", BA1)).toBe(false);
    expect(isQuizPass(Number.NaN, 10, "practice", BA1)).toBe(false);
  });

  it("the quiz-submission function returns the same decision and the mark that applied", () => {
    expect(passOutcome(79, 100, "final_exam", BA1)).toMatchObject({ passed: false, passingScorePct: 80, passRule: "standard" });
    expect(passOutcome(80, 100, "lesson_quiz", OCS)).toMatchObject({ passed: true, passingScorePct: 80 });
    expect(passOutcome(39, 60, "mock_exam", BA1)).toMatchObject({ passed: false, passingScorePct: 66.67, passRule: "objective_mock" });
    expect(passOutcome(40, 60, "mock_exam", BA1).passed).toBe(true);
    expect(passOutcome(8, 15, "mock_exam", OCS)).toMatchObject({ passed: true, passingScorePct: 53.33, passRule: "case_study_mock" });
  });
});

describe("pass marks stay in step across the app, the server and the database", () => {
  const dir = "drizzle/migrations";
  const latestWith = (needle: string) =>
    read(
      `${dir}/${readdirSync(join(root, dir))
        .filter((f) => f.endsWith(".sql") && read(`${dir}/${f}`).includes(needle))
        .sort()
        .pop()!}`,
    );

  it("the database rule uses the same three marks and the same case-study courses", () => {
    const sql = latestWith("FUNCTION public.quiz_attempt_passed(");
    const body = sql.slice(sql.indexOf("FUNCTION public.quiz_attempt_passed("), sql.indexOf("$function$;"));
    const marks = [...body.matchAll(/p_score::bigint \* (\d+) >= (\d+) \* p_max_score::bigint/g)].map((m) => [
      Number(m[2]),
      Number(m[1]),
    ]);
    expect(marks).toEqual([
      [CASE_STUDY_MOCK_PASS.pass, CASE_STUDY_MOCK_PASS.outOf],
      [OBJECTIVE_MOCK_PASS.pass, OBJECTIVE_MOCK_PASS.outOf],
      [STANDARD_PASS.pass, STANDARD_PASS.outOf],
    ]);
    for (const slug of CASE_STUDY_COURSE_SLUGS) expect(body).toContain(`'${slug}'`);
    expect([...body.matchAll(/'([a-z0-9]+-[a-z-]+)'/g)].map((m) => m[1]).sort()).toEqual(
      [...CASE_STUDY_COURSE_SLUGS].sort(),
    );
    expect(body.match(/IS NOT DISTINCT FROM 'mock_exam'/g)?.length).toBe(2);
  });

  it("the badge check uses that rule, treats attempts with no quiz as non-mock, and keeps its security settings", () => {
    const sql = latestWith("FUNCTION public.evaluate_my_badges()");
    expect(sql).toContain("LEFT JOIN public.quizzes q ON q.id = qa.quiz_id");
    expect(sql).toContain("LEFT JOIN public.courses c ON c.id = q.course_id");
    expect(sql).toContain("public.quiz_attempt_passed(qa.score, qa.max_score, q.quiz_type, c.slug)");
    expect(sql).not.toMatch(/max_score >= 0\.\d/);
    expect(sql).toMatch(/SECURITY DEFINER\s+SET search_path = public/);
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.evaluate_my_badges() FROM PUBLIC, anon;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.evaluate_my_badges() TO authenticated, service_role;");
  });

  it("the server decides the quiz type and course from the database, not the request", () => {
    const fn = read("supabase/functions/submit-quiz/index.ts");
    expect(fn).toContain("passOutcome(score, maxScore, quiz.quiz_type, course.slug)");
    expect(fn).toMatch(/\.from\("quizzes"\)\s*\.select\("id, course_id, quiz_type"\)/);
    expect(fn).toMatch(/\.from\("courses"\)\s*\.select\("slug"\)/);
    const destructured = fn.match(/const \{([^}]+)\} = body;/)![1];
    expect(destructured).not.toMatch(/quizType|quiz_type|courseSlug|slug/);
    expect(fn).not.toContain("mock_exam_specifications");
  });

  it("no screen hard-codes its own pass percentage", () => {
    for (const file of [
      "src/pages/Lesson.tsx",
      "src/pages/Dashboard.tsx",
      "src/components/course/MockExamHistory.tsx",
      "src/components/course/EnrolledCourseDashboard/helpers.ts",
      "src/components/quiz/PassStatus.tsx",
    ]) {
      const src = read(file);
      expect(src, file).toContain("@/lib/passMark");
      expect(src, file).not.toMatch(/max_score\)?\s*>=\s*0\.\d/);
      expect(src, file).not.toMatch(/(pct|percentage|best)\s*>=\s*(50|60|70|80)\b/);
    }
  });
});
