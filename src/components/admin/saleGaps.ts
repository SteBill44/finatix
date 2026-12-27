import type { CourseContentStatus } from "@/hooks/useCourseContentStatus";

/** What still blocks a paid course from going on sale, in plain words. */
export function saleGaps(s: CourseContentStatus): string[] {
  const gaps: string[] = [];
  if (s.is_case_study)
    gaps.push(
      "Case study: closed until a case-specific readiness policy exists (written tasks, sitting-specific pre-seen work, reviewed marking and feedback). Question counts don't apply",
    );
  if (s.lesson_records === 0) gaps.push("No lessons");
  else if (s.taught_lessons < s.lesson_records)
    gaps.push(`${s.lesson_records - s.taught_lessons} lessons need written notes or a video`);
  if (s.questions < 100) gaps.push(`${100 - s.questions} more practice questions (min 100)`);
  if (s.usable_mocks < 1) gaps.push("No mock exam with 20+ questions");
  if (s.placeholder_downloads > 0) gaps.push(`${s.placeholder_downloads} placeholder downloads to replace`);
  if (!s.editorially_approved) gaps.push("Awaiting editorial approval");
  return gaps;
}
