import { PAPERS } from "@/lib/papers";
import { isQuizPass } from "@/lib/passMark";
import { useMemo } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useAuth } from "@/contexts/auth-context";
import {
  useEnrollments,
  useQuizAttempts,
  useLastAccessedLesson,
} from "@/hooks/useStudentProgress";
import { useCourseAccess } from "@/hooks/useCourseAccess";
import { useCourses } from "@/hooks/useStudentProgress";
import CourseProgressCard from "@/components/dashboard/CourseProgressCard";
import CourseProgressRow from "@/components/dashboard/CourseProgressRow";
import CurrentCourseCard from "@/components/dashboard/CurrentCourseCard";
import StreakWidget from "@/components/dashboard/StreakWidget";
import { EmptyState } from "@/components/EmptyState";
import { DashboardCardSkeleton } from "@/components/skeletons/ContentSkeletons";
import OnboardingModal from "@/components/onboarding/OnboardingModal";
import { useOnboarding } from "@/hooks/useOnboarding";
import { useFirstSignIn } from "@/hooks/useFirstSignIn";
import { useQuizInfo } from "@/hooks/useQuizzes";
import { formatDate } from "@/lib/formatDate";
import {
  BookOpen,
  GraduationCap,
  FileQuestion,
  Play,
  Layers,
  Award,
  BarChart3,
  Target as TargetIcon,
  Map,
  Trophy,
  MessageSquare,
  ChevronRight,
  Target,
  Calendar,
} from "lucide-react";

const STUDY_TOOLS = [
  { label: "Flashcards", icon: Layers, to: "/flashcards", color: "text-primary" },
  
  { label: "Discussions", icon: MessageSquare, to: "/discussions", color: "text-primary" },
  { label: "Certificates", icon: Award, to: "/certificates", color: "text-primary" },
  { label: "Achievements", icon: Trophy, to: "/achievements", color: "text-primary" },
];

const CIMA_ORDER = PAPERS.map((paper) => paper.code);

const LEVEL_GROUPS = [
  { key: "certificate", label: "Certificate", sub: "BA1 · BA2 · BA3 · BA4", icon: Award, color: "text-primary" },
  { key: "operational", label: "Operational", sub: "E1 · P1 · F1 + OCS", icon: BookOpen, color: "text-primary" },
  { key: "management", label: "Management", sub: "E2 · P2 · F2 + MCS", icon: BarChart3, color: "text-primary" },
  { key: "strategic", label: "Strategic", sub: "E3 · P3 · F3 + SCS", icon: TargetIcon, color: "text-primary" },
] as const;

const getCimaIndex = (title: string) => {
  const code = title.match(/^([A-Z]+\d?)/i)?.[1]?.toUpperCase() || "";
  const idx = CIMA_ORDER.indexOf(code);
  return idx >= 0 ? idx : CIMA_ORDER.length;
};

const Dashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments();
  const { data: courses = [] } = useCourses();
  const { hasAccess, isLoading: accessLoading } = useCourseAccess();
  const priceByCourse = useMemo(
    () => Object.fromEntries(courses.map((course) => [course.id, Number(course.price ?? 0)])),
    [courses],
  );
  const accessibleEnrollments = useMemo(
    () => (enrollments ?? []).filter((enrollment) => hasAccess(enrollment.course_id, priceByCourse[enrollment.course_id])),
    [enrollments, hasAccess, priceByCourse],
  );
  const { data: quizAttempts } = useQuizAttempts();
  const { data: lastLesson, isLoading: lastLessonLoading } = useLastAccessedLesson();
  const { showOnboarding, completeOnboarding } = useOnboarding();
  const { isFirstSignIn, isLoading: firstSignInLoading } = useFirstSignIn();
  const forceFirst = (location.state as { firstSignIn?: boolean } | null)?.firstSignIn === true;

  const enrolledCount = accessibleEnrollments.length;
  // A real first name only: an email prefix is not a name worth greeting someone by.
  const userName: string | undefined =
    user?.user_metadata?.first_name || user?.user_metadata?.full_name?.split(" ")[0] || undefined;

  const { activeCourses, completedCourses } = useMemo(() => {
    const sorted = [...accessibleEnrollments].sort(
      (a, b) => getCimaIndex(a.courses?.title || "") - getCimaIndex(b.courses?.title || "")
    );
    return {
      activeCourses: sorted.filter((e) => !e.completed_at),
      completedCourses: sorted.filter((e) => e.completed_at),
    };
  }, [accessibleEnrollments]);

  // Open the level the student is working in, so their course is one click away.
  const currentLevel = (
    accessibleEnrollments.find((e) => e.course_id === lastLesson?.course_id)?.courses?.level || ""
  ).toLowerCase();

  const recentQuizAttempts = useMemo(() => quizAttempts?.slice(0, 3) ?? [], [quizAttempts]);
  const { data: quizInfo } = useQuizInfo(
    recentQuizAttempts.flatMap((a) => (a.quiz_id ? [a.quiz_id] : [])),
  );

  if (enrollmentsLoading || accessLoading || firstSignInLoading || lastLessonLoading) {
    return (
      <Layout>
        <SEOHead title="Dashboard" noIndex />
        <div className="py-10 lg:py-12">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-3 gap-3 md:gap-6 mb-8">
              {[1, 2, 3].map((i) => <DashboardCardSkeleton key={i} />)}
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <SEOHead title="Dashboard" noIndex />
      <OnboardingModal open={showOnboarding} onComplete={completeOnboarding} />

      <div className="py-10 lg:py-12">
        <div className="container mx-auto px-5 md:px-8 space-y-8">

          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-foreground">
                {isFirstSignIn || forceFirst ? "Welcome" : "Welcome back"}{userName ? `, ${userName}` : ""}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {enrolledCount > 0
                  ? `You are enrolled in ${enrolledCount} course${enrolledCount !== 1 ? "s" : ""}.`
                  : "You are not enrolled in a course yet."}
              </p>
            </div>
          </div>

          {/* Current Course */}
          {enrolledCount > 0 && lastLesson && hasAccess(lastLesson.course_id, priceByCourse[lastLesson.course_id]) && (
            <CurrentCourseCard
              courseId={lastLesson.course_id}
              courseTitle={lastLesson.course_title}
              courseSlug={lastLesson.course_slug}
              courseLevel={
                accessibleEnrollments.find((e) => e.course_id === lastLesson.course_id)?.courses?.level
              }
              nextLessonId={lastLesson.lesson_id}
              nextLessonTitle={lastLesson.lesson_title}
            />
          )}

          {/* Empty state */}
          {enrolledCount === 0 ? (
            <Card>
              <EmptyState
                icon={GraduationCap}
                title="Choose your first course"
                description="Find the exam you are studying for. The four Certificate courses are free."
                action={{ label: "Browse all exams", onClick: () => navigate("/courses") }}
              />
            </Card>
          ) : (
            <div className="grid lg:grid-cols-3 gap-6">

              {/* Main column */}
              <div className="lg:col-span-2 space-y-6 min-w-0">
                {activeCourses.length > 0 && (() => {
                  const grouped = LEVEL_GROUPS.map((g) => ({
                    ...g,
                    courses: activeCourses.filter(
                      (e) => (e.courses?.level || "").toLowerCase() === g.key,
                    ),
                  })).filter((g) => g.courses.length > 0);
                  
                  return (
                    <div>
                      <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-3">
                        Your courses
                      </h2>
                      <Accordion type="multiple" defaultValue={currentLevel ? [currentLevel] : grouped.slice(0, 1).map((g) => g.key)} className="divide-y divide-border border-y border-border">
                        {grouped.map((g) => {
                          const Icon = g.icon;
                          return (
                            <AccordionItem
                              key={g.key}
                              value={g.key}
                              className="border-0"
                            >
                              <AccordionTrigger className="py-3 hover:no-underline">
                                <div className="flex items-center gap-3 flex-1 min-w-0">
                                  <Icon className={`w-4 h-4 flex-shrink-0 ${g.color}`} />
                                  <span className="text-sm font-medium text-foreground flex-1 text-left">
                                    {g.label}
                                  </span>
                                  <span className="text-xs text-muted-foreground flex-shrink-0">
                                    {g.courses.length}
                                  </span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pb-3 pt-0">
                                <div className="divide-y divide-border/60">
                                  {g.courses.map((e) => (
                                    <CourseProgressRow key={e.id} enrollment={e} />
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          );
                        })}
                      </Accordion>
                    </div>
                  );
                })()}

                {completedCourses.length > 0 && (
                  <div>
                    <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-3">
                      Completed courses ({completedCourses.length})
                    </h2>
                    <div className="divide-y divide-border/60 border-y border-border">
                      {completedCourses.map((e) => (
                        <CourseProgressRow key={e.id} enrollment={e} />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sidebar */}
              <div className="space-y-4 min-w-0">
                {/* Study Tools */}
                <Card className="p-4">
                  <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-3">
                    Study tools
                  </h2>
                  <div className="space-y-0.5">
                    {STUDY_TOOLS.map(({ label, icon: Icon, to, color }) => (
                      <Link
                        key={to}
                        to={to}
                        className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-secondary transition-colors group"
                      >
                        <Icon className={`w-4 h-4 flex-shrink-0 ${color}`} />
                        <span className="text-sm text-foreground flex-1">{label}</span>
                        <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </Link>
                    ))}
                  </div>
                </Card>

                {/* Recent Quiz Results */}
                {recentQuizAttempts.length > 0 && (
                  <Card className="p-4">
                    <h2 className="flex items-center gap-2 text-xl md:text-2xl font-semibold text-foreground mb-3">
                      <Calendar aria-hidden="true" className="w-4 h-4 text-muted-foreground" />
                      Recent quiz results
                    </h2>
                    <div>
                      {recentQuizAttempts.map((attempt) => {
                        const pct =
                          attempt.max_score > 0
                            ? Math.round((attempt.score / attempt.max_score) * 100)
                            : 0;
                        const attemptCourse = enrollments?.find(
                          (e) => e.course_id === attempt.course_id,
                        )?.courses;
                        const courseTitle = attemptCourse?.title;
                        const info = attempt.quiz_id ? quizInfo?.[attempt.quiz_id] : undefined;
                        const quizTitle = info?.title || "Quiz";
                        // The pass mark depends on the quiz type, so wait for it before colouring.
                        const passKnown = !attempt.quiz_id || !!info;
                        const passed = isQuizPass(
                          attempt.score,
                          attempt.max_score,
                          info?.quizType,
                          attemptCourse?.slug,
                        );
                        return (
                          <div
                            key={attempt.id}
                            className="flex items-start justify-between gap-3 border-t border-border py-2.5 first:border-t-0 first:pt-0"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground break-words">
                                {quizTitle}
                              </p>
                              {courseTitle && (
                                <p className="text-xs text-muted-foreground break-words">
                                  {courseTitle}
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {attempt.score}/{attempt.max_score} correct · {formatDate(attempt.attempted_at)}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 text-sm font-bold ${
                                !passKnown
                                  ? "text-foreground"
                                  : passed
                                  ? "text-accent"
                                  : "text-destructive"
                              }`}
                            >
                              {pct}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                )}

                <StreakWidget />
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
