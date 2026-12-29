import { describe, expect, it } from "vitest";
import {
  masteryBand,
  masteryBandStyle,
  parsePracticeAreaParam,
  practicePath,
} from "./masteryDisplay";

describe("mastery bands", () => {
  it("keeps unpractised areas separate from a zero score", () => {
    expect(masteryBand(0, 0)).toBe("unpractised");
    expect(masteryBandStyle(0, 0).label).toBe("Not practised yet");
    expect(masteryBand(0, 4)).toBe("weak");
    expect(masteryBandStyle(0, 4).label).toBe("Needs Work");
  });

  it("uses distinct strong, developing and weak labels", () => {
    expect(masteryBandStyle(85, 10).label).toBe("Strong");
    expect(masteryBandStyle(68, 10).label).toBe("Developing");
    expect(masteryBandStyle(42, 10).label).toBe("Needs Work");
    expect(masteryBandStyle(85, 10).textClass).toBe("text-success");
    expect(masteryBandStyle(68, 10).textClass).toBe("text-warning");
    expect(masteryBandStyle(42, 10).textClass).toBe("text-destructive");
  });
});

describe("practice links", () => {
  it("filters practice to one syllabus area", () => {
    expect(practicePath("ba2-management-accounting")).toBe("/practice/ba2-management-accounting");
    expect(practicePath("ba2-management-accounting", 2)).toBe("/practice/ba2-management-accounting?area=2");
  });

  it("reads a valid area index from the query string", () => {
    expect(parsePracticeAreaParam("2")).toBe(2);
    expect(parsePracticeAreaParam("0")).toBe(0);
    expect(parsePracticeAreaParam("all")).toBeUndefined();
    expect(parsePracticeAreaParam("-1")).toBeUndefined();
    expect(parsePracticeAreaParam(null)).toBeUndefined();
  });
});
