import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { authenticate, isAuthFailure } from "../_shared/auth.ts";
import { enforceRateLimit } from "../_shared/rate-limit.ts";
import { errorResponse, jsonResponse } from "../_shared/response.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

import { isAnswerCorrect, type GradableQuestion } from "../_shared/grading.ts";
import {
  buildAttemptRow,
  buildSubmissionDetailsArgs,
  passOutcome,
  percentage,
  wasAnswered,
} from "./attempt.ts";

interface QuizAnswer {
  questionIndex: number;
  answer: unknown;
}

interface QuestionResult {
  questionId: string;
  syllabusAreaIndex: number | null;
  isCorrect: boolean;
  wasAnswered: boolean;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return corsResponse(req);
  }

  if (req.method !== "POST") {
    return errorResponse("Method not allowed", 405, corsHeaders, { Allow: "POST, OPTIONS" });
  }

  try {
    // Original behaviour: missing auth → 401 with message "No authorization header",
    // invalid token → 401 with message "Unauthorized". Preserve both.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return errorResponse("No authorization header", 401, corsHeaders);
    }

    const auth = await authenticate(req, corsHeaders, { invalidTokenMessage: "Unauthorized" });
    if (isAuthFailure(auth)) return auth.response;
    const { user, adminClient: supabaseAdmin } = auth;

    const limited = await enforceRateLimit(supabaseAdmin, corsHeaders, {
      userId: user.id,
      actionType: "submit_quiz",
      maxPerMinute: 10,
      maxPerHour: 60,
    });
    if (limited) return limited;

    let body: Record<string, unknown> | null = null;
    try {
      body = await req.json();
    } catch {
      body = null;
    }
    if (!body || typeof body !== "object") {
      return errorResponse("Missing quizId or answers", 400, corsHeaders);
    }
    const { quizId, timeTakenSeconds, focusViolations } = body;
    const answers = body.answers as Record<number, unknown> | null | undefined;

    if (!quizId || typeof quizId !== "string" || !UUID_PATTERN.test(quizId) || answers == null) {
      return errorResponse("Missing quizId or answers", 400, corsHeaders);
    }
    if (typeof answers !== "object") {
      return errorResponse("Missing quizId or answers", 400, corsHeaders);
    }

    // Get quiz details
    const { data: quiz, error: quizError } = await supabaseAdmin
      .from("quizzes")
      .select("id, course_id, quiz_type")
      .eq("id", quizId)
      .single();

    if (quizError || !quiz) {
      return errorResponse("Quiz not found", 400, corsHeaders);
    }

    // The course decides which mock pass mark applies (case study or objective test).
    const { data: course, error: courseError } = await supabaseAdmin
      .from("courses")
      .select("slug")
      .eq("id", quiz.course_id)
      .maybeSingle();

    if (courseError || !course) {
      console.error("Course fetch error:", courseError);
      return errorResponse("Could not load the course for this quiz", 500, corsHeaders);
    }

    // Material requires both an enrollment and a current right to the course.
    const { data: hasAccess, error: accessError } = await supabaseAdmin.rpc("has_course_access", {
      _user_id: user.id,
      _course_id: quiz.course_id,
    });

    if (accessError || !hasAccess) {
      return errorResponse("You must be enrolled in this course to take this quiz", 400, corsHeaders);
    }

    // Fetch questions server-side (correct answers never sent to client)
    const { data: questions, error: questionsError } = await supabaseAdmin
      .from("quiz_questions")
      .select("id, correct_answer, correct_answers, number_answer, number_tolerance, question_type, order_index, syllabus_area_index, hotspot_regions, drag_items, drag_targets")
      .eq("quiz_id", quizId)
      .order("order_index");

    if (questionsError || !questions) {
      console.error("Questions fetch error:", questionsError);
      return errorResponse("Failed to fetch quiz questions", 500, corsHeaders);
    }
    if (questions.length === 0) {
      // Nothing to mark: do not save an empty attempt (it would also count for the streak).
      return errorResponse("This quiz has no questions yet", 400, corsHeaders);
    }

    // Calculate score — server-side only
    let score = 0;
    const maxScore = questions.length;
    const questionResults: QuestionResult[] = [];

    questions.forEach((question, index) => {
      const userAnswer = (answers as Record<number, unknown>)[index];
      // A blank answer scores nothing, exactly as before, but is recorded as
      // unanswered so it does not count as a wrong answer for mastery.
      const answered = wasAnswered(userAnswer);
      const isCorrect = answered && isAnswerCorrect(question as unknown as GradableQuestion, userAnswer);
      if (isCorrect) score++;
      questionResults.push({
        questionId: question.id,
        syllabusAreaIndex: question.syllabus_area_index,
        isCorrect,
        wasAnswered: answered,
      });
    });

    // Pass/fail is derived from the score; it is not a stored column. The quiz
    // type and course come from the database, never from the request.
    const outcome = passOutcome(score, maxScore, quiz.quiz_type, course.slug);
    const passed = outcome.passed;

    // Record the attempt. The database trigger on quiz_attempts advances the streak.
    const { data: attempt, error: insertError } = await supabaseAdmin
      .from("quiz_attempts")
      .insert(
        buildAttemptRow({
          userId: user.id,
          courseId: quiz.course_id,
          quizId: quiz.id,
          score,
          maxScore,
          timeTakenSeconds,
          focusViolations,
        }),
      )
      .select("id")
      .single();

    if (insertError || !attempt) {
      console.error("Quiz attempt insert error:", insertError);
      return errorResponse("Failed to record quiz attempt", 500, corsHeaders);
    }

    // From here on the attempt is saved. Failures in the supporting statistics
    // are logged and reported, but never turn a saved attempt into an error.
    const statsErrors: string[] = [];

    // Per-question answers, question statistics and syllabus and lesson
    // mastery are saved together: either all of it is recorded or none of it.
    const { error: detailsError } = await supabaseAdmin.rpc(
      "record_quiz_submission_details",
      buildSubmissionDetailsArgs(user.id, quiz.course_id, quiz.id, questionResults, timeTakenSeconds),
    );

    if (detailsError) {
      console.error("Quiz submission details error:", detailsError);
      statsErrors.push("submission_details");
    }

    console.log(`Quiz submitted: ${score}/${maxScore} (${passed ? "PASS" : "FAIL"}, ${outcome.passRule})`);

    return jsonResponse(
      {
        success: true,
        score,
        maxScore,
        percentage: percentage(score, maxScore),
        passed,
        passingScorePct: outcome.passingScorePct,
        passMarkLabel: outcome.passMarkLabel,
        passRule: outcome.passRule,
        attemptId: attempt.id,
        statsSaved: statsErrors.length === 0,
        questionResults: questionResults.map((r, i) => ({
          index: i,
          isCorrect: r.isCorrect,
          wasAnswered: r.wasAnswered,
        })),
      },
      200,
      corsHeaders
    );
  } catch (error: unknown) {
    console.error("Submit quiz error:", error instanceof Error ? error.name : "unknown");
    return errorResponse("Could not submit quiz", 500, corsHeaders);
  }
});
