/**
 * The label on a course's main button: nothing done yet starts the course,
 * a finished course is reviewed, anything in between continues.
 */
export type CourseAction = "Start" | "Continue" | "Review";

export function courseActionLabel(percentComplete: number, isCompleted = false): CourseAction {
  if (isCompleted || percentComplete >= 100) return "Review";
  if (!(percentComplete > 0)) return "Start";
  return "Continue";
}
