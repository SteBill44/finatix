import { describe, it, expect } from "vitest";
import { formatDate, formatLongDate, formatDateTime } from "@/lib/formatDate";
import { courseActionLabel } from "@/lib/courseProgress";
import { classifyAreas } from "@/lib/practiceStats";
import { profileDisplayName } from "@/lib/profile";
import { wrapSubtitle, RADAR_LABEL } from "@/components/course/EnrolledCourseDashboard/helpers";

describe("student-area dates", () => {
  it("are written the British way, never month first", () => {
    expect(formatDate("2026-03-14T12:00:00")).toBe("14 Mar 2026");
    expect(formatLongDate("2026-03-14T12:00:00")).toBe("14 March 2026");
    expect(formatDateTime("2026-03-14T15:04:00")).toBe("14 Mar 2026, 15:04");
  });

  it("show nothing for a missing date", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("not a date")).toBe("");
  });
});

describe("course button label", () => {
  it("says Start at 0%, Continue above 0% and Review at 100%", () => {
    expect(courseActionLabel(0)).toBe("Start");
    expect(courseActionLabel(1)).toBe("Continue");
    expect(courseActionLabel(99)).toBe("Continue");
    expect(courseActionLabel(100)).toBe("Review");
    expect(courseActionLabel(40, true)).toBe("Review");
  });
});

describe("focus areas and strengths", () => {
  const areas = [
    { index: 0, title: "The Macroeconomic Environment", score: 82, attempted: 40 },
    { index: 1, title: "Microeconomics", score: 48, attempted: 30 },
    { index: 2, title: "Financial Context", score: 74, attempted: 12 },
    { index: 3, title: "Not practised", score: 0, attempted: 0 },
    // The same area recorded twice must not be listed twice.
    { index: 0, title: "The Macroeconomic Environment", score: 20, attempted: 5 },
  ];

  it("never put the same area in both lists", () => {
    const { focus, strengths } = classifyAreas(areas);
    const focusIds = focus.map((a) => a.index);
    expect(strengths.map((a) => a.index)).toEqual([0]);
    expect(focusIds).toEqual([1, 2]);
    expect(focusIds.some((i) => strengths.some((s) => s.index === i))).toBe(false);
  });

  it("keeps a single strong area out of focus areas", () => {
    const { focus, strengths } = classifyAreas([areas[0]]);
    expect(focus).toEqual([]);
    expect(strengths).toHaveLength(1);
  });

  it("treats 75% as a strength and anything below as a focus area", () => {
    const { focus, strengths } = classifyAreas([
      { index: 0, score: 75, attempted: 1 },
      { index: 1, score: 74.9, attempted: 1 },
    ]);
    expect(strengths.map((a) => a.index)).toEqual([0]);
    expect(focus.map((a) => a.index)).toEqual([1]);
  });
});

describe("display name", () => {
  it("follows first and last name when the stored full name is stale", () => {
    expect(
      profileDisplayName({ first_name: "Steven", last_name: "Billington", full_name: "Student Billington" }),
    ).toBe("Steven Billington");
  });

  it("falls back to the stored full name for profiles without separate names", () => {
    expect(profileDisplayName({ full_name: "Ada Lovelace" })).toBe("Ada Lovelace");
    expect(profileDisplayName({ first_name: "Ada", full_name: "Ada Lovelace" })).toBe("Ada Lovelace");
    expect(profileDisplayName(null, "Anonymous")).toBe("Anonymous");
  });
});

describe("syllabus chart labels", () => {
  it("wrap long area names in full instead of cutting them off", () => {
    for (const size of [RADAR_LABEL.mobile, RADAR_LABEL.desktop]) {
      const lines = wrapSubtitle("The Macroeconomic Environment", size.maxChars, RADAR_LABEL.maxLines);
      expect(lines.join(" ")).toBe("The Macroeconomic Environment");
      expect(lines.some((l) => l.includes("…"))).toBe(false);
    }
  });
});
