import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import PracticeQuestionCard from "@/components/quiz/PracticeQuestionCard";
import QuestionRenderer, { type Answer, type Question } from "@/components/quiz/QuestionRenderer";
import ScoreRing from "@/components/quiz/ScoreRing";
import { ringFill } from "@/lib/quizStats";
import { isAnswerCorrect } from "@/components/quiz/questionScoring";
import CurrentCourseCard from "@/components/dashboard/CurrentCourseCard";
import {
  hasAnswer,
  initialDragOrder,
  isAnswerReady,
  isMatchingQuestion,
  questionTypeHint,
  withAnswer,
} from "@/lib/questionAnswers";
import {
  MIN_ANSWERS_FOR_PERCENT,
  MISSED_THIS_SESSION,
  masteryStatus,
  reviewNextItems,
  revisitItems,
} from "@/lib/practiceSession";
import {
  INTERACTIVE_TYPES,
  interactiveSlots,
  isInteractiveType,
  selectQuestions,
  type CandidateQuestion,
} from "@/lib/practicePlan";
import { isAnswerCorrect as serverGrade } from "../../supabase/functions/_shared/grading";

const progress = vi.hoisted(() => ({ isLoading: true, completedLessons: 0, totalLessons: 0, percentage: 0 }));
vi.mock("@/hooks/useStudentProgress", () => ({
  useCourseProgress: () => progress,
  useQuizAttempts: () => ({ data: [] }),
}));
vi.mock("@/hooks/useReadinessScore", () => ({ useReadinessScore: () => ({ data: undefined }) }));
vi.mock("@/hooks/useQuizzes", () => ({ useQuizzes: () => ({ data: [] }) }));
vi.mock("@/hooks/useLearnerQuizzes", () => ({ useLearnerQuizzes: (quizzes: unknown) => ({ quizzes: quizzes ?? [] }) }));

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const migration = read("drizzle/migrations/0011_practice_live_testing_fixes.sql");
const page = read("src/pages/PracticeMode.tsx");

const fnBody = (name: string) => {
  const start = migration.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  expect(start).toBeGreaterThanOrEqual(0);
  return migration.slice(start, migration.indexOf("$function$;", start));
};

const base = { id: "q1", options: [] as string[] };
const multipleChoice: Question = {
  ...base,
  question: "Which curve shifts when incomes rise?",
  question_type: "multiple_choice",
  options: ["Demand", "Supply", "Neither", "Both"],
};
const multipleResponse: Question = {
  ...base,
  id: "q2",
  question: "Which of these are fixed costs?",
  question_type: "multiple_response",
  options: ["Factory rent", "Direct materials", "Manager salaries"],
};
const ordering: Question = {
  ...base,
  id: "q3",
  question: "Put the stages of the trade cycle in order, starting with the peak.",
  question_type: "drag_drop",
  drag_items: [
    { id: "item_3", text: "Trough" },
    { id: "item_1", text: "Peak" },
    { id: "item_2", text: "Recession" },
  ],
};
const matching: Question = {
  ...base,
  id: "q4",
  question: "Match each cost to its behaviour.",
  question_type: "drag_drop",
  drag_items: [
    { id: "a", text: "Rent" },
    { id: "b", text: "Direct materials" },
  ],
  drag_targets: [
    { id: "t1", text: "Fixed cost" },
    { id: "t2", text: "Variable cost" },
  ],
};

afterEach(() => {
  cleanup();
  Object.assign(progress, { isLoading: true, completedLessons: 0, totalLessons: 0, percentage: 0 });
});

