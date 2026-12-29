import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { wrapSubtitle, RADAR_LABEL } from "@/components/course/EnrolledCourseDashboard/helpers";
import { bottomBarVar } from "@/hooks/useBottomBar";
import { buttonVariants } from "@/components/ui/button-variants";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

// Text must wrap, never be clipped or ended with an ellipsis.
const CUT_OFF = /(?<![\w-])(truncate|text-ellipsis|line-clamp-[1-6])(?![\w-])/;

const WRAPPING_FILES = [
  "src/components/layout/MobileBottomNav.tsx",
  "src/components/layout/Navbar.tsx",
  "src/components/CookieConsent.tsx",
  "src/pages/CourseDetail.tsx",
  "src/pages/Courses.tsx",
  "src/pages/PaperLanding.tsx",
  "src/components/home/StudyWorkspacePreview.tsx",
  "src/components/home/TryQuestion.tsx",
  "src/components/quiz/QuizFocusHeader.tsx",
  "src/components/quiz/QuestionRenderer.tsx",
  "src/components/quiz/PracticeQuestionCard.tsx",
  "src/components/quiz/ExamCalculator.tsx",
  "src/pages/ExamMode.tsx",
  "src/pages/MockExam.tsx",
  "src/pages/Quiz.tsx",
  "src/pages/PracticeMode.tsx",
  "src/components/lesson/PdfViewer.tsx",
  "src/pages/Lesson.tsx",
  "src/pages/Flashcards.tsx",
  "src/pages/Certificates.tsx",
  "src/pages/Achievements.tsx",
  "src/pages/Dashboard.tsx",
  "src/components/certificate/CertificateTemplate.tsx",
  "src/components/notifications/NotificationsBell.tsx",
  "src/components/search/GlobalSearch.tsx",
  "src/components/dashboard/CourseProgressRow.tsx",
  "src/components/dashboard/CurrentCourseCard.tsx",
  "src/components/course/SyllabusMasteryCard.tsx",
  "src/components/course/MockExamHistory.tsx",
  "src/components/cima/QualificationTimeline.tsx",
  "src/components/admin/AdminAuditLog.tsx",
  "src/components/admin/QuestionManagement.tsx",
  "src/components/admin/QuestionBulkImport.tsx",
  "src/components/admin/CourseManagement.tsx",
  "src/components/admin/PerformanceMonitoring.tsx",
  "src/components/admin/ResourceManagement.tsx",
  "src/components/admin/AnnouncementsManagement.tsx",
  "src/components/admin/InterestManagement.tsx",
  "src/components/admin/NotificationsBroadcast.tsx",
  "src/components/admin/BulkEnrollmentManagement.tsx",
  "src/components/ui/select.tsx",
];

describe("text wraps instead of being cut off", () => {
  it.each(WRAPPING_FILES)("%s has no truncating or clamping classes", (file) => {
    const offending = read(file)
      .split("\n")
      .filter((line) => CUT_OFF.test(line) && !line.includes("line-clamp-none"));
    expect(offending).toEqual([]);
  });

  it("course cards show the whole summary", () => {
    expect(read("src/pages/Courses.tsx")).toContain('<p className="mt-2 break-words text-sm text-muted-foreground">{summary}</p>');
  });

  it("button labels wrap inside the button", () => {
    const classes = buttonVariants();
    expect(classes).toContain("whitespace-normal");
    expect(classes).not.toContain("whitespace-nowrap");
    expect(classes).toContain("min-h-10");
    expect(classes).not.toMatch(/(^|\s)h-10(\s|$)/);
  });

  it("no fixed width is wider than a 320px phone", () => {
    for (const file of ["src/components/admin/BulkEnrollmentManagement.tsx", "src/components/quiz/FormulaSheet.tsx", "src/components/quiz/ExamCalculator.tsx"]) {
      expect(read(file)).not.toMatch(/(?<![\w-])w-\[(3[3-9]\d|[4-9]\d\d|\d{4,})px\]/);
    }
    const sheet = read("src/components/quiz/FormulaSheet.tsx");
    expect(sheet).toContain("Math.min(500, window.innerWidth - 16)");
    expect(sheet.match(/fit-viewport/g)?.length).toBe(2);
    expect(sheet).toContain("Scroll sideways to see every rate");
    expect(read("src/components/quiz/ExamCalculator.tsx")).toContain("fit-viewport");
  });
});

describe("syllabus chart labels", () => {
  it("are never shortened, however long the area name", () => {
    const name = "Organisational responsibilities and the macroeconomic and institutional context of business";
    for (const size of [RADAR_LABEL.mobile, RADAR_LABEL.desktop]) {
      const lines = wrapSubtitle(name, size.maxChars, RADAR_LABEL.maxLines);
      expect(lines.join(" ")).toBe(name);
      expect(lines.some((line) => line.includes("…"))).toBe(false);
    }
  });

  it("keep a word longer than a line whole rather than cutting it", () => {
    expect(wrapSubtitle("Responsibilities", 5, 2)).toEqual(["Responsibilities"]);
    expect(wrapSubtitle("", 10, 2)).toEqual([]);
  });
});

