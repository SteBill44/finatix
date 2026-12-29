import Layout from "@/components/layout/Layout";
import EnrolledCourseDashboard from "@/components/course/EnrolledCourseDashboard";
import { HERO_DASHBOARD_SAMPLE, BA2_COURSE_TITLE, BA2_COURSE_SLUG } from "@/lib/heroDashboardSample";
import type { ReadinessScore } from "@/hooks/useReadinessScore";

const SAMPLE_LESSONS = Array.from({ length: HERO_DASHBOARD_SAMPLE.totalLessons }, (_, index) => ({
  id: `sample-lesson-${index + 1}`,
  title: index === 9 ? HERO_DASHBOARD_SAMPLE.nextLessonTitle : `BA2 lesson ${index + 1}`,
  duration_minutes: 25,
  order_index: index + 1,
}));

const SAMPLE_PROGRESS = SAMPLE_LESSONS.slice(0, HERO_DASHBOARD_SAMPLE.completedLessons).map((lesson) => ({
  lesson_id: lesson.id,
  completed: true,
  completed_at: "2026-12-01T10:00:00Z",
}));

const SAMPLE_READINESS: ReadinessScore = {
  overall: 58,
  lessonProgress: 50,
  quizPerformance: 46,
  mockExamPerformance: 0,
  lessonsCompleted: 9,
  totalLessons: 18,
  quizzesTaken: 4,
  averageQuizScore: 71,
  mockExamsTaken: 0,
  averageMockScore: 0,
  level: "developing",
  weakAreas: [],
  confidence: 42,
  confidenceLevel: "low",
  lastActivityDays: 1,
  dataPoints: 13,
};

/** Sample enrolled dashboard used for layout checks. Figures are labelled as samples. */
const CourseDashboardSample = () => {
  return (
    <Layout>
      <section className="pt-[4rem] pb-6 lg:pt-[4.5rem] lg:pb-9">
        <div className="container mx-auto px-4">
          <p className="mb-4 text-sm text-muted-foreground">Sample figures for layout review. This is not a real student record.</p>
          <EnrolledCourseDashboard
            course={{
              id: "sample-ba2",
              title: BA2_COURSE_TITLE,
              slug: BA2_COURSE_SLUG,
              level: "certificate",
              duration_hours: 40,
            }}
            lessons={SAMPLE_LESSONS}
            lessonProgress={SAMPLE_PROGRESS}
            readinessScore={SAMPLE_READINESS}
            syllabusAreas={HERO_DASHBOARD_SAMPLE.areas.map((area) => ({
              title: `${area.prefix}: ${area.title}`,
              weight: "25%",
            }))}
            quizAttempts={[
              { quiz_id: "sample-quiz", score: 71, max_score: 100, attempted_at: "2026-12-20T10:00:00Z" },
            ]}
            quizzes={[]}
            levelColor="text-primary"
            levelBgColor="bg-primary"
            onUnenroll={() => undefined}
            unenrollPending={false}
            masteryOverride={HERO_DASHBOARD_SAMPLE.areas.map((area) => ({
              syllabus_area_index: area.index,
              mastery_score: area.score,
              questions_attempted: area.attempted,
              questions_correct: Math.round((area.score / 100) * area.attempted),
            }))}
          />
        </div>
      </section>
    </Layout>
  );
};

export default CourseDashboardSample;
