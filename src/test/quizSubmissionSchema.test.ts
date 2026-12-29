import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import {
  buildAttemptRow,
  buildOutcomePayload,
  buildSubmissionDetailsArgs,
  passOutcome,
  percentage,
  toWholeNumber,
  wasAnswered,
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
const outcomes = [
  { questionId: "q1", syllabusAreaIndex: 0, isCorrect: true, wasAnswered: true },
  { questionId: "q2", syllabusAreaIndex: null, isCorrect: false, wasAnswered: false },
];
const detailsArgs = buildSubmissionDetailsArgs("u", "c", "q", outcomes, 61.7);
const migration = readFileSync(
  join(root, "drizzle/migrations/0009_adaptive_practice_improvements.sql"),
  "utf8",
);

// Compile-time check as well: the typecheck fails if a written field is not a column.
const _attemptFitsSchema: Tables["quiz_attempts"]["Insert"] = attempt;
type DetailsArgs = Database["public"]["Functions"]["record_quiz_submission_details"]["Args"];
// The time is optional in practice: the database function accepts NULL for it.
const _detailsArgsFitFunction: Omit<DetailsArgs, "p_time_taken_seconds"> & {
  p_time_taken_seconds: number | null;
} = detailsArgs;
void _attemptFitsSchema;
void _detailsArgsFitFunction;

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

  it("records per-question details through one database call with the arguments it takes", () => {
    const declared = types.slice(types.indexOf("record_quiz_submission_details: {"));
    const args = [...declared.slice(0, declared.indexOf("Returns")).matchAll(/(p_\w+)\??:/g)].map((m) => m[1]);
    expect(args.length).toBe(5);
    expect(Object.keys(detailsArgs).sort()).toEqual(args.sort());
    expect(fn).toMatch(/rpc\(\s*"record_quiz_submission_details",\s*buildSubmissionDetailsArgs\(/);
    // No per-question loops or direct writes to the answer log or mastery remain.
    expect(fn).not.toContain('from("user_question_attempts")');
    expect(fn).not.toContain('rpc("update_syllabus_mastery"');
    expect(fn).not.toMatch(/from\("quiz_questions"\)\s*\.update/);
  });

  it("sends outcomes in the shape the database function reads", () => {
    const payload = buildOutcomePayload(outcomes);
    expect(Object.keys(payload[0]).sort()).toEqual(
      ["is_correct", "question_id", "syllabus_area_index", "was_answered"],
    );
    for (const key of ["question_id", "was_answered", "is_correct"]) {
      expect(migration).toContain(`e ->> '${key}'`);
    }
    // The answer log column the function writes exists in the live schema.
    expect(columnsOf("user_question_attempts")).toContain("was_answered");
  });

  it("saves the attempt through the shared row builder, never an inline object", () => {
    expect(fn).toMatch(/\.from\("quiz_attempts"\)\s*\.insert\(\s*buildAttemptRow\(/);
    expect(fn.match(/\.insert\(/g)?.length).toBe(1);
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
  });
});

describe("quiz submission values", () => {
  it("stores whole numbers in the integer columns", () => {
    expect(attempt.time_taken_seconds).toBe(62);
    expect(attempt.focus_violations).toBe(2);
    expect(detailsArgs.p_time_taken_seconds).toBe(62);
    expect(buildSubmissionDetailsArgs("u", "c", "q", outcomes, 0).p_time_taken_seconds).toBeNull();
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

describe("blank answers", () => {
  it("tells a blank answer from a given one", () => {
    for (const blank of [null, undefined, "", "   ", [], {}, Number.NaN]) expect(wasAnswered(blank)).toBe(false);
    for (const given of [0, 2, "12.5", "region-1", [0], ["a", "b"], { a: "t1" }]) expect(wasAnswered(given)).toBe(true);
  });

  it("records a blank answer as unanswered and never as correct", () => {
    const payload = buildOutcomePayload([
      { questionId: "q1", syllabusAreaIndex: 1, isCorrect: true, wasAnswered: false },
      { questionId: "q2", syllabusAreaIndex: 1, isCorrect: false, wasAnswered: true },
    ]);
    expect(payload[0]).toEqual({ question_id: "q1", syllabus_area_index: 1, is_correct: false, was_answered: false });
    expect(payload[1].was_answered).toBe(true);
  });

  it("still scores a blank answer as zero, so quiz scores and pass marks are unchanged", () => {
    expect(fn).toMatch(/const isCorrect = answered && isAnswerCorrect\(/);
    expect(fn).toMatch(/if \(isCorrect\) score\+\+/);
    expect(fn).toContain("const maxScore = questions.length");
  });
});
