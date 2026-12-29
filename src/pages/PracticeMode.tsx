import { useEffect, useState } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  useAdaptivePracticeQuestions,
  useChapterNotes,
  usePracticePoolStats,
  usePracticeSessionFocus,
  useSubmitPracticeAnswer,
  type PracticeSessionConfig,
} from "@/hooks/useAdaptivePractice";
import { useLessonMastery, useTopicMastery } from "@/hooks/useSyllabusMastery";
import {
  answerReference,
  buildSessionFocusSummary,
  difficultiesWithQuestions,
  lessonLinkLabel,
  practiceEmptyState,
  reviewNextItems,
  showDifficultyFilter,
  topicLabel,
  type ChapterNotes,
  type PracticeLessonLink,
} from "@/lib/practiceSession";
import { useBottomBar } from "@/hooks/useBottomBar";
import Layout from "@/components/layout/Layout";
import { ContentSkeleton } from "@/components/RouteLoader";
import SEOHead from "@/components/SEOHead";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Answer } from "@/components/quiz/QuestionRenderer";
import PracticeQuestionCard from "@/components/quiz/PracticeQuestionCard";
import ChapterNotesLink from "@/components/quiz/ChapterNotesLink";
import { isAnswerReady } from "@/lib/questionAnswers";
import QuizFocusHeader from "@/components/quiz/QuizFocusHeader";
import SyllabusMasteryCard from "@/components/course/SyllabusMasteryCard";
import { 
  ArrowLeft, 
  ArrowRight, 
  Brain, 
  Target, 
  CheckCircle2, 
  XCircle,
  RotateCcw,
  Lightbulb,
  Filter,
  AlertTriangle,
  BookOpen,
  BookMarked,
  Compass,
} from "lucide-react";
import { parsePracticeAreaParam } from "@/lib/masteryDisplay";

const DIFFICULTY_LABELS = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