describe("bars at the bottom of the screen", () => {
  const css = read("src/index.css");

  it("each bar reports its height under its own name", () => {
    expect(bottomBarVar("nav")).toBe("--bottom-nav-h");
    expect(bottomBarVar("action")).toBe("--bottom-action-h");
    expect(bottomBarVar("cookie")).toBe("--bottom-cookie-h");
    for (const bar of ["nav", "action", "cookie"]) expect(css).toContain(`--bottom-${bar}-h: 0px;`);
  });

  it("the page leaves room for every bar below the footer", () => {
    const layout = read("src/components/layout/Layout.tsx");
    expect(layout.indexOf("bottom-bars-spacer")).toBeGreaterThan(layout.indexOf("<Footer />"));
    expect(layout.indexOf("bottom-bars-spacer")).toBeLessThan(layout.indexOf("<MobileBottomNav />"));
    expect(css).toMatch(/\.bottom-bars-spacer \{\s*height: calc\(var\(--bottom-nav-h\) \+ var\(--bottom-action-h\) \+ var\(--bottom-cookie-h\)\);/);
  });

  it("the purchase bar sits above the bottom navigation, and the cookie banner above both", () => {
    const course = read("src/pages/CourseDetail.tsx");
    expect(course).toContain('useBottomBar("action")');
    expect(course).toMatch(/ref=\{purchaseBarRef\} className="above-bottom-nav fixed/);
    expect(course).not.toMatch(/fixed bottom-0 left-0 right-0 z-50 lg:hidden/);
    const cookie = read("src/components/CookieConsent.tsx");
    expect(cookie).toContain('useBottomBar("cookie")');
    expect(cookie).toContain("above-action-bar fixed");
    expect(cookie).not.toMatch(/bottom-16|lg:bottom-0/);
    expect(read("src/components/layout/MobileBottomNav.tsx")).toContain('useBottomBar("nav")');
    expect(css).toMatch(/\.above-bottom-nav \{\s*bottom: var\(--bottom-nav-h\);/);
    expect(css).toMatch(/\.above-action-bar \{\s*bottom: calc\(var\(--bottom-nav-h\) \+ var\(--bottom-action-h\)\);/);
  });

  it("the open phone menu ends above the bars", () => {
    const navbar = read("src/components/layout/Navbar.tsx");
    expect(navbar).toContain('id="mobile-navigation" className="mobile-menu-panel');
    expect(navbar).not.toContain("max-h-[70vh]");
    expect(css).toMatch(/\.mobile-menu-panel \{[^}]*100dvh - 4rem - var\(--bottom-nav-h\) - var\(--bottom-action-h\) - var\(--bottom-cookie-h\)/);
  });

  it("quiz, practice, exam and lesson pages leave room for the cookie banner", () => {
    for (const file of ["src/pages/Quiz.tsx", "src/pages/PracticeMode.tsx"]) {
      const source = read(file);
      expect(source).toContain("<footer ref={actionBarRef}");
      expect(source.indexOf("cookie-banner-spacer")).toBeLessThan(source.indexOf("<footer ref={actionBarRef}"));
    }
    for (const file of ["src/pages/ExamMode.tsx", "src/pages/MockExam.tsx", "src/pages/Lesson.tsx"]) {
      expect(read(file)).toContain("cookie-banner-spacer");
    }
    expect(read("src/pages/Lesson.tsx")).toContain("floating-safe-bottom fixed");
  });

  it("pop-ups never exceed the screen height", () => {
    for (const file of ["dialog", "alert-dialog"]) {
      expect(read(`src/components/ui/${file}.tsx`)).toContain("max-h-[100dvh] overflow-y-auto");
    }
    expect(read("src/components/ui/sheet.tsx")).toContain("overflow-y-auto");
    expect(read("src/components/ui/dropdown-menu.tsx")).toContain("max-w-[calc(100vw-1rem)]");
    expect(read("src/components/ui/select.tsx")).toContain("max-w-[calc(100vw-1rem)]");
  });
});

describe("homepage headline", () => {
  it("stays on two lines and larger than its subtitle from 320px up", () => {
    const hero = read("src/components/home/Hero.tsx");
    // Two fixed lines; the size scales with the screen, never below 1.15rem (18.4px).
    expect(hero.match(/<span className="block whitespace-nowrap/g)?.length).toBe(2);
    expect(hero).toContain("text-[clamp(1.15rem,5.75vw,3.75rem)]");
    // The subtitle is 0.9375rem (15px) on phones, smaller than the headline's minimum.
    expect(hero).toContain("text-[0.9375rem]");
  });
});