describe("practice question view", () => {
  it("shows the question text and the options for a multiple-choice question", () => {
    const onChange = vi.fn();
    render(<PracticeQuestionCard question={multipleChoice} answer={null} onAnswerChange={onChange} />);
    expect(screen.getByRole("heading", { name: multipleChoice.question })).toBeInTheDocument();
    const options = screen.getAllByRole("radio");
    expect(options.map((o) => o.textContent)).toEqual(["ADemand", "BSupply", "CNeither", "DBoth"]);
    fireEvent.click(options[1]);
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it("shows the question text, the hint and the options for a select-all-that-apply question", () => {
    const onChange = vi.fn();
    render(<PracticeQuestionCard question={multipleResponse} answer={[0]} onAnswerChange={onChange} />);
    expect(screen.getByRole("heading", { name: multipleResponse.question })).toBeInTheDocument();
    expect(screen.getByText("Select all that apply")).toBeInTheDocument();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes.map((b) => b.textContent)).toEqual(["Factory rent", "Direct materials", "Manager salaries"]);
    expect(boxes[0]).toHaveAttribute("aria-checked", "true");
    fireEvent.click(boxes[2]);
    expect(onChange).toHaveBeenLastCalledWith([0, 2]);
    fireEvent.click(boxes[0]);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("shows the question text, the hint and every item for an ordering question, ready to submit", () => {
    const onChange = vi.fn();
    render(<PracticeQuestionCard question={ordering} answer={null} onAnswerChange={onChange} />);
    expect(screen.getByRole("heading", { name: ordering.question })).toBeInTheDocument();
    expect(screen.getByText("Arrange in order")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["1.Trough", "2.Peak", "3.Recession"]);
    // The order on screen is reported straight away, so Submit works without a drag.
    expect(onChange).toHaveBeenCalledWith(["item_3", "item_1", "item_2"]);
  });

  it("reorders with the Move up and Move down buttons", () => {
    const onChange = vi.fn();
    render(
      <PracticeQuestionCard
        question={ordering}
        answer={["item_3", "item_1", "item_2"]}
        onAnswerChange={onChange}
      />,
    );
    expect(screen.getByRole("button", { name: "Move up: Trough" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move down: Recession" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Move up: Peak" }));
    expect(onChange).toHaveBeenLastCalledWith(["item_1", "item_3", "item_2"]);
    fireEvent.click(screen.getByRole("button", { name: "Move down: Peak" }));
    expect(onChange).toHaveBeenLastCalledWith(["item_3", "item_2", "item_1"]);
    expect(screen.getAllByRole("button", { name: /^Drag to reorder:/ })).toHaveLength(3);
  });

  it("shows every item with a list of matches for a matching question", () => {
    render(<PracticeQuestionCard question={matching} answer={{ a: "t1" }} onAnswerChange={() => {}} />);
    expect(screen.getByRole("heading", { name: matching.question })).toBeInTheDocument();
    expect(screen.getByText("Match each item")).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Rent")).toBeInTheDocument();
    expect(within(rows[0]).getByRole("combobox", { name: "Match for: Rent" })).toHaveTextContent("Fixed cost");
    expect(within(rows[1]).getByRole("combobox", { name: "Match for: Direct materials" })).toHaveTextContent(
      "Choose a match",
    );
  });

  it("never marks options right or wrong before the answer is recorded", () => {
    const { container } = render(
      <PracticeQuestionCard
        question={{ ...multipleChoice, correct_answer: 0 } as Question}
        answer={1}
        onAnswerChange={() => {}}
      />,
    );
    expect(container.innerHTML).not.toMatch(/green-500|red-500/);
  });

  it("is what the practice screen renders, above the answer controls", () => {
    expect(page).toContain("<PracticeQuestionCard");
    expect(page).not.toContain("<QuestionRenderer");
    expect(page).toContain("disabled={!canSubmit || submitAnswer.isPending}");
    expect(page).toContain("isAnswerReady(currentQuestion, selectedAnswer)");
  });
});

describe("when an answer can be submitted", () => {
  const ready = (q: Question, a: Answer | null) => isAnswerReady(q, a);

  it("multiple choice needs one option", () => {
    expect(ready(multipleChoice, null)).toBe(false);
    expect(ready(multipleChoice, 0)).toBe(true);
    expect(ready(multipleChoice, 3)).toBe(true);
  });

  it("select all that apply needs at least one option, not an empty list", () => {
    expect(ready(multipleResponse, [])).toBe(false);
    expect(ready(multipleResponse, [2])).toBe(true);
    expect(ready(multipleResponse, [0, 2])).toBe(true);
  });

  it("number entry needs a number, not blanks", () => {
    const q: Question = { ...base, question: "x", question_type: "number_entry" };
    expect(ready(q, "")).toBe(false);
    expect(ready(q, "   ")).toBe(false);
    expect(ready(q, "abc")).toBe(false);
    expect(ready(q, " 12.5 ")).toBe(true);
    expect(ready(q, "1,250")).toBe(true);
    expect(ready(q, "-3")).toBe(true);
  });

  it("hotspot needs a chosen area", () => {
    const q: Question = { ...base, question: "x", question_type: "hotspot" };
    expect(ready(q, "")).toBe(false);
    expect(ready(q, "region-2")).toBe(true);
  });

  it("ordering needs every item placed once; matching needs every item matched", () => {
    expect(ready(ordering, null)).toBe(false);
    expect(ready(ordering, ["item_1", "item_2"])).toBe(false);
    expect(ready(ordering, ["item_1", "item_1", "item_2"])).toBe(false);
    expect(ready(ordering, ["item_2", "item_3", "item_1"])).toBe(true);
    expect(isMatchingQuestion(ordering)).toBe(false);
    expect(isMatchingQuestion(matching)).toBe(true);
    expect(ready(matching, {})).toBe(false);
    expect(ready(matching, { a: "t1" })).toBe(false);
    expect(ready(matching, { a: "t1", b: "t2" })).toBe(true);
  });

  it("gives a hint only to the types that need one", () => {
    expect(questionTypeHint(multipleChoice)).toBeNull();
    expect(questionTypeHint(multipleResponse)).toBe("Select all that apply");
    expect(questionTypeHint(ordering)).toBe("Arrange in order");
    expect(questionTypeHint(matching)).toBe("Match each item");
  });

  it("treats an emptied answer as unanswered in quizzes and exams", () => {
    expect(hasAnswer([])).toBe(false);
    expect(hasAnswer("  ")).toBe(false);
    expect(hasAnswer({})).toBe(false);
    expect(hasAnswer(0)).toBe(true);
    expect(withAnswer({ 0: 1 } as Record<number, Answer>, 1, [2])).toEqual({ 0: 1, 1: [2] });
    expect(withAnswer({ 0: 1, 1: [2] } as Record<number, Answer>, 1, [])).toEqual({ 0: 1 });
    expect(withAnswer({ 0: "5" } as Record<number, Answer>, 0, "")).toEqual({});
    for (const file of ["src/pages/Quiz.tsx", "src/pages/ExamMode.tsx", "src/pages/MockExam.tsx"]) {
      expect(read(file)).toContain("withAnswer(prev, currentQuestion, answer)");
      expect(read(file)).toContain("<QuestionRenderer");
    }
  });

  it("every screen and both server functions go through the one renderer and the one grader", () => {
    expect(read("supabase/functions/submit-quiz/index.ts")).toMatch(/_shared\/grading/);
    expect(read("supabase/functions/validate-practice-answer/index.ts")).toMatch(/_shared\/grading/);
    const renderer = read("src/components/quiz/QuestionRenderer.tsx");
    for (const type of ["multiple_choice", "multiple_response", "number_entry", "hotspot", "drag_drop"]) {
      expect(renderer).toContain(`case '${type}':`);
    }
    expect(renderer).not.toContain("will be available soon");
  });

  it("marks a revealed answer the same way the server does", () => {
    const revealedOrder: Question = {
      ...ordering,
      drag_items: [
        { id: "item_1", text: "Peak", correctPosition: 0 },
        { id: "item_2", text: "Recession", correctPosition: 1 },
        { id: "item_3", text: "Trough", correctPosition: 2 },
      ],
    };
    const revealedMatch: Question = {
      ...matching,
      drag_items: [
        { id: "a", text: "Rent", matchTarget: "t1" },
        { id: "b", text: "Direct materials", matchTarget: "t2" },
      ],
    };
    const cases: Array<[Question, Answer]> = [
      [revealedOrder, ["item_1", "item_2", "item_3"]],
      [revealedOrder, ["item_2", "item_1", "item_3"]],
      [revealedOrder, ["item_1", "item_2"]],
      [revealedMatch, { a: "t1", b: "t2" }],
      [revealedMatch, { a: "t2", b: "t1" }],
      [revealedMatch, { a: "t1" }],
      [{ ...multipleResponse, correct_answers: [0, 2] }, [2, 0]],
      [{ ...multipleResponse, correct_answers: [0, 2] }, [0]],
      [{ ...base, question: "x", question_type: "number_entry", number_answer: 1250, number_tolerance: 1 }, "1,251"],
      [{ ...base, question: "x", question_type: "number_entry", number_answer: 1250, number_tolerance: 1 }, "1252"],
    ];
    expect(cases.map(([q, a]) => isAnswerCorrect(q, a))).toEqual(cases.map(([q, a]) => serverGrade(q, a)));
    expect(cases.map(([q, a]) => isAnswerCorrect(q, a))).toEqual([
      true, false, false, true, false, false, true, false, true, false,
    ]);
  });
});

describe("drag-and-drop starting order", () => {
  const revealed = [
    { id: "a", text: "A", correctPosition: 0 },
    { id: "b", text: "B", correctPosition: 1 },
    { id: "c", text: "C", correctPosition: 2 },
  ];
  const isCorrectOrder = (list: typeof revealed) => list.every((item, i) => item.correctPosition === i);

  it("never starts in the correct order once the answers are known", () => {
    for (let run = 0; run < 300; run++) {
      const order = initialDragOrder(revealed);
      expect(order.map((i) => i.id).sort()).toEqual(["a", "b", "c"]);
      expect(isCorrectOrder(order)).toBe(false);
    }
    // A shuffle that lands back on the correct order is rotated by one.
    expect(initialDragOrder(revealed, () => 0.999999).map((i) => i.id)).toEqual(["b", "c", "a"]);
    expect(initialDragOrder(revealed.slice(0, 2), () => 0.999999).map((i) => i.id)).toEqual(["b", "a"]);
  });

  it("keeps the server's shuffled order when the answers are hidden", () => {
    const hidden = [{ id: "c", text: "C" }, { id: "a", text: "A" }, { id: "b", text: "B" }];
    expect(initialDragOrder(hidden).map((i) => i.id)).toEqual(["c", "a", "b"]);
    expect(initialDragOrder([])).toEqual([]);
    expect(initialDragOrder(revealed.slice(0, 1))).toEqual(revealed.slice(0, 1));
  });

  it("does not show a retried quiz question in its correct order", () => {
    render(
      <QuestionRenderer
        question={{ ...ordering, drag_items: revealed }}
        answer={null}
        onAnswerChange={() => {}}
        showResult={false}
      />,
    );
    expect(screen.getAllByRole("listitem").map((li) => li.textContent).join(" ")).not.toBe("1.A 2.B 3.C");
  });

  it("shuffles on the server and strips the answer keys", () => {
    const shuffle = fnBody("shuffle_and_strip_drag_items");
    expect(shuffle).toMatch(/\bVOLATILE\b/);
    expect(shuffle).toContain("jsonb_agg(e.elem ORDER BY random())");
    expect(shuffle).toContain("(v_shuffled - 0) || jsonb_build_array(v_shuffled -> 0)");
    expect(shuffle).toContain("RETURN public.strip_drag_item_answers(v_shuffled);");
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.shuffle_and_strip_drag_items(jsonb) FROM PUBLIC, anon, authenticated;",
    );
    expect(fnBody("get_adaptive_practice_questions")).toContain("public.shuffle_and_strip_drag_items(f.drag_items)");
    expect(fnBody("get_quiz_questions")).toContain(
      "CASE WHEN _reveal THEN qq.drag_items ELSE public.shuffle_and_strip_drag_items(qq.drag_items) END",
    );
    // Grading reads the stored answer keys by item id, so the display order cannot affect it.
    const stored = revealed.map(({ id, correctPosition }) => ({ id, correctPosition }));
    expect(serverGrade({ question_type: "drag_drop", drag_items: [...stored].reverse() }, ["a", "b", "c"])).toBe(true);
    expect(serverGrade({ question_type: "drag_drop", drag_items: stored }, ["c", "b", "a"])).toBe(false);
  });
});

describe("lesson links after a practice answer", () => {
  it("only links a lesson the question really belongs to", () => {
    const sql = fnBody("get_practice_question_lesson");
    expect(sql).toContain("COALESCE(nullif(to_jsonb(qq) ->> 'lesson_id', '')::uuid, q.lesson_id)");
    expect(sql).toContain("SELECT l.id, l.title, true");
    expect(sql).not.toMatch(/order_index|syllabus_area_index|lesson_quiz|UNION/);
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_practice_question_lesson(uuid) FROM PUBLIC, anon, authenticated;",
    );
  });
});

describe("what to review next", () => {
  it("shows counts until there are enough answers for a percentage", () => {
    expect(MIN_ANSWERS_FOR_PERCENT).toBe(5);
    expect(masteryStatus(1, 0, 40)).toBe("0 of 1 correct · Building a picture");
    expect(masteryStatus(1, 1, 60)).toBe("1 of 1 correct · Building a picture");
    expect(masteryStatus(2, 1, 50)).toBe("1 of 2 correct · Building a picture");
    expect(masteryStatus(4, 3, 62.5)).toBe("3 of 4 correct · Building a picture");
    expect(masteryStatus(5, 3, 55.6)).toBe("56% (3 of 5)");
    expect(masteryStatus(12, 8, 68.2)).toBe("68% (8 of 12)");
    expect(masteryStatus(0, 0, 0)).toBe("Not practised yet");
    expect(masteryStatus(null, undefined, undefined)).toBe("Not practised yet");
  });

  it("does not list a lesson answered correctly once as something to revisit", () => {
    const lessons = [
      { lesson_id: "right", lesson_title: "Right so far", questions_attempted: 1, questions_correct: 1, mastery_score: 60 },
      { lesson_id: "wrong", lesson_title: "Missed once", questions_attempted: 1, questions_correct: 0, mastery_score: 40 },
      { lesson_id: "many", lesson_title: "Plenty of answers", questions_attempted: 6, questions_correct: 4, mastery_score: 64 },
    ];
    expect(revisitItems(lessons, []).map((i) => i.title)).toEqual(["Missed once", "Plenty of answers"]);
  });

  it("merges what was missed in the session with weak lessons and chapters, each shown once", () => {
    const lessons = [
      { lesson_id: "l1", lesson_title: "Marginal Costing", questions_attempted: 2, questions_correct: 1, mastery_score: 50 },
      { lesson_id: "l2", lesson_title: "Budgeting", questions_attempted: 12, questions_correct: 8, mastery_score: 68.2 },
      { lesson_id: "l3", lesson_title: "Strong lesson", questions_attempted: 10, questions_correct: 9, mastery_score: 86 },
    ];
    const topics = [
      { source_topic: "Chapter 9: Standard Costing", questions_attempted: 1, questions_correct: 0, mastery_score: 40 },
      { source_topic: "Chapter 2: Demand", questions_attempted: 6, questions_correct: 2, mastery_score: 38 },
    ];
    const items = reviewNextItems({
      lessons,
      topics,
      missedLessons: [
        { id: "l1", title: "Marginal Costing" },
        { id: "l1", title: "Marginal Costing" },
        { id: "new", title: "Not in mastery yet" },
      ],
      missedTopics: ["Chapter 9: Standard Costing", " Chapter 9: Standard Costing "],
    });
    expect(items.map((i) => [i.key, i.status])).toEqual([
      ["lesson:l1", `${MISSED_THIS_SESSION} · 1 of 2 correct · Building a picture`],
      ["lesson:new", MISSED_THIS_SESSION],
      ["topic:Chapter 9: Standard Costing", `${MISSED_THIS_SESSION} · 0 of 1 correct · Building a picture`],
      ["topic:Chapter 2: Demand", "38% (2 of 6)"],
      ["lesson:l2", "68% (8 of 12)"],
    ]);
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
    expect(items.find((i) => i.key === "lesson:l1")?.lessonId).toBe("l1");
    expect(items.find((i) => i.kind === "topic")?.lessonId).toBeNull();
    expect(reviewNextItems({})).toEqual([]);
  });

  it("is one list on the results screen", () => {
    expect(page).toContain('"What to review next"');
    expect(page).not.toContain("to review from this session");
    expect(page.match(/"Lessons and topics to revisit"/g)).toHaveLength(1);
    expect(page).not.toMatch(/Math\.round\(item\.score\)/);
  });
});

describe("practice progress and refresh", () => {
  it("starts the progress bar at 0% and refreshes the figures on leaving a session", () => {
    expect(page).toContain("answered={sessionStats.total}");
    const refresh = page.slice(page.indexOf("const refreshPracticeStats"), page.indexOf("const handleRestartSession"));
    for (const key of ["question-attempt-stats", "syllabus-mastery", "lesson-mastery", "topic-mastery"]) {
      expect(refresh).toContain(`"${key}"`);
    }
    const restart = page.slice(page.indexOf("const handleRestartSession"), page.indexOf("const lessonPath"));
    expect(restart).toContain("refreshPracticeStats();");
    expect(page).toContain("onExit={handleRestartSession}");
  });
});

describe("result score ring", () => {
  const C = 2 * Math.PI * 60;
  const offset = () => Number(screen.getByTestId("score-ring-progress").getAttribute("stroke-dashoffset"));

  it("is a full ring at 100% in the pass colour", () => {
    const { container } = render(<ScoreRing score={10} maxScore={10} quizType="lesson_quiz" />);
    expect(offset()).toBeCloseTo(0, 6);
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveClass("text-accent");
    expect(screen.getByRole("img", { name: "100% · passed" })).toBeInTheDocument();
  });

  it("fills in proportion and uses the not-passed colour below the pass mark", () => {
    const { container } = render(<ScoreRing score={5} maxScore={10} quizType="lesson_quiz" />);
    expect(offset()).toBeCloseTo(C / 2, 6);
    expect(container.querySelector("svg")).toHaveClass("text-destructive");
    cleanup();
    render(<ScoreRing score={0} maxScore={10} />);
    expect(offset()).toBeCloseTo(C, 6);
  });

  it("uses the pass mark for the kind of quiz", () => {
    const { container } = render(<ScoreRing score={40} maxScore={60} quizType="mock_exam" courseSlug="ba1" />);
    expect(container.querySelector("svg")).toHaveClass("text-accent");
    cleanup();
    const again = render(<ScoreRing score={40} maxScore={60} quizType="lesson_quiz" />);
    expect(again.container.querySelector("svg")).toHaveClass("text-destructive");
    expect(ringFill(3, 0)).toBe(0);
    expect(ringFill(12, 10)).toBe(1);
  });

  it("replaces the static grey circle on every results screen", () => {
    for (const file of ["src/pages/Quiz.tsx", "src/pages/MockExam.tsx", "src/pages/ExamMode.tsx"]) {
      expect(read(file)).toContain("<ScoreRing");
      expect(read(file)).not.toContain("rounded-full border-2 border-border flex items-center justify-center");
    }
  });
});

describe("dashboard lesson totals", () => {
  const card = (
    <MemoryRouter>
      <CurrentCourseCard
        courseId="c"
        courseTitle="BA1 Fundamentals of Business Economics"
        courseSlug="ba1"
        nextLessonId="l"
        nextLessonTitle="Lesson 4"
      />
    </MemoryRouter>
  );

  it("shows a placeholder, not 0/0 lessons, while the totals load", () => {
    render(card);
    expect(screen.queryByText(/0\/0 lessons/)).not.toBeInTheDocument();
    expect(screen.queryByText(/lessons$/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Loading your current course")).toHaveAttribute("aria-busy", "true");
  });

  it("shows the real totals once they have loaded", () => {
    Object.assign(progress, { isLoading: false, completedLessons: 3, totalLessons: 18, percentage: 17 });
    render(card);
    expect(screen.getByText("3/18 lessons")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Resume lesson/ })).toBeInTheDocument();
  });

  it("derives loading from both the lesson list and the student's progress", () => {
    const hook = read("src/hooks/useLessonData.ts");
    expect(hook).toContain("(lessons === undefined && !lessonsQuery.isError) || (progress === undefined && !progressQuery.isError)");
    expect(read("src/components/dashboard/CourseProgressRow.tsx")).toContain("useCourseProgress(enrollment.course_id)");
  });
});

describe("interactive questions in practice sessions", () => {
  const now = new Date("2026-12-29T12:00:00Z");
  const areas = [
    { area: 0, weight: 1 },
    { area: 1, weight: 1 },
  ];
  const pool = (interactive: Array<Partial<CandidateQuestion> & { id: string; area: number }>): CandidateQuestion[] => [
    ...[0, 1].flatMap((area) =>
      Array.from({ length: 30 }, (_, i) => ({
        id: `mc-${area}-${i}`,
        area,
        lastCorrect: null,
        lastAt: null,
        wrongCount: 0,
      })),
    ),
    ...interactive.map((q) => ({ lastCorrect: null, lastAt: null, wrongCount: 0, interactive: true, ...q })),
  ];
  const countInteractive = (ids: string[]) => ids.filter((id) => id.startsWith("int-")).length;
  const many = (area: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `int-${area}-${i}`, area }));

  it("aims for up to a fifth of a session of five or more", () => {
    expect([1, 4, 5, 9, 10, 14, 15, 20, 50].map((n) => interactiveSlots(n))).toEqual([0, 0, 1, 1, 2, 2, 3, 4, 10]);
    expect(INTERACTIVE_TYPES).toEqual(["drag_drop", "multiple_response", "number_entry"]);
    expect(isInteractiveType("multiple_choice")).toBe(false);
    expect(isInteractiveType(null)).toBe(false);
    expect(isInteractiveType("hotspot")).toBe(false);
    expect(isInteractiveType("drag_drop")).toBe(true);
  });

  it("swaps interactive questions in within their own area, keeping the session length and area split", () => {
    const candidates = pool([...many(0, 3), ...many(1, 3)]);
    for (const [count, least] of [[5, 1], [10, 2], [20, 4]] as const) {
      for (let run = 0; run < 25; run++) {
        const ids = selectQuestions(candidates, areas, count, now);
        expect(ids).toHaveLength(count);
        expect(new Set(ids).size).toBe(count);
        expect(countInteractive(ids)).toBeGreaterThanOrEqual(least);
        const inArea0 = ids.filter((id) => id.startsWith("mc-0-") || id.startsWith("int-0-")).length;
        expect(Math.abs(inArea0 - count / 2)).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it("leaves short sessions alone and fills with multiple choice when few interactive questions exist", () => {
    const one = pool([{ id: "int-0-0", area: 0 }]);
    for (let run = 0; run < 25; run++) {
      expect(selectQuestions(one, areas, 20, now)).toHaveLength(20);
      expect(countInteractive(selectQuestions(one, areas, 20, now))).toBe(1);
    }
    const none = pool([]);
    expect(selectQuestions(none, areas, 10, now)).toHaveLength(10);
    // Below five questions nothing is swapped: an interactive question only appears by ordinary selection.
    const forced = pool(many(0, 3)).filter((q) => q.interactive || q.area === 1);
    expect(interactiveSlots(4)).toBe(0);
    expect(selectQuestions(forced, areas, 4, now)).toHaveLength(4);
  });

  it("does not bring back an interactive question answered in the last week, or displace a due review", () => {
    const yesterday = new Date(now.getTime() - 30 * 3_600_000);
    const recent = pool([{ id: "int-0-0", area: 0, lastCorrect: true, lastAt: yesterday }]);
    for (let run = 0; run < 25; run++) {
      const ids = selectQuestions(recent, areas, 5, now);
      // Tier 4 (right 1-7 days ago) is never swapped in ahead of unseen questions.
      expect(ids).not.toContain("int-0-0");
    }
    // Every multiple-choice pick is a missed question that is due (tier 1); an unseen interactive (tier 2) must wait.
    const longAgo = new Date(now.getTime() - 3 * 24 * 3_600_000);
    const due: CandidateQuestion[] = [
      ...Array.from({ length: 10 }, (_, i) => ({ id: `mc-0-${i}`, area: 0, lastCorrect: false, lastAt: longAgo, wrongCount: 1 })),
      { id: "int-0-0", area: 0, lastCorrect: null, lastAt: null, wrongCount: 0, interactive: true },
    ];
    expect(countInteractive(selectQuestions(due, [{ area: 0, weight: 1 }], 5, now))).toBe(0);
  });

  it("is the same rule in the database, with the function's inputs and outputs unchanged", () => {
    const sql = fnBody("get_adaptive_practice_questions");
    expect(sql).toContain(
      "public.get_adaptive_practice_questions(p_course_id uuid, p_count integer DEFAULT 10, p_syllabus_area_index integer DEFAULT NULL::integer, p_difficulty_level text DEFAULT NULL::text)",
    );
    expect(sql).toContain(
      "RETURNS TABLE(id uuid, quiz_id uuid, question text, question_type text, options jsonb, difficulty_level text, syllabus_area_index integer, image_url text, hotspot_regions jsonb, drag_items jsonb, drag_targets jsonb)",
    );
    expect(sql).toContain("CASE WHEN v_count >= 5 THEN floor(v_count * 0.2)::integer ELSE 0 END");
    expect(sql).toContain("IN ('drag_drop', 'multiple_response', 'number_entry') AS interactive");
    expect(sql).toContain("AND ps.tier <= 3");
    expect(sql).toContain("ON o.area_key = i.area_key AND o.k = i.k AND o.tier >= i.tier");
    expect(sql).toContain("public.has_course_access(v_user_id, p_course_id)");
    expect(sql).toContain("public.strip_hotspot_answers(f.hotspot_regions)");
    expect(migration).not.toMatch(/CREATE POLICY|DROP POLICY|GRANT [^;]*TO (anon|authenticated)|ALTER TABLE|DROP FUNCTION/);
  });
});
