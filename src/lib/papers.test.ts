import { describe, expect, it } from "vitest";
import { PAPERS, examFormatLabel, examLengthLabel } from "./papers";

describe("CIMA exam format metadata", () => {
  it("covers all sixteen papers once", () => {
    expect(PAPERS).toHaveLength(16);
    expect(new Set(PAPERS.map((paper) => paper.code)).size).toBe(16);
  });

  it("uses the published CIMA exam lengths", () => {
    for (const paper of PAPERS.filter((item) => item.level === "certificate")) {
      expect(examLengthLabel(paper)).toBe("2 hours");
      expect(examFormatLabel(paper)).toBe("Objective test · 2 hours");
    }
    for (const paper of PAPERS.filter((item) => item.kind === "objective-test" && item.level !== "certificate")) {
      expect(examLengthLabel(paper)).toBe("90 mins");
      expect(examFormatLabel(paper)).toBe("Objective test · 90 mins");
    }
    for (const paper of PAPERS.filter((item) => item.kind === "case-study")) {
      expect(examLengthLabel(paper)).toBe("3 hours");
      expect(examFormatLabel(paper)).toBe("Case study · 3 hours");
    }
  });

  it("describes syllabus areas without generic filler", () => {
    const filler = /comprehensive|strategies and technologies|principles and practices|techniques for operational/i;
    for (const paper of PAPERS) {
      expect(paper.focus, paper.code).not.toMatch(filler);
      expect(paper.focus.length, paper.code).toBeGreaterThan(40);
    }
  });
});
