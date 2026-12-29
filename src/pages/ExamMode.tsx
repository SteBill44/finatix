import ResultSaveStatus from "@/components/quiz/ResultSaveStatus";
import PassStatus from "@/components/quiz/PassStatus";
import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useQuizWithQuestions, QuizQuestion } from "@/hooks/useQuizzes";
import { useSubmitQuiz } from "@/hooks/useSubmitQuiz";
import { useAuth } from "@/contexts/auth-context";
import { toast } from "sonner";
import ExamCalculator from "@/components/quiz/ExamCalculator";
import ExamTimer from "@/components/quiz/ExamTimer";
import QuestionNavigator from "@/components/quiz/QuestionNavigator";
import FormulaSheet from "@/components/quiz/FormulaSheet";
import FocusMonitor from "@/components/quiz/FocusMonitor";
import QuestionRenderer, { Answer } from "@/components/quiz/QuestionRenderer";
import { isAnswerCorrect } from "@/components/quiz/questionScoring";
import ScoreRing from "@/components/quiz/ScoreRing";
import { withAnswer } from "@/lib/questionAnswers";
import {
  CheckCircle,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Trophy,
  RotateCcw,
  Home,
  Calculator,
  Flag,
  List,
  AlertCircle,
  BookOpen,
  Maximize,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Helper function to detect exam level from quiz title
const detectExamLevel = (title: string): "BA1" | "BA2" | "BA3" | "BA4" | "P1" | "P2" | "P3" | "F2" | "F3" => {
  const upperTitle = title.toUpperCase();
  
  // Check for BA levels
  if (upperTitle.includes("BA1") || upperTitle.includes("BA 1")) return "BA1";
  if (upperTitle.includes("BA2") || upperTitle.includes("BA 2")) return "BA2";
  if (upperTitle.includes("BA3") || upperTitle.includes("BA 3")) return "BA3";
  if (upperTitle.includes("BA4") || upperTitle.includes("BA 4")) return "BA4";
  
  // Check for Professional levels
  if (upperTitle.includes("P1") || upperTitle.includes("P 1")) return "P1";
  if (upperTitle.includes("P2") || upperTitle.includes("P 2")) return "P2";
  if (upperTitle.includes("P3") || upperTitle.includes("P 3")) return "P3";
  if (upperTitle.includes("F2") || upperTitle.includes("F 2")) return "F2";
  if (upperTitle.includes("F3") || upperTitle.includes("F 3")) return "F3";
  
  // Check for subject keywords as fallback
  if (upperTitle.includes("ECONOMICS") || upperTitle.includes("MICROECONOMICS") || upperTitle.includes("MACROECONOMICS")) return "BA1";
  if (upperTitle.includes("COST ACCOUNTING") || upperTitle.includes("FUNDAMENTALS OF MANAGEMENT ACCOUNTING")) return "BA2";
  if (upperTitle.includes("FINANCIAL STATEMENTS") || upperTitle.includes("FUNDAMENTALS OF FINANCIAL ACCOUNTING")) return "BA3";
  if (upperTitle.includes("ETHICS") || upperTitle.includes("FUNDAMENTALS OF ETHICS")) return "BA4";
  
  // Default to BA1 if no match
  return "BA1";
};

const ExamMode = () => {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { quiz, questions, isLoading, refetchQuestions } = useQuizWithQuestions(quizId || "");
  const submitQuiz = useSubmitQuiz();

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, Answer>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set());
  const [showResults, setShowResults] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showNavigator, setShowNavigator] = useState(false);
  const [showFormulaSheet, setShowFormulaSheet] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [showTimeUpDialog, setShowTimeUpDialog] = useState(false);
  const [focusViolations, setFocusViolations] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const examContainerRef = useRef<HTMLDivElement>(null);

  // Default exam duration: 2 minutes per question, minimum 5 minutes
  const examDuration = Math.max(5, (questions?.length || 0) * 2);

  // Anti-cheat: Request fullscreen on mount
  useEffect(() => {
    const requestFullscreen = async () => {
      try {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } catch {
        // User may deny fullscreen
      }
    };
    requestFullscreen();

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Anti-cheat: Disable right-click and text selection
  useEffect(() => {
    const preventContext = (e: MouseEvent) => { e.preventDefault(); };
    const preventCopy = (e: ClipboardEvent) => { e.preventDefault(); };
    const preventSelect = (e: Event) => { e.preventDefault(); };

    document.addEventListener("contextmenu", preventContext);
    document.addEventListener("copy", preventCopy);
    document.addEventListener("cut", preventCopy);
    document.addEventListener("selectstart", preventSelect);

    return () => {
      document.removeEventListener("contextmenu", preventContext);
      document.removeEventListener("copy", preventCopy);
      document.removeEventListener("cut", preventCopy);
      document.removeEventListener("selectstart", preventSelect);
    };
  }, []);

  const handleFocusViolation = useCallback((count: number) => {
    setFocusViolations(count);
  }, []);

  const handleTimeUp = useCallback(() => {
    setShowTimeUpDialog(true);
  }, []);

  const handleForceSubmit = async () => {
    setShowTimeUpDialog(false);
    await handleSubmit();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!quiz || questions.length === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center max-w-md">
          <h2 className="text-xl font-bold text-foreground mb-2">Quiz Not Found</h2>
          <p className="text-muted-foreground mb-4">
            This quiz doesn't exist or has no questions.
          </p>
          <Button onClick={() => navigate("/dashboard")}>
            Go to Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  const question = questions[currentQuestion];
  const answeredQuestions = new Set(Object.keys(selectedAnswers).map(Number));
  const unansweredCount = questions.length - answeredQuestions.size;
  const flaggedCount = flaggedQuestions.size;

  const calculateScore = () => {
    let correct = 0;
    questions.forEach((q, index) => {
      if (isAnswerCorrect(q, selectedAnswers[index])) {
        correct++;
      }
    });
    return correct;
  };

  const handleAnswerChange = (answer: Answer) => {
    if (submitted) return;
    // An emptied answer (nothing ticked, a blank number) counts as unanswered.
    setSelectedAnswers((prev) => withAnswer(prev, currentQuestion, answer));
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion((prev) => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion((prev) => prev - 1);
    }
  };

  const handleToggleFlag = () => {
    setFlaggedQuestions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(currentQuestion)) {
        newSet.delete(currentQuestion);
      } else {
        newSet.add(currentQuestion);
      }
      return newSet;
    });
  };

  const handleSubmit = async () => {
    if (!user) {
      toast.error("Please sign in to save your results");
      navigate("/auth");
      return;
    }

    const score = calculateScore();
    setSubmitted(true);
    setShowResults(true);
    setShowSubmitDialog(false);

    try {
      await submitQuiz.mutateAsync({
        quizId: quiz.id,
        answers: selectedAnswers,
        focusViolations,
      });
      await refetchQuestions();
      toast.success("Exam completed! Your score has been saved.");
    } catch (error) {
      toast.error("Failed to save score, but you can see your results.");
    }
  };

  const handleRetry = () => {
    setSelectedAnswers({});
    setFlaggedQuestions(new Set());
    setCurrentQuestion(0);
    setShowResults(false);
    setSubmitted(false);
  };

  const score = calculateScore();
  const percentage = Math.round((score / questions.length) * 100);

  if (showResults) {
    return (
      <div className="min-h-screen bg-background">
        {/* Results Header */}
        <div className="border-b border-border bg-card py-10 text-center">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
            Exam complete
          </h1>
          <p className="text-muted-foreground">{quiz.title}</p>
        </div>

        <div className="container mx-auto px-4 py-12 max-w-4xl">
          {/* Score Card */}
          <Card className="p-8 text-center mb-8">
            <ScoreRing
              score={score}
              maxScore={questions.length}
              quizType={quiz.quiz_type}
              courseSlug={(quiz as { courses?: { slug?: string | null } | null }).courses?.slug}
            />
            <h2 className="text-2xl font-bold text-foreground mb-2">
              You scored {score} out of {questions.length}
            </h2>
            <PassStatus
              score={score}
              maxScore={questions.length}
              quizType={quiz.quiz_type}
              courseSlug={(quiz as { courses?: { slug?: string | null } | null }).courses?.slug}
            />
            <p className="text-muted-foreground mb-6">
              {score === questions.length
                ? "Every answer was correct. The explanations are below if you want to check your reasoning."
                : `Review the ${questions.length - score} ${questions.length - score === 1 ? "question" : "questions"} you missed below; each one shows the correct answer and why.`}
            </p>
              <ResultSaveStatus status={submitQuiz.status} />
            <div className="flex gap-4 justify-center">
              <Button variant="outline" onClick={handleRetry} className="gap-2">
                <RotateCcw className="w-4 h-4" />
                Retry exam
              </Button>
              <Button onClick={() => navigate("/dashboard")} className="gap-2">
                <Home className="w-4 h-4" />
                Back to dashboard
              </Button>
            </div>
          </Card>

          {/* Review Section */}
          <h3 className="text-xl font-semibold text-foreground mb-4">Review your answers</h3>
          <div className="space-y-4">
            {questions.map((q, index) => {
              const userAnswer = selectedAnswers[index];
              const correct = isAnswerCorrect(q, userAnswer);
              const wasFlagged = flaggedQuestions.has(index);

              return (
                <Card key={q.id} className="p-6">
                  <div className="flex items-start gap-3 mb-4">
                    {correct ? (
                      <CheckCircle className="w-6 h-6 text-accent flex-shrink-0" />
                    ) : (
                      <XCircle className="w-6 h-6 text-destructive flex-shrink-0" />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground">
                          {index + 1}. {q.question}
                        </p>
                        {wasFlagged && (
                          <Flag className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="ml-9">
                    <QuestionRenderer
                      question={q}
                      answer={userAnswer}
                      onAnswerChange={() => {}}
                      showResult={true}
                      isCorrect={correct}
                      disabled={true}
                    />
                    {q.explanation && (
                      <p className="text-sm text-muted-foreground mt-4 p-3 bg-secondary/30 rounded-lg">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Exam Header */}
      <header className="sticky top-0 z-50 bg-card border-b border-border shadow-sm">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 min-h-16 py-2">
            {/* Left - Quiz Info */}
            <div className="flex min-w-0 flex-1 basis-40 items-center gap-4">
              <div className="min-w-0">
                <h1 className="font-semibold leading-snug text-foreground break-words">
                  {quiz.title}
                </h1>
                <p className="text-xs text-muted-foreground">
                  CIMA Exam Mode
                </p>
              </div>
            </div>

            {/* Center - Timer */}
            <ExamTimer
              initialMinutes={examDuration}
              onTimeUp={handleTimeUp}
              isPaused={submitted}
            />

            {/* Right - Tools */}
            <div className="flex items-center gap-2">
              <FocusMonitor isActive={!submitted} onViolation={handleFocusViolation} />
              {!isFullscreen && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => document.documentElement.requestFullscreen().catch(() => {})}
                  className="gap-2"
                >
                  <Maximize className="w-4 h-4" />
                </Button>
              )}
              <Button
                variant={showFormulaSheet ? "default" : "outline"}
                size="sm"
                onClick={() => setShowFormulaSheet(!showFormulaSheet)}
                className="gap-2"
              >
                <BookOpen className="w-4 h-4" />
                <span className="hidden sm:inline">Formulae</span>
              </Button>
              <Button
                variant={showCalculator ? "default" : "outline"}
                size="sm"
                onClick={() => setShowCalculator(!showCalculator)}
                className="gap-2"
              >
                <Calculator className="w-4 h-4" />
                <span className="hidden sm:inline">Calculator</span>
              </Button>
              <Button
                variant={showNavigator ? "default" : "outline"}
                size="sm"
                onClick={() => setShowNavigator(!showNavigator)}
                className="gap-2"
              >
                <List className="w-4 h-4" />
                <span className="hidden sm:inline">Navigator</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Question Area */}
        <div className="flex-1 p-6 lg:p-8">
          <div className="max-w-3xl mx-auto">
            {/* Question Header */}
            <div className="flex items-center justify-between mb-6">
              <span className="text-sm text-muted-foreground">
                Question {currentQuestion + 1} of {questions.length}
              </span>
              <Button
                variant={flaggedQuestions.has(currentQuestion) ? "default" : "outline"}
                size="sm"
                onClick={handleToggleFlag}
                className={cn(
                  "gap-2",
                  flaggedQuestions.has(currentQuestion) && "bg-yellow-500 hover:bg-yellow-600"
                )}
              >
                <Flag
                  className={cn(
                    "w-4 h-4",
                    flaggedQuestions.has(currentQuestion) && "fill-current"
                  )}
                />
                {flaggedQuestions.has(currentQuestion) ? "Flagged" : "Flag for Review"}
              </Button>
            </div>

            {/* Question Card */}
            <Card className="p-8 mb-8">
              <div className="flex items-start justify-between mb-2">
                <h2 className="text-xl font-semibold text-foreground">
                  {question.question}
                </h2>
              </div>
              <div className="mb-6" />

              <QuestionRenderer
                question={question}
                answer={selectedAnswers[currentQuestion] ?? null}
                onAnswerChange={handleAnswerChange}
                showResult={false}
                disabled={submitted}
              />
            </Card>

            {/* Navigation */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={handlePrevious}
                disabled={currentQuestion === 0}
                className="gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Previous
              </Button>

              <div className="flex gap-2">
                {currentQuestion === questions.length - 1 ? (
                  <Button
                    onClick={() => setShowSubmitDialog(true)}
                    className="gap-2"
                  >
                    Submit Exam
                    <CheckCircle className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button onClick={handleNext} className="gap-2">
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Side Panel - Navigator */}
        {showNavigator && (
          <aside className="w-80 border-l border-border bg-card p-6 hidden lg:block">
            <QuestionNavigator
              totalQuestions={questions.length}
              currentQuestion={currentQuestion}
              answeredQuestions={answeredQuestions}
              flaggedQuestions={flaggedQuestions}
              onNavigate={setCurrentQuestion}
            />

            <div className="mt-6 pt-6 border-t border-border">
              <Button
                onClick={() => setShowSubmitDialog(true)}
                className="w-full gap-2"
              >
                Submit Exam
                <CheckCircle className="w-4 h-4" />
              </Button>
            </div>
          </aside>
        )}
      </div>

      {/* Calculator - now self-positioned and draggable */}
      {showCalculator && (
        <ExamCalculator onClose={() => setShowCalculator(false)} />
      )}

      {/* Formula Sheet */}
      {showFormulaSheet && (
        <FormulaSheet 
          examLevel={detectExamLevel(quiz?.title || "")} 
          onClose={() => setShowFormulaSheet(false)} 
        />
      )}

      {/* Submit Confirmation Dialog */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Exam?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>Are you sure you want to submit your exam?</p>
              {unansweredCount > 0 && (
                <p className="flex items-center gap-2 text-yellow-600">
                  <AlertCircle className="w-4 h-4" />
                  You have {unansweredCount} unanswered question(s).
                </p>
              )}
              {flaggedCount > 0 && (
                <p className="flex items-center gap-2 text-yellow-600">
                  <Flag className="w-4 h-4" />
                  You have {flaggedCount} flagged question(s) for review.
                </p>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continue Exam</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmit}>
              Submit Exam
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Time Up Dialog */}
      <AlertDialog open={showTimeUpDialog} onOpenChange={setShowTimeUpDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="w-5 h-5" />
              Time's Up!
            </AlertDialogTitle>
            <AlertDialogDescription>
              Your exam time has expired. Your answers will now be submitted automatically.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={handleForceSubmit}>
              View Results
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Room for the cookie banner, so it never covers the end of the page. */}
      <div aria-hidden="true" className="cookie-banner-spacer shrink-0" />
    </div>
  );
};

export default ExamMode;
