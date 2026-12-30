const POINTS = [
  {
    title: "Try Certificate before you pay",
    text: "BA1 to BA4 are free with an account. You can work through the Certificate courses, see the lesson order and try the practice questions before buying a later exam.",
  },
  {
    title: "One browser workspace",
    text: "Each course keeps lessons in syllabus order, marks practice questions as soon as you submit, and shows the explanation. Flashcards and saved progress sit in the same account.",
  },
  {
    title: "Prices stated up front",
    text: "A single exam, a level bundle and the full set are one-off payments. Monthly access renews until you cancel. CIMA registration, subscription and exam fees are paid separately to AICPA & CIMA.",
  },
];

import { BrandText } from "@/components/BrandName";

/** Why someone studying alone might use Finatix. Facts about this product only. */
export default function WhyFinatix() {
  return (
    <section aria-labelledby="why-finatix-title" className="section-space border-b border-border bg-background">
      <div className="container px-5 md:px-8">
        <div className="max-w-2xl">
          <h2 id="why-finatix-title" className="section-title">For self-paced CIMA study</h2>
          <p className="lede mt-4">
            <BrandText text="Finatix is built for people who study around work, without a classroom timetable. The points below describe what the site actually provides." />
          </p>
        </div>
        <ul className="mt-10 grid gap-8 md:grid-cols-3">
          {POINTS.map(({ title, text }) => (
            <li key={title} className="border-t border-foreground pt-5">
              <h3 className="card-title">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
