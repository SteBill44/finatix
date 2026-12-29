import QuestionRenderer, { type Answer, type Question } from "@/components/quiz/QuestionRenderer";

interface Props {
  question: Pick<
    Question,
    "id" | "question" | "question_type" | "options" | "image_url" | "hotspot_regions" | "drag_items" | "drag_targets"
  >;
  answer: Answer | null;
  onAnswerChange: (answer: Answer) => void;
  disabled?: boolean;
}

/**
 * One practice question: its wording, then the way to answer it. The correct
 * answer is never sent to the browser before an answer is recorded, so the
 * options are never marked right or wrong here.
 */
const PracticeQuestionCard = ({ question, answer, onAnswerChange, disabled = false }: Props) => (
  <div>
    <h2 className="mb-6 whitespace-pre-line break-words text-xl font-bold leading-snug text-foreground md:text-2xl">
      {question.question}
    </h2>
    <QuestionRenderer
      question={{
        ...question,
        options: question.options || [],
        correct_answer: undefined,
        correct_answers: undefined,
        number_answer: undefined,
        number_tolerance: undefined,
        explanation: undefined,
      }}
      answer={answer}
      onAnswerChange={onAnswerChange}
      showResult={false}
      disabled={disabled}
      // An ordering question can be submitted as it stands.
      commitInitialOrder
    />
  </div>
);

export default PracticeQuestionCard;
