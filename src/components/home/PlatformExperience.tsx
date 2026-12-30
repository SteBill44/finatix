import { BookOpen, ListChecks, Layers, ChartNoAxesCombined } from "lucide-react";
import { BrandText } from "@/components/BrandName";

const TOOLS = [
  { icon: BookOpen, name: "Lessons in syllabus order", text: "Each course follows the CIMA syllabus for that exam, topic by topic, so you can see what you have covered and what is left." },
  { icon: ListChecks, name: "Marked practice questions", text: "Quizzes are marked as soon as you submit, and each question shows the reasoning behind the answer." },
  { icon: Layers, name: "Flashcards", text: "Decks use spaced repetition: cards you find hard come back sooner. You can also write your own." },
  { icon: ChartNoAxesCombined, name: "Progress saved to your account", text: "Completed lessons and quiz results are kept, so you return to the lesson you stopped at on any device." },
];

/** What a Finatix course contains. Existing features only. */
export default function PlatformExperience() {
  return (
    <section id="platform" aria-labelledby="platform-title" className="section-space scroll-mt-24 border-b border-border bg-background">
      <div className="container px-5 md:px-8">
        <div className="max-w-2xl">
          <h2 id="platform-title" className="section-title"><BrandText text="What a Finatix course includes" /></h2>
          <p className="lede mt-4">The same four tools in every exam, so moving from one course to the next takes no relearning.</p>
        </div>
        <ul className="mt-10 grid gap-x-12 sm:grid-cols-2">
          {TOOLS.map(({ icon: Icon, name, text }) => (
            <li key={name} className="grid grid-cols-[28px_1fr] gap-4 border-t border-border py-7">
              <Icon className="mt-0.5 h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <h3 className="card-title">{name}</h3>
                <p className="mt-2 text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
