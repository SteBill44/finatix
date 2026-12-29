import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import {
  buildAttemptRow,
  buildQuestionAttemptRows,
  passOutcome,
  percentage,
  toWholeNumber,
} from "../../supabase/functions/submit-quiz/attempt";

type Tables = Database["public"]["Tables"];

const root = process.cwd();
const types = readFileSync(join(root, "src/integrations/supabase/types.ts"), "utf8");
const fn = readFileSync(join(root, "supabase/functions/submit-quiz/index.ts"), "utf8");

/** Column names of a table, read from the types generated from the live schema. */
function columnsOf(table: string): string[] {
  const start = types.indexOf(`\n      ${table}: {\n        Row: {`);
  if (start < 0) return [];
  const body = types.slice(start, types.indexOf("\n        }", start));
  return [...body.matchAll(/^\s{10}(\w+)\??:/gm)].map((m) => m[1]);
}

const attempt = buildAttemptRow({
  userId: "u",
  courseId: "c",
  quizId: "q",
  score: 5,
  maxScore: 9,
  timeTakenSeconds: 61.7,
  focusViolations: 2,
});
const questionRows = buildQuestionAttemptRows(
  "u",
  "c",
  [
    { questionId: "q1", syllabusAreaIndex: 0, isCorrect: true },
    { questionId: "q2", syllabusAreaIndex: null, isCorrect: false },
  ],
  61.7,
);

// Compile-time check as well: the typecheck fails if a written field is not a column.
const _attemptFitsSchema: Tables["quiz_attempts"]["Insert"] = attempt;
const _questionRowsFitSchema: Tables["user_question_attempts"]["Insert"][] = questionRows;
void _attemptFitsSchema;
void _questionRowsFitSchema;

describe("quiz submission matches the database", () => {
  it("reads the live quiz_attempts columns from the generated types", () => {
    expect(columnsOf("quiz_attempts").sort()).toEqual(
      [
        "attempted_at",
        "course_id",
        "focus_violations",
        "id",
        "max_score",
        "quiz_id",
        "score",
        "time_taken_seconds",
        "user_id",
      ].sort(),
    );
  });

  it("writes only real quiz_attempts columns (no stored pass/fail)", () => {
    const columns = columnsOf("quiz_attempts");
    for (const key of Object.keys(attempt)) expect(columns).toContain(key);
    expect(attempt).not.toHaveProperty("passed");
  });

  it("writes only real user_question_attempts columns", () => {
    const columns = columnsOf("user_question_attempts");
    expect(columns.length).toBeGreaterThan(0);
    for (const key of Object.keys(questionRows[0])) expect(columns).toContain(key);
  });

  it("saves through the shared row builders, never an inline object", () => {
    expect(fn).toMatch(/\.from\("quiz_attempts"\)\s*\.insert\(\s*buildAttemptRow\(/);
    expect(fn).toMatch(/\.from\("user_question_attempts"\)\s*\.insert\(buildQuestionAttemptRows\(/);
    expect(fn.match(/\.insert\(/g)?.length).toBe(2);
  });

  it("only touches tables and columns that exist", () => {
    const tables = [...fn.matchAll(/\.from\("(\w+)"\)/g)].map((m) => m[1]);
    expect(tables.length).toBeGreaterThan(0);
    for (const table of new Set(tables)) {
      expect(columnsOf(table), `table ${table}`).not.toEqual([]);
    }
    expect(fn).not.toContain("mock_exam_specifications");

    // Every select("a, b") and update({ a: … }) names real columns of its table.
    for (const m of fn.matchAll(/\.from\("(\w+)"\)\s*\.select\("([^"]+)"\)/g)) {
      const columns = columnsOf(m[1]);
      for (const col of m[2].split(",").map((c) => c.trim())) {
        expect(columns, `${m[1]}.${col}`).toContain(col);
      }
    }
    const update = fn.match(/\.from\("quiz_questions"\)\s*\.update\(\{([\s\S]*?)\}\)/);
    expect(update).not.toBeNull();
    for (const m of update![1].matchAll(/^\s*(\w+):/gm)) {
      expect(columnsOf("quiz_questions")).toContain(m[1]);
    }
  });

  it("calls update_syllabus_mastery with the arguments the database function takes", () => {
    const args = types.slice(types.indexOf("update_syllabus_mastery: {"));
    const declared = [...args.slice(0, args.indexOf("Returns")).matchAll(/(p_\w+)\??:/g)].map((m) => m[1]);
    const call = fn.slice(fn.indexOf('rpc("update_syllabus_mastery"'));
    const sent = [...call.slice(0, call.indexOf("})")).matchAll(/(p_\w+):/g)].map((m) => m[1]);
    expect(sent.sort()).toEqual(declared.sort());
  });
});

describe("quiz submission values", () => {
  it("stores whole numbers in the integer columns", () => {
    expect(attempt.time_taken_seconds).toBe(62);
    expect(attempt.focus_violations).toBe(2);
    expect(questionRows[0].time_taken_seconds).toBe(31);
    expect(toWholeNumber(12.4)).toBe(12);
    expect(toWholeNumber("90.6")).toBe(91);
    expect(toWholeNumber(-3)).toBeNull();
    expect(toWholeNumber(Number.NaN)).toBeNull();
    expect(toWholeNumber("abc")).toBeNull();
  });

  it("falls back safely when time or focus values are missing or invalid", () => {
    const row = buildAttemptRow({
      userId: "u", courseId: "c", quizId: "q", score: 0, maxScore: 1,
      timeTakenSeconds: undefined, focusViolations: "nonsense",
    });
    expect(row.time_taken_seconds).toBeNull();
    expect(row.focus_violations).toBe(0);
  });

  it("derives pass or fail from the score and returns the pass mark that applied", () => {
    expect(passOutcome(8, 10, "lesson_quiz", "ba1-business-economics")).toMatchObject({
      passed: true, passingScorePct: 80, passMarkLabel: "80%",
    });
    expect(passOutcome(7, 9, "practice", "ba1-business-economics").passed).toBe(false);
    expect(passOutcome(40, 60, "mock_exam", "ba1-business-economics")).toMatchObject({
      passed: true, passingScorePct: 66.67, passMarkLabel: "66.67%",
    });
    expect(passOutcome(8, 15, "mock_exam", "scs-strategic-case-study")).toMatchObject({
      passed: true, passingScorePct: 53.33, passMarkLabel: "53.33%",
    });
    expect(passOutcome(0, 0, "mock_exam", null).passed).toBe(false);
    expect(percentage(5, 9)).toBe(56);
    expect(percentage(0, 0)).toBe(0);
  });
});
