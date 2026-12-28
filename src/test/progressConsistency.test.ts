import { describe, expect, it } from "vitest";
import {
  averageAttemptPercent,
  quizExitPath,
  quizProgressPercent,
  splitAttemptsByKind,
} from "@/lib/quizStats";
import { daysSinceLatestActivity, effectiveStreak, streakWeek } from "@/lib/studyActivity";
import { summarisePractice } from "@/lib/practiceStats";

describe("quiz average", () => {
  it("is the mean of every attempt's percentage (7/10, 10/10, 0/9 gives 57%)", () => {
    const attempts = [
      { quiz_id: "a", score: 7, max_score: 10 },
      { quiz_id: "a", score: 10, max_score: 10 },
      { quiz_id: "b", score: 0, max_score: 9 },
    ];
    expect(averageAttemptPercent(attempts)).toBe(57);
  });
  it("is null with no attempts", () => {
    expect(averageAttemptPercent([])).toBeNull();
  });
  it("keeps mock exams out of the quiz average", () => {
    const { regular, exams } = splitAttemptsByKind(
      [
        { quiz_id: "q", score: 5, max_score: 10 },
        { quiz_id: "m", score: 9, max_score: 10 },
      ],
      [
        { id: "q", quiz_type: "lesson_quiz" },
        { id: "m", quiz_type: "mock_exam" },
      ],
    );
    expect(averageAttemptPercent(regular)).toBe(50);
    expect(averageAttemptPercent(exams)).toBe(90);
  });
});

describe("quiz progress bar and exit", () => {
  it("starts at 0% before any question is answered", () => {
    expect(quizProgressPercent(0, 9)).toBe(0);
  });
  it("shows answered / total", () => {
    expect(Math.round(quizProgressPercent(1, 9))).toBe(11);
    expect(quizProgressPercent(9, 9)).toBe(100);
  });
  it("exits to the course page, or the dashboard without a course", () => {
    expect(quizExitPath("ba1-business-economics")).toBe("/courses/ba1-business-economics");
    expect(quizExitPath(null)).toBe("/dashboard");
  });
});

describe("streak and last active", () => {
  const now = new Date(2026, 11, 28, 23, 30); // Monday 28 December 2026, late evening

  it("a streak of 1 marks exactly one day", () => {
    const week = streakWeek(1, "2026-12-28", now);
    expect(week.filter((d) => d.isStudied).map((d) => d.key)).toEqual(["2026-12-28"]);
    expect(week.filter((d) => d.isToday).map((d) => d.key)).toEqual(["2026-12-28"]);
  });
  it("a streak of 2 marks today and yesterday only", () => {
    const studied = streakWeek(2, "2026-12-28", now).filter((d) => d.isStudied).map((d) => d.key);
    expect(studied).toEqual(["2026-12-27", "2026-12-28"]);
  });
  it("a streak that ended days ago no longer counts", () => {
    expect(effectiveStreak(5, "2026-12-20", now)).toBe(0);
    expect(effectiveStreak(5, "2026-12-27", now)).toBe(5);
  });
  it("last active uses the most recent activity from any source", () => {
    expect(
      daysSinceLatestActivity(["2026-04-24T23:39:09Z", null, "2026-12-28", undefined], now),
    ).toBe(0);
    expect(daysSinceLatestActivity(["2026-12-26T10:00:00"], now)).toBe(2);
    expect(daysSinceLatestActivity([null, undefined], now)).toBeNull();
  });
});

describe("practice summary", () => {
  it("uses mastery totals when the attempt log is empty, never 0% of 0", () => {
    const summary = summarisePractice(
      [
        { questions_attempted: 60, questions_correct: 40 },
        { questions_attempted: 40, questions_correct: 26 },
      ],
      { totalAttempted: 0, totalCorrect: 0, recentAccuracy: 0 },
    );
    expect(summary).toEqual({ answered: 100, correct: 66, accuracy: 66, recentAccuracy: null });
  });
  it("reports recent accuracy only when there are logged answers", () => {
    const summary = summarisePractice(
      [{ questions_attempted: 10, questions_correct: 8 }],
      { totalAttempted: 10, totalCorrect: 8, recentAccuracy: 80 },
    );
    expect(summary.recentAccuracy).toBe(80);
  });
  it("has no accuracy before anything is answered", () => {
    expect(summarisePractice([], null).accuracy).toBeNull();
  });
});
