import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { authenticate, isAuthFailure } from "../_shared/auth.ts";
import { enforceRateLimit } from "../_shared/rate-limit.ts";
import { errorResponse, jsonResponse } from "../_shared/response.ts";
import { isAnswerCorrect, type GradableQuestion } from "../_shared/grading.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return corsResponse(req);
  }

  try {
    const auth = await authenticate(req, corsHeaders);
    if (isAuthFailure(auth)) return auth.response;
    const { user, adminClient } = auth;

    // Service role is required: EXECUTE on check_rate_limit is revoked from authenticated.
    const limited = await enforceRateLimit(adminClient, corsHeaders, {
      userId: user.id,
      actionType: "practice_answer",
      maxPerMinute: 60,
      maxPerHour: 300,
    });
    if (limited) return limited;

    let body: { questionId?: unknown; answer?: unknown; timeTakenSeconds?: unknown };
    try {
      body = await req.json();
    } catch {
      return errorResponse("Invalid JSON body", 400, corsHeaders);
    }

    const { questionId, answer, timeTakenSeconds } = body;
    if (!questionId || typeof questionId !== "string" || !UUID_PATTERN.test(questionId)) {
      return errorResponse("questionId is required", 400, corsHeaders);
    }

    const parsedTimeTaken =
      typeof timeTakenSeconds === "number" && Number.isFinite(timeTakenSeconds) && timeTakenSeconds >= 0
        ? Math.floor(timeTakenSeconds)
        : null;

    const { data: question, error: qError } = await adminClient
      .from("quiz_questions")
      .select(
        "id, quiz_id, syllabus_area_index, correct_answer, correct_answers, question_type, number_answer, number_tolerance, hotspot_regions, drag_items, drag_targets",
      )
      .eq("id", questionId)
      .single();

    if (qError || !question) {
      return errorResponse("Question not found", 404, corsHeaders);
    }

    const { data: quiz } = await adminClient
      .from("quizzes")
      .select("course_id")
      .eq("id", question.quiz_id)
      .maybeSingle();

    if (!quiz?.course_id) {
      return errorResponse("Question not found", 404, corsHeaders);
    }

    const { data: hasAccess } = await adminClient.rpc("has_course_access", {
      _user_id: user.id,
      _course_id: quiz.course_id,
    });
    if (!hasAccess) {
      return errorResponse("Question not found", 404, corsHeaders);
    }

    const isCorrect = isAnswerCorrect(question as unknown as GradableQuestion, answer);

    const { error: attemptError } = await adminClient.from("user_question_attempts").insert({
      user_id: user.id,
      question_id: question.id,
      course_id: quiz.course_id,
      syllabus_area_index: question.syllabus_area_index,
      is_correct: isCorrect,
      time_taken_seconds: parsedTimeTaken,
    });

    if (attemptError) {
      console.error("Practice attempt insert error:", attemptError.message);
      return errorResponse("Could not record practice attempt", 500, corsHeaders);
    }

    if (question.syllabus_area_index !== null && question.syllabus_area_index !== undefined) {
      const { data: syllabus } = await adminClient
        .from("course_syllabuses")
        .select("syllabus_areas")
        .eq("course_id", quiz.course_id)
        .maybeSingle();

      const areas = (syllabus?.syllabus_areas as Array<{ title: string }>) || [];
      const areaTitle =
        areas[question.syllabus_area_index]?.title || `Area ${question.syllabus_area_index + 1}`;

      const { error: masteryError } = await adminClient.rpc("update_syllabus_mastery", {
        p_user_id: user.id,
        p_course_id: quiz.course_id,
        p_syllabus_area_index: question.syllabus_area_index,
        p_syllabus_area_title: areaTitle,
        p_is_correct: isCorrect,
      });

      if (masteryError) {
        console.error("Syllabus mastery update error:", masteryError.message);
        return errorResponse("Could not update syllabus mastery", 500, corsHeaders);
      }
    }

    // SECURITY: Never return the correct answer or explanation in the response.
    return jsonResponse({ isCorrect }, 200, corsHeaders);
  } catch (_error) {
    return errorResponse("An unexpected error occurred", 500, corsHeaders);
  }
});
