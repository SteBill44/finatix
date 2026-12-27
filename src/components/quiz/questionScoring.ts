import type { Answer, Question } from "@/components/quiz/QuestionRenderer";

// Helper function to check if an answer is correct
export const isAnswerCorrect = (question: Question, answer: Answer | null): boolean => {
  if (answer === null || answer === undefined) return false;

  switch (question.question_type) {
    case 'multiple_choice':
      return answer === question.correct_answer;

    case 'multiple_response': {
      const correctAnswers = question.correct_answers || [];
      const selectedAnswers = answer as number[];
      if (selectedAnswers.length !== correctAnswers.length) return false;
      return correctAnswers.every((a) => selectedAnswers.includes(a)) &&
             selectedAnswers.every((a) => correctAnswers.includes(a));
    }

    case 'number_entry': {
      const numAnswer = parseFloat(answer as string);
      if (isNaN(numAnswer)) return false;
      const correctNum = question.number_answer || 0;
      const tolerance = question.number_tolerance || 0;
      return Math.abs(numAnswer - correctNum) <= tolerance;
    }

    case 'hotspot': {
      const regions = question.hotspot_regions || [];
      const selectedRegion = regions.find((r) => r.id === answer);
      return selectedRegion?.isCorrect || false;
    }

    case 'drag_drop': {
      const dragItems = question.drag_items || [];
      const orderedIds = answer as string[];
      if (!Array.isArray(orderedIds)) return false;
      return dragItems.every((item, index) => {
        const answerIndex = orderedIds.indexOf(item.id);
        return item.correctPosition === answerIndex;
      });
    }

    default:
      return answer === question.correct_answer;
  }
};
