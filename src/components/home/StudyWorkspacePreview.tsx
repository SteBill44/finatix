import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { BrandText } from "@/components/BrandName";

const LESSONS = [
  { title: "Macroeconomic and institutional context", weight: "25%" },
  { title: "Microeconomic and organisational context", weight: "30%" },
  { title: "Informational context of business", weight: "20%" },
  { title: "Financial context of business", weight: "25%" },
];

const QUESTION = {
  prompt: "What is the formula for GDP using the expenditure method?",
  options: ["C + I + G + (X − M)", "C + I + G − X + M", "C − I + G + X", "C + I − G + X − M"],
  correctIndex: 0,
  explanation: "GDP = Consumption + Investment + Government Spending + (Exports − Imports).",
};

const FLASHCARD = {
  front: "What does the circular flow of income show?",
  back: "How money moves between households and firms through spending, income and output.",
};

/** Static preview of the study workspace. No account or database call. */
export default function StudyWorkspacePreview() {
  const [selected, setSelected] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const answered = selected !== null;
  const isCorrect = selected === QUESTION.correctIndex;

  return (
    <section id="workspace" aria-labelledby="workspace-title" className="section-space scroll-mt-24 border-b border-border bg-secondary/50">
      <div className="container px-5 md:px-8">
        <div className="max-w-2xl">
          <h2 id="workspace-title" className="section-title"><BrandText text="Inside a Finatix course" /></h2>
          <p className="lede mt-4">
            A preview of the study workspace: lessons in syllabus order, a marked practice question, and a flashcard. This sample uses BA1 topics. No account is needed to look.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-md border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-5 py-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">BA1 · Certificate</p>
              <p className="text-sm font-medium text-foreground">Fundamentals of Business Economics</p>
            </div>
            <p className="text-xs text-muted-foreground">Study workspace preview</p>
          </div>

          <Tabs defaultValue="lessons" className="p-5">
            <TabsList className="grid h-auto w-full grid-cols-3 bg-secondary">
              <TabsTrigger value="lessons">Lessons</TabsTrigger>
              <TabsTrigger value="practice">Practice</TabsTrigger>
              <TabsTrigger value="flashcards">Flashcards</TabsTrigger>
            </TabsList>

            <TabsContent value="lessons" className="mt-5">
              <p className="text-sm text-muted-foreground">BA1 syllabus areas, in the order CIMA sets them.</p>
              <ol className="mt-4 divide-y divide-border border-y border-border">
                {LESSONS.map((lesson, index) => (
                  <li key={lesson.title} className="flex items-start gap-4 py-3.5">
                    <span className="w-6 shrink-0 text-sm font-semibold text-primary">{index + 1}</span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <span className="min-w-0 break-words text-sm font-medium text-foreground">{lesson.title}</span>
                      <span className="text-xs text-muted-foreground sm:shrink-0">{lesson.weight} of the exam</span>
                    </div>
                  </li>
                ))}
              </ol>
            </TabsContent>

            <TabsContent value="practice" className="mt-5">
              <fieldset>
                <legend className="text-base font-semibold leading-snug text-foreground">{QUESTION.prompt}</legend>
                <div className="mt-4 space-y-2">
                  {QUESTION.options.map((option, index) => {
                    const chosen = selected === index;
                    const showCorrect = answered && index === QUESTION.correctIndex;
                    const showWrong = chosen && !isCorrect;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => !answered && setSelected(index)}
                        disabled={answered}
                        aria-pressed={chosen}
                        className={`flex w-full items-center gap-3 rounded-md border px-4 py-3 text-left text-sm ${
                          showCorrect
                            ? "border-primary bg-primary/10 text-foreground"
                            : showWrong
                              ? "border-destructive/60 bg-destructive/10 text-foreground"
                              : "border-border bg-background text-foreground hover:border-primary/50"
                        }`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold text-muted-foreground">
                          {showCorrect ? <Check className="h-3.5 w-3.5 text-primary" /> : String.fromCharCode(65 + index)}
                        </span>
                        <span>{option}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div aria-live="polite" className="mt-4">
                {answered ? (
                  <div className="rounded-md border border-border bg-secondary/50 p-4">
                    <p className="text-sm font-semibold text-foreground">{isCorrect ? "Correct." : "Not quite."}</p>
                    <p className="mt-1.5 text-sm text-muted-foreground">{QUESTION.explanation}</p>
                    <Button type="button" variant="outline" size="sm" className="mt-4 gap-1.5" onClick={() => setSelected(null)}>
                      <RotateCcw className="h-4 w-4" />
                      Try again
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Choose an answer to see the worked explanation.</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="flashcards" className="mt-5">
              <p className="text-sm text-muted-foreground">Cards you mark as hard come back sooner. This is a sample card, not a saved deck.</p>
              <button
                type="button"
                onClick={() => setFlipped((value) => !value)}
                className="mt-4 flex min-h-[180px] w-full flex-col items-start justify-center rounded-md border border-border bg-background px-6 py-8 text-left"
                aria-pressed={flipped}
              >
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{flipped ? "Answer" : "Question"}</span>
                <span className="mt-3 text-lg font-medium text-foreground">{flipped ? FLASHCARD.back : FLASHCARD.front}</span>
                <span className="mt-4 text-xs text-muted-foreground">{flipped ? "Select to show the question" : "Select to show the answer"}</span>
              </button>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </section>
  );
}
