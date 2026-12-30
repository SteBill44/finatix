/** Sample BA2 figures for the homepage example dashboard. Not a real student record. */
export const BA2_COURSE_SLUG = "ba2-management-accounting";
export const BA2_COURSE_TITLE = "BA2 – Fundamentals of Management Accounting";

export const HERO_DASHBOARD_SAMPLE = {
  completedLessons: 9,
  totalLessons: 18,
  progressPercentage: 50,
  nextChapter: 10,
  nextLessonTitle: "Cash Budgets and Forecasting",
  areas: [
    { index: 0, prefix: "A", title: "Role of management accounting", score: 85, attempted: 24 },
    { index: 1, prefix: "B", title: "Cost behaviour, overheads and costing methods", score: 68, attempted: 18 },
    { index: 2, prefix: "C", title: "Budgets, variances and integrated accounts", score: 42, attempted: 16 },
    { index: 3, prefix: "D", title: "Decision models, statistics and investment", score: 60, attempted: 14 },
  ],
} as const;
