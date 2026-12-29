import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { OptimizedImage } from "@/components/OptimizedImage";
import { initialDragOrder, isMatchingQuestion, questionTypeHint } from "@/lib/questionAnswers";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, Check, GripVertical } from "lucide-react";

export type QuestionType = 'multiple_choice' | 'multiple_response' | 'number_entry' | 'hotspot' | 'drag_drop';

export interface Question {
  id: string;
  question: string;
  question_type: QuestionType;
  options?: string[];
  correct_answer?: number;
  correct_answers?: number[];
  number_answer?: number;
  number_tolerance?: number;
  image_url?: string;
  hotspot_regions?: HotspotRegion[];
  drag_items?: DragItem[];
  drag_targets?: DragTarget[];
  explanation?: string | null;
}

export interface HotspotRegion {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isCorrect: boolean;
}

export interface DragItem {
  id: string;
  text: string;
  correctPosition?: number;
  matchTarget?: string;
}

export interface DragTarget {
  id: string;
  text: string;
}

// Answer types for different question types
export type Answer = 
  | number // multiple_choice
  | number[] // multiple_response
  | string // number_entry (stored as string for input)
  | string // hotspot (clicked region id)
  | string[] // drag_drop (ordered item ids)
  | Record<string, string>; // drag_drop matching (itemId -> targetId)

interface QuestionRendererProps {
  question: Question;
  answer: Answer | null;
  onAnswerChange: (answer: Answer) => void;
  showResult?: boolean;
  isCorrect?: boolean;
  disabled?: boolean;
  /**
   * Ordering questions only: report the starting order as the answer straight
   * away, so it can be submitted without moving an item first.
   */
  commitInitialOrder?: boolean;
}

export const QuestionRenderer = ({
  question,
  answer,
  onAnswerChange,
  showResult = false,
  isCorrect,
  disabled = false,
  commitInitialOrder = false,
}: QuestionRendererProps) => {
  switch (question.question_type) {
    case 'multiple_response':
      return (
        <MultipleResponseQuestion
          question={question}
          answer={answer as number[] | null}
          onAnswerChange={onAnswerChange}
          showResult={showResult}
          disabled={disabled}
        />
      );
    case 'number_entry':
      return (
        <NumberEntryQuestion
          question={question}
          answer={answer as string | null}
          onAnswerChange={onAnswerChange}
          showResult={showResult}
          isCorrect={isCorrect}
          disabled={disabled}
        />
      );
    case 'hotspot':
      return (
        <HotspotQuestion
          question={question}
          answer={answer as string | null}
          onAnswerChange={onAnswerChange}
          showResult={showResult}
          disabled={disabled}
        />
      );
    case 'drag_drop':
      return isMatchingQuestion(question) ? (
        <MatchingQuestion
          question={question}
          answer={answer as Record<string, string> | null}
          onAnswerChange={onAnswerChange}
          showResult={showResult}
          disabled={disabled}
        />
      ) : (
        <OrderingQuestion
          question={question}
          answer={answer as string[] | null}
          onAnswerChange={onAnswerChange}
          showResult={showResult}
          disabled={disabled}
          commitInitialOrder={commitInitialOrder}
        />
      );
    case 'multiple_choice':
    default:
      return (
        <MultipleChoiceQuestion
          question={question}
          answer={answer as number | null}
          onAnswerChange={onAnswerChange}
          showResult={showResult}
          disabled={disabled}
        />
      );
  }
};

const TypeHint = ({ question, detail }: { question: Question; detail?: string }) => {
  const hint = questionTypeHint(question);
  if (!hint) return null;
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-medium text-foreground">{hint}</span>
      {detail ? ` · ${detail}` : ""}
    </p>
  );
};

/** Border and background for an option, by its state. */
const optionClasses = (opts: {
  selected: boolean;
  correct: boolean;
  showResult: boolean;
  disabled: boolean;
}) =>
  cn(
    "w-full rounded-xl border-2 p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    opts.showResult
      ? opts.correct
        ? "border-green-500 bg-green-500/10"
        : opts.selected
          ? "border-red-500 bg-red-500/10"
          : "border-border bg-card"
      : opts.selected
        ? "border-primary bg-primary/5"
        : "border-border bg-card hover:border-primary/50",
    opts.disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
  );

