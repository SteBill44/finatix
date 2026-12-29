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
        "id, quiz_id, syllabus_area_index, explanation, source_topic, correct_answer, correct_answers, question_type, number_answer, number_tolerance, hotspot_regions, drag_items, drag_targets",
      )
      .eq("id", questionId)
      .single();

    if (qError || !question) {
      return errorResponse("Question not found", 404, corsHeaders);
    }

    const { data: quiz } = await adminClient
      .from("quizzes")
      .select("course_id, lesson_id")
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

    // The answer, the question statistics and the syllabus and lesson
    // mastery are saved together: either all of it is recorded or none of it.
    const { error: recordError } = await adminClient.rpc("record_practice_answer", {
      p_user_id: user.id,
      p_course_id: quiz.course_id,
      p_question_id: question.id,
      p_syllabus_area_index: question.syllabus_area_index,
      p_lesson_id: quiz.lesson_id,
      p_is_correct: isCorrect,
      p_time_taken_seconds: parsedTimeTaken,
      p_area_title: null,
    });

    if (recordError) {
      console.error("Practice answer record error:", recordError.message);
      // SECURITY: nothing about the answer is returned when it was not recorded.
      return errorResponse("Could not record practice attempt", 500, corsHeaders);
    }

    // From here on the answer is recorded, so the explanation may be shown.
    let lesson: { id: string; title: string; isDirect: boolean } | null = null;
    const { data: lessonRows, error: lessonError } = await adminClient.rpc("get_practice_question_lesson", {
      p_question_id: question.id,
    });
    if (lessonError) {
      // A missing lesson link never turns a recorded answer into an error.
      console.error("Practice lesson lookup error:", lessonError.message);
    } else {
      const row = Array.isArray(lessonRows) ? lessonRows[0] : lessonRows;
      if (row?.lesson_id) {
        lesson = { id: row.lesson_id, title: row.lesson_title ?? "", isDirect: row.is_direct === true };
      }
    }

    // Chapter notes are only offered when the question has no lesson to open.
    let chapterNotes: { title: string; path: string } | null = null;
    if (!lesson && !lessonError) {
      const { data: noteRows, error: notesError } = await adminClient.rpc("get_practice_question_notes", {
        p_question_id: question.id,
      });
      if (notesError) {
        console.error("Practice chapter notes lookup error:", notesError.message);
      } else {
        const note = Array.isArray(noteRows) ? noteRows[0] : noteRows;
        const path = typeof note?.storage_path === "string" ? note.storage_path.trim() : "";
        if (path) {
          // A storage object path in the private resources bucket, never a URL.
          chapterNotes = {
            title: typeof note?.chapter_title === "string" && note.chapter_title.trim() !== ""
              ? note.chapter_title.trim()
              : "Chapter notes",
            path,
          };
        }
      }
    }

    const explanation =
      typeof question.explanation === "string" && question.explanation.trim() !== ""
        ? question.explanation
        : null;

    // The textbook chapter the question came from, when it has one.
    const topic =
      typeof question.source_topic === "string" && question.source_topic.trim() !== ""
        ? question.source_topic.trim()
        : null;

    // SECURITY: the correct answer itself is never returned.
    return jsonResponse({ isCorrect, explanation, lesson, topic, chapterNotes }, 200, corsHeaders);
  } catch (_error) {
    return errorResponse("An unexpected error occurred", 500, corsHeaders);
  }
});
