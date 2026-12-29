import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const source = read("src/pages/CourseDetail.tsx");

describe("enrolled course dashboard", () => {
  it("is shown to every enrolled student, not only admins", () => {
    expect(source).toContain("if (isEnrolled)");
    expect(source).not.toContain("if (isEnrolled && isEffectiveAdmin)");
    expect(source).toContain("<EnrolledCourseDashboard");
  });

  it("keeps certificate claim, reviews and study recommendations on the enrolled page", () => {
    expect(source).toContain("<CertificateStatusCard");
    expect(source).toContain("<CourseReviews");
    expect(source).toContain("<StudyRecommendations");
  });

  it("does not put admin-only quiz management on the enrolled dashboard", () => {
    const enrolledBlock = source.slice(source.indexOf("if (isEnrolled)"), source.indexOf("return (", source.indexOf("if (isEnrolled)") + 20));
    expect(enrolledBlock).not.toContain("Admin View");
    expect(enrolledBlock).not.toContain("Practice Quizzes");
  });

  it("shows lesson progress once and the readiness explanation only in the breakdown", () => {
    const dashboard = read("src/components/course/EnrolledCourseDashboard/index.tsx");
    const stats = read("src/components/course/EnrolledCourseDashboard/StatsStrip.tsx");
    const breakdown = read("src/components/course/EnrolledCourseDashboard/ReadinessBreakdown.tsx");
    expect(dashboard).toContain("<CourseProgressSummary");
    expect(stats).not.toContain("Lessons");
    expect(stats).not.toContain("READINESS_EXPLANATION");
    expect(breakdown).toContain("READINESS_EXPLANATION");
  });
});
