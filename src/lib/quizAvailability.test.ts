import { describe, expect, it } from "vitest";
import {
  hideEmptyMocks,
  hideMocksWhenSignedOut,
  isKnownEmptyMock,
  mockExamIds,
} from "./quizAvailability";

const mocks = [
  { id: "full", quiz_type: "mock_exam", title: "Mock 1" },
  { id: "empty", quiz_type: "mock_exam", title: "Mock 2" },
  { id: "quiz", quiz_type: "lesson_quiz", title: "Chapter quiz" },
  { id: "final", quiz_type: "final_exam", title: "Final" },
];

describe("hideEmptyMocks", () => {
  it("hides only mock exams whose question count is known to be zero", () => {
    const visible = hideEmptyMocks(mocks, { full: 40, empty: 0, quiz: 10, final: 0 });
    expect(visible.map((q) => q.id)).toEqual(["full", "quiz", "final"]);
  });

  it("keeps every mock when counts are unknown, so a failed load cannot hide a populated exam", () => {
    expect(hideEmptyMocks(mocks, null).map((q) => q.id)).toEqual(["full", "empty", "quiz", "final"]);
    expect(hideEmptyMocks(mocks, undefined).map((q) => q.id)).toEqual(["full", "empty", "quiz", "final"]);
  });

  it("treats a missing count as empty only after counts have loaded", () => {
    expect(isKnownEmptyMock(mocks[1], { full: 40 })).toBe(true);
    expect(isKnownEmptyMock(mocks[0], { full: 40 })).toBe(false);
    expect(isKnownEmptyMock(mocks[1], null)).toBe(false);
  });
});

describe("signed-out mock lists", () => {
  it("omits mock exams when the viewer cannot ask for question counts", () => {
    expect(hideMocksWhenSignedOut(mocks, false).map((q) => q.id)).toEqual(["quiz", "final"]);
    expect(hideMocksWhenSignedOut(mocks, true).map((q) => q.id)).toEqual(["full", "empty", "quiz", "final"]);
  });
});

describe("mockExamIds", () => {
  it("returns only mock exam ids", () => {
    expect(mockExamIds(mocks)).toEqual(["full", "empty"]);
  });
});
