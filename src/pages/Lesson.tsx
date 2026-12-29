import { trackEvent } from "@/lib/analytics";
import { QUIZ_PASS_PERCENT, isQuizPass } from "@/lib/passMark";
import { getErrorMessage } from "@/lib/errorHandling";
import { useCourseContentStatus } from "@/hooks/useCourseContentStatus";
import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Layout from "@/components/layout/Layout";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { resolveStorageUrl } from "@/lib/storageUrl";
import {
  useLessons,
  useLessonProgress,
  useMarkLessonComplete,
} from "@/hooks/useStudentProgress";
import { useIncrementDownloadCount } from "@/hooks/useResources";
import { useLessonQuizAttempts } from "@/hooks/useQuizzes";
import { useLessonDetailOptimized } from "@/hooks/useLessonDetailOptimized";
import { useVideoProgress } from "@/hooks/useVideoProgress";
import VideoPlayer from "@/components/lesson/VideoPlayer";
import PdfViewer from "@/components/lesson/PdfViewer";
import { LessonShellSkeleton } from "@/components/RouteLoader";
import LessonNotes from "@/components/lesson/LessonNotes";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Circle,
  Play,
  Clock,
  FileText,
  Menu,
  X,
  Download,
  File,
  FileSpreadsheet,
  FileImage,
  FileVideo,
  FileAudio,
  GraduationCap,
  ClipboardList,
} from "lucide-react";
import { toast } from "sonner";
import FinatixLogo from "@/components/FinatixLogo";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { createSanitizedMarkup } from "@/lib/sanitize";


