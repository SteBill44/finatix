import { describe, expect, it } from "vitest";
import {
  certificateState,
  finalExamRequirement,
  requiredFinalExamIds,
} from "./certificateRule";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const BA1 = "ba1-business-economics";

describe("certificate final-exam rule", () => {
  it("requires a pass only when a final exam has questions", () => {
    expect(requiredFinalExamIds([{ id: "empty", questionCount: 0 }])).toEqual([]);
    expect(requiredFinalExamIds([{ id: "ready", questionCount: 20 }])).toEqual(["ready"]);
    expect(finalExamRequirement([{ id: "empty", questionCount: 0 }], [], BA1)).toEqual({
      required: false,
      passed: false,
    });
  });

  it("uses the shared 80% final-exam pass mark on the raw score", () => {
    const finals = [{ id: "final", questionCount: 10 }];
    expect(
      finalExamRequirement(finals, [{ quiz_id: "final", score: 79, max_score: 100 }], BA1).passed,
    ).toBe(false);
    expect(
      finalExamRequirement(finals, [{ quiz_id: "final", score: 80, max_score: 100 }], BA1).passed,
    ).toBe(true);
  });

  it("issues only after lessons are complete and any populated final is passed", () => {
    const populated = [{ id: "final", questionCount: 12 }];
    expect(
      certificateState({
        hasCertificate: false,
        lessonsTotal: 4,
        lessonsCompleted: 4,
        finals: populated,
        attempts: [],
        courseSlug: BA1,
      }),
    ).toBe("final_exam_required");
    expect(
      certificateState({
        hasCertificate: false,
        lessonsTotal: 4,
        lessonsCompleted: 4,
        finals: populated,
        attempts: [{ quiz_id: "final", score: 8, max_score: 10 }],
        courseSlug: BA1,
      }),
    ).toBe("eligible");
    expect(
      certificateState({
        hasCertificate: false,
        lessonsTotal: 4,
        lessonsCompleted: 4,
        finals: [{ id: "final", questionCount: 0 }],
        attempts: [],
        courseSlug: "ocs-operational-case-study",
      }),
    ).toBe("eligible");
  });

  it("never takes away a certificate that already exists", () => {
    expect(
      certificateState({
        hasCertificate: true,
        lessonsTotal: 4,
        lessonsCompleted: 1,
        finals: [{ id: "final", questionCount: 12 }],
        attempts: [],
        courseSlug: BA1,
      }),
    ).toBe("issued");
  });
});

describe("generate-certificate enforces the shared rule", () => {
  it("checks existing certificates first, then the final exam with the shared helpers", () => {
    const src = readFileSync(join(process.cwd(), "supabase/functions/generate-certificate/index.ts"), "utf8");
    expect(src).toContain('from "../_shared/certificateRule.ts"');
    expect(src).toContain("certificateState");
    expect(src).toContain("get_quiz_question_counts");
    expect(src).toContain("FINAL_EXAM_NOT_PASSED");
    expect(src.indexOf("if (existingCert)")).toBeLessThan(src.indexOf('.eq("quiz_type", FINAL_EXAM_QUIZ_TYPE)'));
    expect(src).not.toMatch(/score\s*\/\s*max_score\s*>=\s*0\.\d/);
    expect(src).toContain("passed_final_exam");
    expect(src).toContain("holder_name");
  });
});