const PracticeMode = () => {
  const actionBarRef = useBottomBar("action");
  const { courseSlug } = useParams<{ courseSlug: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  // State
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<Answer | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [sessionStats, setSessionStats] = useState({ correct: 0, total: 0 });
  const [questionCount, setQuestionCount] = useState(10);
  const requestedArea = parsePracticeAreaParam(searchParams.get("area"));
  const [focusArea, setFocusArea] = useState<string>(requestedArea !== undefined ? String(requestedArea) : "all");

  useEffect(() => {
    if (requestedArea !== undefined) setFocusArea(String(requestedArea));
  }, [requestedArea]);
  const [difficulty, setDifficulty] = useState<string>("all");
  const [sessionStarted, setSessionStarted] = useState(false);
  const [sessionId, setSessionId] = useState(0);
  const [submitError, setSubmitError] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [resultLesson, setResultLesson] = useState<PracticeLessonLink | null>(null);
  const [resultTopic, setResultTopic] = useState<string | null>(null);
  const [missedLessons, setMissedLessons] = useState<PracticeLessonLink[]>([]);
  const [resultNotes, setResultNotes] = useState<ChapterNotes | null>(null);
  const [missedTopics, setMissedTopics] = useState<string[]>([]);
  // Chapter notes returned with this session's answers, by textbook chapter.
  const [sessionNotes, setSessionNotes] = useState<Record<string, ChapterNotes>>({});

  // Fetch course
  const { data: course, isLoading: courseLoading } = useQuery({
    queryKey: ["course", courseSlug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, title, slug")
        .eq("slug", courseSlug!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!courseSlug,
  });

  // Fetch syllabus
  const { data: syllabus } = useQuery({
    queryKey: ["syllabus", course?.id],
    queryFn: async () => {
      if (!course?.id) return null;
      const { data, error } = await supabase
        .from("course_syllabuses")
        .select("syllabus_areas")
        .eq("course_id", course.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!course?.id,
  });

  const syllabusAreas = (syllabus?.syllabus_areas as Array<{ title: string; weight: number }>) || [];

  // What the course's practice pool holds: drives the Difficulty filter and the empty state.
  const { data: poolStats } = usePracticePoolStats(course?.id);
  const difficultyLevels = difficultiesWithQuestions(poolStats?.difficultyDistribution);
  const canFilterDifficulty = showDifficultyFilter(poolStats?.difficultyDistribution);
  // A difficulty can only be applied while the filter is on offer.
  const activeDifficulty =
    canFilterDifficulty && difficulty !== "all" ? (difficulty as "easy" | "medium" | "hard") : undefined;
  const focusAreaIndex = focusArea !== "all" ? parseInt(focusArea) : undefined;

  const sessionConfig: PracticeSessionConfig | null =
    sessionStarted && course?.id
      ? {
          courseId: course.id,
          questionCount,
          focusSyllabusArea: focusAreaIndex,
          difficultyFilter: activeDifficulty,
          sessionId,
        }
      : null;

  // Fetch adaptive practice questions
  const {
    data: questions = [],
    isLoading: questionsLoading,
    isError: questionsFailed,
    refetch: refetchQuestions,
  } = useAdaptivePracticeQuestions(sessionConfig);

  // Why this session contains these questions (read once, when it starts).
  const { data: sessionFocus } = usePracticeSessionFocus(sessionConfig);
  const focusSummary = buildSessionFocusSummary(
    sessionFocus,
    syllabusAreas.map((area) => area.title),
  );

  // Lessons whose own questions the student gets wrong most.
  const { data: lessonMastery } = useLessonMastery(course?.id);
  // Textbook-chapter topics, for questions that have no lesson of their own.
  const { data: topicMastery } = useTopicMastery(course?.id);
  // On the setup screen: weak lessons and chapters. After a session: the same
  // list with what was missed in the session first, each entry shown once.
  // Chapter PDFs for textbook chapters that have no lesson.
  const { data: chapterNotes } = useChapterNotes(course?.id);
  const toRevisit = reviewNextItems({ lessons: lessonMastery, topics: topicMastery, chapterNotes, sessionNotes });
  const reviewNext = reviewNextItems({
    lessons: lessonMastery,
    topics: topicMastery,
    missedLessons,
    missedTopics,
    chapterNotes,
    sessionNotes,
  });

  // Submit answer mutation
  const submitAnswer = useSubmitPracticeAnswer();

  const currentQuestion = questions[currentQuestionIndex];
  // The same rule for every question type: something complete enough to mark.
  const canSubmit = !!currentQuestion && isAnswerReady(currentQuestion, selectedAnswer);

  const handleAnswerSubmit = async () => {
    if (!currentQuestion || !canSubmit || selectedAnswer === null || !course?.id || submitAnswer.isPending) return;

    setSubmitError(false);
    try {
      const result = await submitAnswer.mutateAsync({
        questionId: currentQuestion.id,
        courseId: course.id,
        answer: selectedAnswer,
      });

      const correct = result.isCorrect;
      setIsCorrect(correct);
      setExplanation(result.explanation);
      // A lesson is preferred: the chapter PDF is only offered without one.
      const reference = answerReference(result);
      setResultLesson(reference.lesson);
      setResultTopic(reference.topic);
      setResultNotes(reference.chapterNotes);
      if (reference.topic && reference.chapterNotes) {
        const { topic, chapterNotes: notes } = reference;
        setSessionNotes((prev) => (prev[topic] ? prev : { ...prev, [topic]: notes }));
      }
      if (!correct && reference.topic && !reference.lesson) {
        const topic = reference.topic;
        setMissedTopics((prev) => (prev.includes(topic) ? prev : [...prev, topic]));
      }
      setShowResult(true);
      if (!correct && reference.lesson) {
        const lesson = reference.lesson;
        setMissedLessons((prev) => (prev.some((l) => l.id === lesson.id) ? prev : [...prev, lesson]));
      }

      setSessionStats((prev) => ({
        correct: prev.correct + (correct ? 1 : 0),
        total: prev.total + 1,
      }));
    } catch (error) {
      console.error("Failed to validate/record attempt:", error);
      // The answer was not checked or saved: say so and let the student try
      // again. Never show a Correct/Incorrect result that did not come back.
      setSubmitError(true);
    }
  };

  const handleNext = () => {
    // Advancing past the last question intentionally triggers the results screen
    setCurrentQuestionIndex((prev) => prev + 1);
    resetQuestionState();
  };

  const resetQuestionState = () => {
    setSelectedAnswer(null);
    setShowResult(false);
    setSubmitError(false);
    setExplanation(null);
    setResultLesson(null);
    setResultTopic(null);
    setResultNotes(null);
  };

  const handleStartSession = () => {
    setSessionId((id) => id + 1);
    setSessionStarted(true);
    setCurrentQuestionIndex(0);
    resetQuestionState();
    setMissedLessons([]);
    setMissedTopics([]);
    setSessionStats({ correct: 0, total: 0 });
  };

  // Leaving a session, early or at the end: the answers given so far are
  // already saved, so every figure built from them is read again.
  const refreshPracticeStats = () => {
    for (const key of ["question-attempt-stats", "syllabus-mastery", "lesson-mastery", "topic-mastery"]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const handleRestartSession = () => {
    refreshPracticeStats();
    setSessionStarted(false);
    setCurrentQuestionIndex(0);
    resetQuestionState();
    setSessionStats({ correct: 0, total: 0 });
  };

  const lessonPath = (lessonId: string) => `/courses/${course?.id}/lesson/${lessonId}`;

  // One list of lessons and textbook chapters, each shown once with where the student stands.
  const reviewList = (items: typeof reviewNext, heading: string, intro: string) =>
    items.length > 0 ? (
      <>
        <h2 className="font-semibold text-foreground">{heading}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.key} className="flex items-start gap-2 text-sm">
              {item.kind === "lesson" ? (
                <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              ) : (
                <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              )}
              <div className="min-w-0">
                {item.lessonId ? (
                  <Link
                    to={lessonPath(item.lessonId)}
                    className="break-words font-medium text-foreground underline underline-offset-4"
                  >
                    {item.title}
                  </Link>
                ) : item.notes ? (
                  <ChapterNotesLink notes={item.notes} />
                ) : (
                  <span className="break-words font-medium text-foreground">{topicLabel(item.title)}</span>
                )}
                <p className="text-muted-foreground">{item.status}</p>
              </div>
            </li>
          ))}
        </ul>
      </>
    ) : null;

  const revisitList = reviewList(
    toRevisit,
    "Lessons and topics to revisit",
    "Based on the questions you have answered, weakest first.",
  );

  if (courseLoading) {
    return (
      <Layout>
        <ContentSkeleton />
      </Layout>
    );
  }

  if (!course) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-muted-foreground">Course not found</div>
        </div>
      </Layout>
    );
  }

  // Session setup screen
  if (!sessionStarted) {
    return (
      <Layout>
        <SEOHead 
          title={`Practice Mode - ${course.title}`}
          description="Practice questions weighted towards the syllabus areas you get wrong most"
        />
        <div className="container mx-auto py-10 lg:py-12 px-5 md:px-8">
          <Button 
            variant="ghost" 
            onClick={() => navigate(`/courses/${courseSlug}`)}
            className="mb-6"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Course
          </Button>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Main Setup Card */}
            <div className="lg:col-span-2">
              <Card className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Brain className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-foreground">Practice Mode</h1>
                    <p className="text-muted-foreground">{course.title}</p>
                  </div>
                </div>

                <div className="bg-muted/50 rounded-lg p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <Lightbulb className="w-5 h-5 text-yellow-500 mt-0.5" />
                    <div>
                      <h3 className="font-medium text-foreground">How questions are chosen</h3>
                      <p className="text-sm text-muted-foreground">
                        Your first sessions are a balanced starter set across every syllabus area.
                        After that, questions lean towards your weaker and less-practised areas,
                        and questions you missed come back for review before new ones.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Configuration */}
                <div className="space-y-4">
                  <div
                    className={`grid items-start gap-4 ${
                      canFilterDifficulty
                        ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]"
                        : "sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
                    }`}
                  >
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Questions</label>
                      <Select 
                        value={questionCount.toString()} 
                        onValueChange={(v) => setQuestionCount(parseInt(v))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">5 questions</SelectItem>
                          <SelectItem value="10">10 questions</SelectItem>
                          <SelectItem value="20">20 questions</SelectItem>
                          <SelectItem value="50">50 questions</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Focus Area</label>
                      <Select value={focusArea} onValueChange={setFocusArea}>
                        {/* Area names are long: let them wrap rather than cut them off. */}
                        <SelectTrigger className="h-auto min-h-10 gap-2 text-left [&>span]:line-clamp-none [&>span]:whitespace-normal">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-w-[min(32rem,calc(100vw-2rem))]">
                          <SelectItem value="all" className="whitespace-normal">All areas (weighted to weak areas)</SelectItem>
                          {syllabusAreas.map((area, index) => (
                            <SelectItem key={index} value={index.toString()} className="whitespace-normal">
                              {area.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Only offered when the course has questions at two or more levels. */}
                    {canFilterDifficulty && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Difficulty</label>
                        <Select value={difficulty} onValueChange={setDifficulty}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All difficulties</SelectItem>
                            {difficultyLevels.map((level) => (
                              <SelectItem key={level} value={level}>
                                {DIFFICULTY_LABELS[level]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>

                  <Button 
                    onClick={handleStartSession} 
                    size="lg" 
                    className="w-full"
                  >
                    <Target className="h-5 w-5 mr-2" />
                    Start Practice Session
                  </Button>
                </div>
              </Card>
            </div>

            {/* Mastery Card */}
            <div className="space-y-6">
              <SyllabusMasteryCard 
                courseId={course.id} 
                syllabusAreas={syllabusAreas}
              />
              {revisitList && <Card className="p-6">{revisitList}</Card>}
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  // Questions loading
  if (questionsLoading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Brain className="w-12 h-12 text-primary mx-auto mb-4 animate-pulse" />
            <p className="text-muted-foreground">Choosing questions...</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Questions could not be loaded: say so rather than claiming there are none.
  if (questionsFailed) {
    return (
      <Layout>
        <div className="container mx-auto py-10 lg:py-12 px-5 md:px-8">
          <Card className="p-8 text-center" role="alert">
            <AlertTriangle className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Practice questions could not be loaded</h2>
            <p className="text-muted-foreground mb-4">
              Something went wrong while choosing your questions. Please try again.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={handleRestartSession}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to setup
              </Button>
              <Button onClick={() => refetchQuestions()}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Try again
              </Button>
            </div>
          </Card>
        </div>
      </Layout>
    );
  }

  // No questions available
  if (questions.length === 0) {
    const emptyState = practiceEmptyState({
      poolTotal: poolStats?.totalQuestions,
      focusAreaTitle:
        focusAreaIndex !== undefined
          ? syllabusAreas[focusAreaIndex]?.title || `Area ${focusAreaIndex + 1}`
          : null,
      difficulty: activeDifficulty ? DIFFICULTY_LABELS[activeDifficulty].toLowerCase() : null,
    });
    return (
      <Layout>
        <div className="container mx-auto py-10 lg:py-12 px-5 md:px-8">
          <Card className="p-8 text-center">
            <Filter className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">{emptyState.title}</h2>
            <p className="text-muted-foreground mb-4">{emptyState.message}</p>
            <Button onClick={handleRestartSession}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to setup
            </Button>
          </Card>
        </div>
      </Layout>
    );
  }

  // Session complete
  if (currentQuestionIndex >= questions.length || !currentQuestion) {
    const percentage = Math.round((sessionStats.correct / sessionStats.total) * 100) || 0;
    
    return (
      <Layout>
        <div className="container mx-auto py-10 lg:py-12 px-5 md:px-8">
          <Card className="max-w-2xl mx-auto p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Session Complete!</h2>
            <p className="text-muted-foreground mb-6">
              You answered {sessionStats.correct} out of {sessionStats.total} questions correctly
            </p>

            <div className="bg-muted rounded-lg p-6 mb-6">
              <div className="text-4xl font-bold text-primary mb-2">{percentage}%</div>
              <Progress value={percentage} className="h-3" />
            </div>

            {reviewNext.length > 0 && (
              <div className="mb-6 rounded-lg border border-border p-4 text-left">
                {reviewList(
                  reviewNext,
                  "What to review next",
                  "What you missed in this session comes first, then your weakest lessons and chapters.",
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-4 justify-center">
              <Button
                variant="outline"
                onClick={() => {
                  refreshPracticeStats();
                  navigate(`/courses/${courseSlug}`);
                }}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Course
              </Button>
              <Button onClick={handleRestartSession}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Practise Again
              </Button>
            </div>
          </Card>
        </div>
      </Layout>
    );
  }

  // Active practice session - full-screen focus mode
  return (
    <div className="min-h-screen bg-secondary/40 flex flex-col study-surface">
      <SEOHead
        title={`Practice Mode - ${course.title}`}
        description="Practice questions"
      />

      <QuizFocusHeader
        title={`Practice · ${course.title}`}
        onExit={handleRestartSession}
        current={currentQuestionIndex + 1}
        total={questions.length}
        // Answered so far, so the bar starts at 0% on the first question.
        answered={sessionStats.total}
        right={
          <Badge variant="outline" className="gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            {sessionStats.correct}/{sessionStats.total}
          </Badge>
        }
      />

      <div className="flex-1 overflow-y-auto">
        <div className="container mx-auto px-5 md:px-8 py-8 lg:py-12 max-w-3xl">
          {focusSummary && (
            <p className="mb-6 flex items-start gap-2 rounded-lg border border-border bg-background p-3 text-sm text-muted-foreground">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{focusSummary}</span>
            </p>
          )}

          <div key={currentQuestionIndex} className="animate-fade-in">
            {/* Question metadata */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {currentQuestion.syllabus_area_index !== null && (
                <Badge variant="secondary" className="whitespace-normal text-left">
                  {syllabusAreas[currentQuestion.syllabus_area_index]?.title ||
                    `Area ${currentQuestion.syllabus_area_index + 1}`}
                </Badge>
              )}
              {canFilterDifficulty && <Badge variant="outline">{currentQuestion.difficulty_level}</Badge>}
            </div>

            {/* Question wording, then the way to answer it */}
            <PracticeQuestionCard
              question={currentQuestion}
              answer={selectedAnswer}
              onAnswerChange={(answer) => setSelectedAnswer(answer)}
              disabled={showResult || submitAnswer.isPending}
            />

            {/* The answer could not be checked or saved */}
            {submitError && !showResult && (
              <div
                role="alert"
                className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                  <div>
                    <p className="font-medium text-foreground">Your answer could not be checked</p>
                    <p className="text-sm text-muted-foreground">
                      It has not been marked or saved. Check your connection and try again.
                    </p>
                  </div>
                </div>
                <Button variant="outline" onClick={handleAnswerSubmit} disabled={submitAnswer.isPending}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Try again
                </Button>
              </div>
            )}

            {/* Result feedback */}
            {showResult && (
              <div className={`mt-6 p-4 rounded-lg animate-scale-in ${
                isCorrect ? "bg-success/10 border border-success/20" : "bg-destructive/10 border border-destructive/20"
              }`}>
                <div className="flex items-center gap-2">
                  {isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 text-success" />
                  ) : (
                    <XCircle className="h-5 w-5 text-destructive" />
                  )}
                  <span className={`font-medium ${isCorrect ? "text-success" : "text-destructive"}`}>
                    {isCorrect ? "Correct" : "Incorrect"}
                  </span>
                </div>
                {explanation && (
                  <div className="mt-3">
                    <h3 className="text-sm font-medium text-foreground">Explanation</h3>
                    <p className="mt-1 whitespace-pre-line text-sm text-foreground/90">{explanation}</p>
                  </div>
                )}
                {resultTopic && !resultNotes && (
                  <p className="mt-3 flex items-start gap-2 break-words text-sm font-medium text-foreground">
                    <BookMarked className="mt-0.5 h-4 w-4 shrink-0" />
                    {topicLabel(resultTopic)}
                  </p>
                )}
                {!resultLesson && resultNotes && (
                  <div className="mt-3 flex items-start gap-2 text-sm">
                    <BookMarked className="mt-0.5 h-4 w-4 shrink-0" />
                    <ChapterNotesLink notes={resultNotes} />
                  </div>
                )}
                {resultLesson && (
                  <Link
                    to={lessonPath(resultLesson.id)}
                    className="mt-3 inline-flex items-start gap-2 break-words text-sm font-medium text-foreground underline underline-offset-4"
                  >
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0" />
                    {lessonLinkLabel(resultLesson)}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Room for the cookie banner, so it never covers the end of the page. */}
      <div aria-hidden="true" className="cookie-banner-spacer shrink-0" />
      {/* Sticky bottom action bar */}
      <footer ref={actionBarRef} className="sticky bottom-0 z-40 bg-background/95 backdrop-blur-sm border-t border-border safe-area-bottom">
        <div className="container mx-auto px-4 py-3 max-w-3xl flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Question {currentQuestionIndex + 1} of {questions.length}
          </p>
          {!showResult ? (
            <Button
              onClick={handleAnswerSubmit}
              disabled={!canSubmit || submitAnswer.isPending}
            >
              {submitAnswer.isPending ? "Checking…" : submitError ? "Try again" : "Submit Answer"}
            </Button>
          ) : (
            <Button onClick={handleNext} className="gap-2">
              {currentQuestionIndex < questions.length - 1 ? (
                <>
                  Next Question
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                "View Results"
              )}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
};

export default PracticeMode;