const Lesson = () => {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useEffect(() => { setSidebarOpen(!isMobile); }, [isMobile]);
  const markComplete = useMarkLessonComplete();
  const [signedVideoUrl, setSignedVideoUrl] = useState<string | null>(null);
  const [videoLinkFailed, setVideoLinkFailed] = useState(false);
  
  // Video progress tracking
  const { progress: videoProgress, saveProgress } = useVideoProgress(lessonId);

  // Fetch lesson details with all related data in one optimized call (reduces N+1)
  const { data: lessonDetail, isLoading: isLoadingLesson } = useLessonDetailOptimized(lessonId || "");

  // Fetch all lessons for sidebar navigation (still needed for UX)
  const { data: allLessons, isLoading: lessonsLoading } = useLessons(courseId);

  // Extract individual pieces from the optimized response
  const course = lessonDetail?.course?.[0] || null;
  const lesson = lessonDetail?.lesson?.[0] || null;
  // Placeholder links (example.com) are not real files - never offer them as downloads.
  const resources = (lessonDetail?.resources || []).filter(
    (r: { file_url: string | null }) => r.file_url && !/example\.com/i.test(r.file_url),
  );
  const { data: contentStatusMap } = useCourseContentStatus();
  const courseStatus = course?.id ? contentStatusMap?.get(course.id) : undefined;
  const quizzesToShow = lessonDetail?.quizzes || [];
  const incrementDownload = useIncrementDownloadCount();

  // Get lesson progress for all lessons (for sidebar completion indicators)
  const { data: progress } = useLessonProgress(courseId);

  // Fetch quiz attempts separately (not included in optimized hook)
  const { data: lessonQuizAttempts } = useLessonQuizAttempts(lessonId);

  // Use all lessons for sidebar, but use optimized data for current lesson details
  const lessons = allLessons;

  // Check if user has passed the lesson quiz (Finatix pass mark)
  const hasPassedLessonQuiz = lessonQuizAttempts?.some(
    (a) => isQuizPass(a.score, a.max_score, a.quizzes?.quiz_type, course?.slug)
  ) ?? false;

  // Handle resource download with tracking (private bucket -> signed URL)
  const handleDownload = async (resource: { id: string; file_url: string | null }) => {
    incrementDownload.mutate(resource.id);
    if (!resource.file_url) return;
    const url = await resolveStorageUrl(resource.file_url);
    if (url) window.open(url, "_blank");
  };

  // Helper to get file icon based on type
  const getFileIcon = (fileType: string) => {
    if (fileType.includes("pdf")) return FileText;
    if (fileType.includes("spreadsheet") || fileType.includes("excel") || fileType.includes("csv")) return FileSpreadsheet;
    if (fileType.includes("image")) return FileImage;
    if (fileType.includes("video")) return FileVideo;
    if (fileType.includes("audio")) return FileAudio;
    return File;
  };

  // Format file size
  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "Unknown size";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Current lesson - optimized hook provides detailed data
  const currentLesson = lesson;

  // Funnel: identifiers only, never content or answers.
  useEffect(() => {
    if (currentLesson?.id) trackEvent("lesson_open", { course: courseId });
  }, [currentLesson?.id, courseId]);

  useEffect(() => {
    let cancelled = false;
    const raw = currentLesson?.video_url ?? null;
    setSignedVideoUrl(null);
    setVideoLinkFailed(false);
    if (!raw) return;
    resolveStorageUrl(raw).then((url) => {
      if (cancelled) return;
      setSignedVideoUrl(url);
      setVideoLinkFailed(!url);
    });
    return () => {
      cancelled = true;
    };
  }, [currentLesson?.video_url]);

  // Prev/next navigation from all course lessons
  const currentIndex = lessons?.findIndex((l) => l.id === lessonId) ?? -1;
  const prevLesson = currentIndex > 0 ? lessons?.[currentIndex - 1] : null;
  const nextLesson = lessons && currentIndex < lessons.length - 1 ? lessons[currentIndex + 1] : null;

  // Check if lesson is completed
  const isLessonCompleted = (id: string) => {
    return progress?.some((p) => p.lesson_id === id && p.completed);
  };

  const currentLessonCompleted = lessonId ? isLessonCompleted(lessonId) : false;

  // Calculate overall progress
  const totalLessons = lessons?.length || 0;
  const completedLessons = progress?.filter((p) => p.completed).length || 0;
  const progressPercentage = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const handleMarkComplete = async () => {
    if (!user) {
      toast.error("Please sign in to track your progress");
      navigate("/auth");
      return;
    }

    if (!lessonId) return;

    try {
      await markComplete.mutateAsync({ lessonId, courseId: courseId! });
      toast.success("Lesson marked as complete!");
      
      // Auto-navigate to next lesson after a short delay
      if (nextLesson) {
        setTimeout(() => {
          navigate(`/courses/${courseId}/lesson/${nextLesson.id}`);
        }, 1000);
      }
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to mark lesson complete"));
    }
  };

  // Same shape as the lesson screen, so opening a lesson never swaps the
  // whole screen for a spinner or flashes the "locked" message while loading.
  if (lessonsLoading || isLoadingLesson) {
    return <LessonShellSkeleton />;
  }

  if (!currentLesson) {
    // Lesson content is only returned for people who own the course
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center max-w-md">
            <h2 className="text-2xl font-bold text-foreground mb-2">This lesson is locked</h2>
            <p className="text-muted-foreground mb-4">
              {user
                ? "You need to buy this course (or a membership) before you can open its lessons."
                : "Sign in with the account you bought this course on, or buy it to open the lessons."}
            </p>
            <div className="flex gap-2 justify-center">
              <Button onClick={() => navigate(`/courses/${courseId}`)}>View course</Button>
              {!user && (
                <Button variant="outline" onClick={() => navigate("/auth")}>
                  Sign in
                </Button>
              )}
            </div>
          </div>
        </div>
      </Layout>
    );
  }


  return (
    <div className="min-h-screen bg-background flex study-surface">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-50 w-[min(320px,88vw)] bg-card border-r border-border transform transition-transform duration-300 ease-in-out",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0 lg:w-0 lg:overflow-hidden"
        )}
      >
        <div className="h-full flex flex-col">
          {/* Sidebar Header */}
          <div className="p-5 border-b border-border">
            <div className="mb-5"><FinatixLogo size="sm" /></div>
            <div className="flex items-center justify-between mb-4">
              <Link
                to={`/courses/${course?.slug || courseId}`}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Course
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Close lesson list"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            <h2 className="font-semibold text-foreground break-words">{course?.title}</h2>
            <div className="mt-3">
              <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                <span>{completedLessons} of {totalLessons} lessons</span>
                <span>{progressPercentage}%</span>
              </div>
              <Progress value={progressPercentage} className="h-2" />
            </div>
          </div>

          {/* Lesson List */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="space-y-1">
              {lessons?.map((lesson, index) => {
                const isCompleted = isLessonCompleted(lesson.id);
                const isCurrent = lesson.id === lessonId;

                return (
                  <Link
                    key={lesson.id}
                    to={`/courses/${courseId}/lesson/${lesson.id}`}
                    className={cn(
                      "flex items-start gap-3 p-3 rounded-lg transition-colors",
                      isCurrent
                        ? "bg-primary/10 border border-primary/20"
                        : "hover:bg-secondary/50"
                    )}
                  >
                    <div className="mt-0.5">
                      {isCompleted ? (
                        <CheckCircle className="w-5 h-5 text-accent" />
                      ) : isCurrent ? (
                        <Play className="w-5 h-5 text-primary" />
                      ) : (
                        <Circle className="w-5 h-5 text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-sm font-medium break-words",
                          isCurrent ? "text-primary" : "text-foreground"
                        )}
                      >
                        {index + 1}. {lesson.title}
                      </p>
                      {lesson.has_video && lesson.duration_minutes ? (
                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          <span>{lesson.duration_minutes} min</span>
                        </div>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Toggle */}
      {!sidebarOpen && (
        <Button
          variant="outline"
          size="icon"
          className="floating-safe-bottom fixed z-40 lg:hidden shadow-lg"
          aria-label="Open lesson list"
          onClick={() => setSidebarOpen(true)}
        >
          <Menu className="w-5 h-5" />
        </Button>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {/* Top Navigation */}
        <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
          {/* Breadcrumb Navigation */}
          <div className="px-4 pt-3 pb-2 border-b border-border/50">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
                      <Home className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Home</span>
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to="/courses" className="text-muted-foreground hover:text-foreground">
                      Courses
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to={`/courses/${course?.slug || courseId}`} className="text-muted-foreground hover:text-foreground">
                      {course?.title || "Course"}
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="font-medium">
                    {currentLesson.title}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:flex"
                aria-label="Toggle lesson list"
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                <Menu className="w-5 h-5" />
              </Button>
              <div>
                <p className="text-sm text-muted-foreground">
                  Lesson {currentIndex + 1} of {totalLessons}
                </p>
                <h1 className="text-xl font-medium text-foreground break-words">
                  {currentLesson.title}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {currentLessonCompleted ? (
                <span className="flex items-center gap-1.5 text-sm text-accent font-medium px-3 py-1.5 bg-accent/10 rounded-full">
                  <CheckCircle className="w-4 h-4" />
                  Completed
                </span>
              ) : (
                <Button
                  size="sm"
                  onClick={handleMarkComplete}
                  disabled={markComplete.isPending}
                >
                  {markComplete.isPending ? "Saving…" : "Mark as complete"}
                </Button>
              )}
            </div>
          </div>
        </header>

        {/* Lesson Content */}
        <div className="p-5 lg:p-10">
          {/* Video Player and Notes - Side by Side on larger screens */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8 items-start">
            <div className="xl:col-span-2">
              <VideoPlayer
                videoUrl={signedVideoUrl}
                isPreparing={!!currentLesson.video_url && !signedVideoUrl && !videoLinkFailed}
                title={currentLesson.title}
                duration={currentLesson.duration_minutes || 0}
                initialTime={videoProgress?.progress_seconds ? Number(videoProgress.progress_seconds) : 0}
                onTimeUpdate={(currentTime, duration) => {
                  saveProgress(currentTime, duration);
                }}
              />
            </div>
            <div className="xl:col-span-1">
              <LessonNotes lessonId={lessonId!} lessonTitle={currentLesson.title} />
            </div>
          </div>
          
          <div className="max-w-4xl mx-auto">

          {/* Lesson Info */}
          <div className="mb-8">
            {currentLesson.description && (
              <p className="text-muted-foreground">{currentLesson.description}</p>
            )}
          </div>

          <Separator className="my-8" />

          {/* Lesson Content */}
          <div className="prose dark:prose-invert max-w-none">
            {currentLesson.content ? (
              (() => {
                const pdfMatch = currentLesson.content.match(/^\{\{PDF:(.+)\}\}$/);
                const pdfUrl = pdfMatch?.[1]?.trim();

                return pdfUrl ? (
                  <div className="not-prose">
                    <PdfViewer sourceUrl={pdfUrl} title={currentLesson.title} />
                  </div>
                ) : (
                  <div dangerouslySetInnerHTML={createSanitizedMarkup(currentLesson.content)} />
                );
              })()
            ) : (
              <Card className="p-8 text-center bg-secondary/30 not-prose">
                <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  The written notes for this lesson aren't published yet
                </h3>
                <p className="text-muted-foreground mb-4">
                  {courseStatus && courseStatus.questions > 0
                    ? `You can still practise this course: it has ${courseStatus.questions} exam-style questions with marking and explanations.`
                    : "There's no practice material for this course yet either. We'll add it as soon as it has been written and checked."}
                  {resources.length > 0 && " There are downloads for this lesson below."}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {courseStatus && courseStatus.questions > 0 && course?.slug && (
                    <Button asChild>
                      <Link to={`/practice/${course.slug}`}>Practise questions</Link>
                    </Button>
                  )}
                  <Button asChild variant="outline">
                    <Link to={`/courses/${course?.slug || courseId}`}>Back to course</Link>
                  </Button>
                </div>
              </Card>
            )}
          </div>

          {/* Downloadable Resources */}
          {resources && resources.length > 0 && (
            <>
              <Separator className="my-8" />
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <Download className="w-5 h-5 text-primary" />
                  <h3 className="text-lg font-semibold text-foreground">
                    Downloadable Resources
                  </h3>
                </div>
                <div className="grid gap-3">
                  {resources.map((resource) => {
                    const IconComponent = getFileIcon(resource.file_type);
                    return (
                      <Card
                        key={resource.id}
                        className="p-4 hover:bg-secondary/50 transition-colors"
                      >
                        <div className="flex items-start gap-4">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <IconComponent className="w-5 h-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-foreground break-words">
                              {resource.title}
                            </h4>
                            {resource.description && (
                              <p className="text-sm text-muted-foreground break-words mt-0.5">
                                {resource.description}
                              </p>
                            )}
                            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                              <span className="uppercase">{resource.file_type}</span>
                              <span>•</span>
                              <span>{formatFileSize(resource.file_size)}</span>
                              <span>•</span>
                              <span>{resource.download_count} downloads</span>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-2 flex-shrink-0"
                            onClick={() => handleDownload(resource)}
                          >
                            <Download className="w-4 h-4" />
                            Download
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            </>
          )}


          {/* Practice Quizzes Section */}
          {quizzesToShow && quizzesToShow.length > 0 && (
            <>
              <Separator className="my-8" />
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <GraduationCap className="w-5 h-5 text-primary" />
                  <h3 className="text-lg font-semibold text-foreground">
                    Practice Quizzes
                  </h3>
                </div>
                <div className="grid gap-3">
                  {quizzesToShow.map((quiz) => (
                    <Card key={quiz.id} className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <ClipboardList className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <h4 className="font-medium text-foreground">{quiz.title}</h4>
                            {quiz.description && (
                              <p className="text-sm text-muted-foreground mt-0.5">
                                {quiz.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <Button
                            size="sm"
                            className="gap-2"
                            onClick={() => navigate(`/quiz/${quiz.id}`)}
                          >
                            <ClipboardList className="w-4 h-4" />
                            Take Quiz
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </>
          )}

          <Separator className="my-8" />

          {/* Navigation */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:justify-between">
            {prevLesson ? (
              <Button
                variant="outline"
                className="h-auto min-h-10 max-w-full gap-2 whitespace-normal py-2 text-left sm:max-w-[48%]"
                onClick={() => navigate(`/courses/${courseId}/lesson/${prevLesson.id}`)}
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden shrink-0 sm:inline">Previous:</span>
                <span className="min-w-0 break-words">{prevLesson.title}</span>
              </Button>
            ) : (
              <div />
            )}

            {nextLesson ? (
              <Button
                className="h-auto min-h-10 max-w-full gap-2 whitespace-normal py-2 text-left sm:max-w-[48%]"
                onClick={() => navigate(`/courses/${courseId}/lesson/${nextLesson.id}`)}
              >
                <span className="hidden shrink-0 sm:inline">Next:</span>
                <span className="min-w-0 break-words">{nextLesson.title}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            ) : hasPassedLessonQuiz ? (
              <Button
                className="gap-2"
                onClick={() => navigate("/dashboard")}
              >
                Complete Course
                <CheckCircle className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                className="gap-2"
                variant="outline"
                disabled
                title={`Score ${QUIZ_PASS_PERCENT}% or more in the lesson quiz to complete the course`}
              >
                <ClipboardList className="w-4 h-4" />
                Pass Quiz to Complete
              </Button>
            )}
          </div>
          </div>
        </div>
        {/* Room for the floating lesson-list button and the cookie banner, so neither covers the last controls. */}
        <div aria-hidden="true" className="h-16 shrink-0 lg:hidden" />
        <div aria-hidden="true" className="cookie-banner-spacer shrink-0" />
      </div>
    </div>
  );
};

export default Lesson;