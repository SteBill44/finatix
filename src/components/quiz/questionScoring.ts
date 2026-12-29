import type { Answer, Question } from "@/components/quiz/QuestionRenderer";
import { isMatchingQuestion } from "@/lib/questionAnswers";

// Marks an answer on screen once the answers have been revealed. The saved
// score always comes from the server (supabase/functions/_shared/grading.ts);
// this follows the same rules so the review agrees with it.
export const isAnswerCorrect = (question: Question, answer: Answer | null): boolean => {
  if (answer === null || answer === undefined) return false;

  switch (question.question_type) {
    case 'multiple_choice':
      return answer === question.correct_answer;

    case 'multiple_response': {
      const correctAnswers = question.correct_answers || [];
      const selectedAnswers = answer as number[];
      if (!Array.isArray(selectedAnswers) || correctAnswers.length === 0) return false;
      if (selectedAnswers.length !== correctAnswers.length) return false;
      return correctAnswers.every((a) => selectedAnswers.includes(a)) &&
             selectedAnswers.every((a) => correctAnswers.includes(a));
    }

    case 'number_entry': {
      if (question.number_answer === null || question.number_answer === undefined) return false;
      const numAnswer = Number(String(answer).trim().replace(/,/g, ""));
      if (String(answer).trim() === "" || !Number.isFinite(numAnswer)) return false;
      const tolerance = Math.abs(question.number_tolerance || 0);
      return Math.abs(numAnswer - question.number_answer) <= tolerance + 1e-9;
    }

    case 'hotspot': {
      const regions = question.hotspot_regions || [];
      const selectedRegion = regions.find((r) => r.id === answer);
      return selectedRegion?.isCorrect || false;
    }

    case 'drag_drop': {
      const dragItems = question.drag_items || [];
      if (dragItems.length === 0) return false;

      if (isMatchingQuestion(question)) {
        if (typeof answer !== "object" || Array.isArray(answer)) return false;
        const map = answer as Record<string, string>;
        const matchable = dragItems.filter((item) => item.matchTarget !== null && item.matchTarget !== undefined);
        if (matchable.length === 0 || Object.keys(map).length !== matchable.length) return false;
        return matchable.every((item) => map[item.id] === item.matchTarget);
      }

      const orderedIds = answer as string[];
      if (!Array.isArray(orderedIds) || orderedIds.length !== dragItems.length) return false;
      return dragItems.every((item) => {
        if (item.correctPosition === null || item.correctPosition === undefined) return false;
        return orderedIds.indexOf(item.id) === item.correctPosition;
      });
    }

    default:
      return answer === question.correct_answer;
  }
};
