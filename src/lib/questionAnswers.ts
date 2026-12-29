import type { Answer, DragItem, Question } from "@/components/quiz/QuestionRenderer";

/**
 * What counts as an answer for each question type, shared by Practice, Quiz,
 * Mock Exam and Exam Mode so every screen enables Submit on the same rule.
 * The server grades with supabase/functions/_shared/grading.ts.
 */

type QuestionShape = Pick<Question, "question_type" | "drag_items" | "drag_targets">;

/** A drag-and-drop question with targets is a matching question; without, an ordering one. */
export function isMatchingQuestion(question: QuestionShape): boolean {
  return question.question_type === "drag_drop" && (question.drag_targets?.length ?? 0) > 0;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** False for nothing at all: null, a blank string, no ticked options, no matches. */
export function hasAnswer(answer: Answer | null | undefined): boolean {
  if (answer === null || answer === undefined) return false;
  if (typeof answer === "string") return answer.trim() !== "";
  if (Array.isArray(answer)) return answer.length > 0;
  if (isRecord(answer)) return Object.keys(answer).length > 0;
  return true;
}

/** True when the answer is complete enough to submit for marking. */
export function isAnswerReady(question: QuestionShape, answer: Answer | null | undefined): boolean {
  if (!hasAnswer(answer)) return false;

  switch (question.question_type) {
    case "multiple_response":
      return Array.isArray(answer) && answer.length >= 1;

    case "number_entry": {
      if (typeof answer !== "string") return false;
      const cleaned = answer.trim().replace(/,/g, "");
      return cleaned !== "" && Number.isFinite(Number(cleaned));
    }

    case "hotspot":
      return typeof answer === "string" && answer.trim() !== "";

    case "drag_drop": {
      const items = question.drag_items ?? [];
      if (items.length === 0) return false;
      if (isMatchingQuestion(question)) {
        if (!isRecord(answer)) return false;
        return items.every((item) => typeof answer[item.id] === "string" && answer[item.id] !== "");
      }
      return (
        Array.isArray(answer) &&
        answer.length === items.length &&
        new Set(answer as string[]).size === items.length
      );
    }

    case "multiple_choice":
    default:
      return typeof answer === "number" && Number.isInteger(answer) && answer >= 0;
  }
}

/** A short instruction for the types that need one; null for the rest. */
export function questionTypeHint(question: QuestionShape): string | null {
  switch (question.question_type) {
    case "multiple_response":
      return "Select all that apply";
    case "drag_drop":
      return isMatchingQuestion(question) ? "Match each item" : "Arrange in order";
    default:
      return null;
  }
}

/** Stores an answer by question number, removing the entry when the answer is emptied. */
export function withAnswer<T extends Answer>(
  answers: Record<number, T>,
  index: number,
  answer: T,
): Record<number, T> {
  const next = { ...answers };
  if (hasAnswer(answer)) next[index] = answer;
  else delete next[index];
  return next;
}

/**
 * The order an ordering question starts in. Items that arrive with their
 * answer positions (a retry after the answers were revealed) are shuffled
 * here and never start in the correct order; items that arrive without them
 * were already shuffled by the server and are left as they are.
 */
export function initialDragOrder<T extends Pick<DragItem, "id" | "correctPosition">>(
  items: T[],
  random: () => number = Math.random,
): T[] {
  const list = [...items];
  const knowsAnswer = list.length >= 2 && list.every((item) => typeof item.correctPosition === "number");
  if (!knowsAnswer) return list;

  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  const inCorrectOrder = list.every((item, index) => item.correctPosition === index);
  if (inCorrectOrder) list.push(list.shift() as T);
  return list;
}
