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

    let body: { questionId?: unknown; answer?: unknown };
    try {
      body = await req.json();
    } catch {
      return errorResponse("Invalid JSON body", 400, corsHeaders);
    }

    const { questionId, answer } = body;
    if (!questionId || typeof questionId !== "string" || !UUID_PATTERN.test(questionId)) {
      return errorResponse("questionId is required", 400, corsHeaders);
    }

    const { data: question, error: qError } = await adminClient
      .from("quiz_questions")
      .select(
        "id, quiz_id, syllabus_area_index, correct_answer, correct_answers, question_type, number_answer, number_tolerance, hotspot_regions, drag_items, drag_targets",
      )
      .eq("id", questionId)
      .is("deleted_at", null)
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

    // SECURITY: Never return the correct answer or explanation in the response.
    return jsonResponse({ isCorrect }, 200, corsHeaders);
  } catch (_error) {
    return errorResponse("An unexpected error occurred", 500, corsHeaders);
  }
});