// Multiple Choice Question Component
const MultipleChoiceQuestion = ({
  question,
  answer,
  onAnswerChange,
  showResult,
  disabled,
}: {
  question: Question;
  answer: number | null;
  onAnswerChange: (answer: number) => void;
  showResult: boolean;
  disabled: boolean;
}) => {
  const options = question.options || [];

  return (
    <div className="space-y-3" role="radiogroup" aria-label="Answer options">
      {options.map((option, index) => {
        const isSelected = answer === index;
        const isCorrect = question.correct_answer === index;

        return (
          <button
            key={index}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            className={optionClasses({ selected: isSelected, correct: isCorrect, showResult, disabled })}
            onClick={() => onAnswerChange(index)}
          >
            <span className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-medium",
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted-foreground/30 text-muted-foreground"
                )}
              >
                {String.fromCharCode(65 + index)}
              </span>
              <span className="min-w-0 flex-1 break-words text-foreground">{option}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

// Multiple Response Question Component
const MultipleResponseQuestion = ({
  question,
  answer,
  onAnswerChange,
  showResult,
  disabled,
}: {
  question: Question;
  answer: number[] | null;
  onAnswerChange: (answer: number[]) => void;
  showResult: boolean;
  disabled: boolean;
}) => {
  const options = question.options || [];
  const selectedAnswers = Array.isArray(answer) ? answer : [];
  const correctAnswers = question.correct_answers || [];

  const toggleOption = (index: number) => {
    if (selectedAnswers.includes(index)) {
      onAnswerChange(selectedAnswers.filter((i) => i !== index));
    } else {
      onAnswerChange([...selectedAnswers, index].sort((a, b) => a - b));
    }
  };

  return (
    <div className="space-y-3" role="group" aria-label="Answer options, select all that apply">
      <TypeHint question={question} />
      {options.map((option, index) => {
        const isSelected = selectedAnswers.includes(index);
        const isCorrect = correctAnswers.includes(index);

        return (
          <button
            key={index}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            disabled={disabled}
            className={optionClasses({ selected: isSelected, correct: isCorrect, showResult, disabled })}
            onClick={() => toggleOption(index)}
          >
            <span className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2",
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted-foreground/40",
                )}
              >
                {isSelected && <Check className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1 break-words text-foreground">{option}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

// Number Entry Question Component
const NumberEntryQuestion = ({
  question,
  answer,
  onAnswerChange,
  showResult,
  isCorrect,
  disabled,
}: {
  question: Question;
  answer: string | null;
  onAnswerChange: (answer: string) => void;
  showResult: boolean;
  isCorrect?: boolean;
  disabled: boolean;
}) => {
  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <Label htmlFor="number-answer" className="text-sm text-muted-foreground mb-2 block">
          Enter your answer
        </Label>
        <Input
          id="number-answer"
          type="text"
          inputMode="decimal"
          value={answer || ""}
          onChange={(e) => onAnswerChange(e.target.value)}
          disabled={disabled}
          className={cn(
            "text-lg h-12",
            showResult && isCorrect && "border-green-500 bg-green-500/10",
            showResult && !isCorrect && "border-red-500 bg-red-500/10"
          )}
          placeholder="Type your answer..."
        />
      </div>
      {showResult && (
        <div className="text-sm">
          <span className="text-muted-foreground">Correct answer: </span>
          <span className="font-medium text-green-600">
            {question.number_answer}
            {question.number_tolerance && question.number_tolerance > 0 && (
              <span className="text-muted-foreground"> (±{question.number_tolerance})</span>
            )}
          </span>
        </div>
      )}
    </div>
  );
};

// Hotspot Question Component
const HotspotQuestion = ({
  question,
  answer,
  onAnswerChange,
  showResult,
  disabled,
}: {
  question: Question;
  answer: string | null;
  onAnswerChange: (answer: string) => void;
  showResult: boolean;
  disabled: boolean;
}) => {
  const regions = question.hotspot_regions || [];
  
  const handleRegionClick = (regionId: string) => {
    if (disabled) return;
    onAnswerChange(regionId);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Click on the correct area of the image
      </p>
      <div className="relative inline-block">
        {question.image_url ? (
          <OptimizedImage
            src={question.image_url}
            alt="Question image"
            className="max-w-full rounded-lg border border-border"
            priority
          />
        ) : (
          <div className="w-full h-64 bg-muted rounded-lg flex items-center justify-center text-muted-foreground">
            No image available
          </div>
        )}
        {/* Render clickable regions */}
        {regions.map((region) => {
          const isSelected = answer === region.id;
          const isCorrectRegion = region.isCorrect;
          
          let regionClass = "absolute border-2 cursor-pointer transition-all ";
          
          if (showResult) {
            if (isCorrectRegion) {
              regionClass += "border-green-500 bg-green-500/30 ";
            } else if (isSelected && !isCorrectRegion) {
              regionClass += "border-red-500 bg-red-500/30 ";
            } else {
              regionClass += "border-transparent ";
            }
          } else {
            regionClass += isSelected
              ? "border-primary bg-primary/20 "
              : "border-transparent hover:bg-white/10 ";
          }

          return (
            <div
              key={region.id}
              className={regionClass}
              style={{
                left: `${region.x}%`,
                top: `${region.y}%`,
                width: `${region.width}%`,
                height: `${region.height}%`,
              }}
              onClick={() => handleRegionClick(region.id)}
            />
          );
        })}
      </div>
    </div>
  );
};

// One row of an ordering question: a drag handle plus Move up / Move down buttons.
const SortableItem = ({
  id,
  text,
  position,
  total,
  disabled,
  showResult,
  isCorrectPosition,
  onMove,
}: {
  id: string;
  text: string;
  position: number;
  total: number;
  disabled: boolean;
  showResult: boolean;
  isCorrectPosition?: boolean;
  onMove: (delta: -1 | 1) => void;
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const moveButton =
    "flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-2 rounded-xl border-2 bg-card p-3 sm:gap-3 sm:p-4",
        isDragging && "relative z-10 opacity-70 shadow-lg",
        showResult
          ? isCorrectPosition
            ? "border-green-500 bg-green-500/10"
            : "border-red-500 bg-red-500/10"
          : "border-border",
      )}
    >
      {/* Only the handle starts a drag, so the page still scrolls by touch elsewhere. */}
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label={`Drag to reorder: ${text}`}
        className={cn(
          "flex h-9 w-9 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          disabled ? "cursor-not-allowed opacity-40" : "cursor-grab hover:bg-secondary active:cursor-grabbing",
        )}
      >
        <GripVertical className="h-5 w-5" />
      </button>
      <span className="w-5 shrink-0 text-sm font-medium tabular-nums text-muted-foreground">{position + 1}.</span>
      <span className="min-w-0 flex-1 break-words text-foreground">{text}</span>
      {!showResult && (
        <span className="flex shrink-0 gap-1">
          <button
            type="button"
            className={moveButton}
            onClick={() => onMove(-1)}
            disabled={disabled || position === 0}
            aria-label={`Move up: ${text}`}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={moveButton}
            onClick={() => onMove(1)}
            disabled={disabled || position === total - 1}
            aria-label={`Move down: ${text}`}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        </span>
      )}
    </li>
  );
};

// Drag and drop, ordering: put the items in the correct order.
const OrderingQuestion = ({
  question,
  answer,
  onAnswerChange,
  showResult,
  disabled,
  commitInitialOrder,
}: {
  question: Question;
  answer: string[] | null;
  onAnswerChange: (answer: string[]) => void;
  showResult: boolean;
  disabled: boolean;
  commitInitialOrder: boolean;
}) => {
  const dragItems = question.drag_items || [];

  // The starting order is fixed once per question, so a background refresh
  // of the question list never reshuffles what the student is looking at.
  const startingOrder = () => initialDragOrder(question.drag_items || []).map((item) => item.id);
  const [start, setStart] = useState(() => ({ questionId: question.id, ids: startingOrder() }));
  if (start.questionId !== question.id) {
    setStart({ questionId: question.id, ids: startingOrder() });
  }

  const known = new Set(dragItems.map((item) => item.id));
  const hasAnswer = Array.isArray(answer) && answer.length > 0;
  const baseOrder = hasAnswer
    ? (answer as string[])
    : showResult
      ? dragItems.map((item) => item.id)
      : start.ids;
  // Keep only real items, and add any the order is missing.
  const order = [
    ...baseOrder.filter((id) => known.has(id)),
    ...dragItems.map((item) => item.id).filter((id) => !baseOrder.includes(id)),
  ];
  const items = order
    .map((id) => dragItems.find((item) => item.id === id))
    .filter((item): item is DragItem => Boolean(item));

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const orderKey = order.join("|");
  useEffect(() => {
    if (commitInitialOrder && !showResult && !disabled && !hasAnswer && orderKey !== "") {
      onAnswerChange(orderKey.split("|"));
    }
    // Reports the starting order once; onAnswerChange is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commitInitialOrder, showResult, disabled, hasAnswer, orderKey]);

  const move = (from: number, to: number) => {
    if (disabled || to < 0 || to >= order.length || from === to) return;
    onAnswerChange(arrayMove(order, from, to));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    move(order.indexOf(String(active.id)), order.indexOf(String(over.id)));
  };

  return (
    <div className="space-y-4">
      <TypeHint question={question} detail="drag an item by its handle, or use the arrow buttons" />
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2">
            {items.map((item, index) => (
              <SortableItem
                key={item.id}
                id={item.id}
                text={item.text}
                position={index}
                total={items.length}
                disabled={disabled}
                showResult={showResult}
                isCorrectPosition={showResult && item.correctPosition === index}
                onMove={(delta) => move(index, index + delta)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
};

// Drag and drop, matching: choose the right option for each item. A list of
// choices per item works the same with a mouse, a touch screen or a keyboard.
const MatchingQuestion = ({
  question,
  answer,
  onAnswerChange,
  showResult,
  disabled,
}: {
  question: Question;
  answer: Record<string, string> | null;
  onAnswerChange: (answer: Record<string, string>) => void;
  showResult: boolean;
  disabled: boolean;
}) => {
  const items = question.drag_items || [];
  const targets = question.drag_targets || [];
  const matches: Record<string, string> =
    answer && typeof answer === "object" && !Array.isArray(answer) ? answer : {};
  const targetText = (id?: string) => targets.find((t) => t.id === id)?.text;

  return (
    <div className="space-y-4">
      <TypeHint question={question} detail="choose an option for every item" />
      <ul className="space-y-3">
        {items.map((item) => {
          const chosen = matches[item.id];
          const correct = showResult && item.matchTarget !== undefined && chosen === item.matchTarget;
          return (
            <li
              key={item.id}
              className={cn(
                "grid gap-3 rounded-xl border-2 bg-card p-4 sm:grid-cols-2 sm:items-center",
                showResult
                  ? correct
                    ? "border-green-500 bg-green-500/10"
                    : "border-red-500 bg-red-500/10"
                  : chosen
                    ? "border-primary/60"
                    : "border-border",
              )}
            >
              <span className="min-w-0 break-words font-medium text-foreground">{item.text}</span>
              <div className="min-w-0">
                <Select
                  value={chosen ?? ""}
                  onValueChange={(value) => onAnswerChange({ ...matches, [item.id]: value })}
                  disabled={disabled}
                >
                  <SelectTrigger
                    aria-label={`Match for: ${item.text}`}
                    className="h-auto min-h-10 gap-2 text-left [&>span]:line-clamp-none [&>span]:whitespace-normal"
                  >
                    <SelectValue placeholder="Choose a match" />
                  </SelectTrigger>
                  <SelectContent className="max-w-[min(32rem,calc(100vw-2rem))]">
                    {targets.map((target) => (
                      <SelectItem key={target.id} value={target.id} className="whitespace-normal">
                        {target.text}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {showResult && !correct && targetText(item.matchTarget) && (
                  <p className="mt-2 text-sm text-foreground">
                    <span className="text-muted-foreground">Correct match: </span>
                    {targetText(item.matchTarget)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default QuestionRenderer;
