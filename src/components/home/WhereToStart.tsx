import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { BrandText } from "@/components/BrandName";

const ROUTES = [
  { title: "No accounting background", text: "Begin with the Certificate in Business Accounting. Its four exams, BA1 to BA4, cover the fundamentals, and the Finatix courses for them are free.", to: "/courses?level=certificate", action: "Certificate exams" },
  { title: "A relevant degree, AAT or similar", text: "CIMA may exempt you from some or all of the Certificate. Confirm your exemptions with CIMA, then begin at the level they give you, usually Operational.", to: "/courses?level=operational", action: "Operational exams" },
];

/** Guidance for beginners, kept short so it does not slow down students who already know their exam. */
export default function WhereToStart() {
  return (
    <section aria-labelledby="start-title" className="section-space border-b border-border bg-secondary/50">
      <div className="container grid gap-10 px-5 md:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div>
          <h2 id="start-title" className="section-title">New to CIMA?</h2>
          <p className="lede mt-4"><BrandText text="Where you begin depends on what you have already studied. CIMA decides exemptions, not Finatix." /></p>
          <Link to="/cima-journey" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            Read the full guide to the four levels<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {ROUTES.map(({ title, text, to, action }) => (
            <li key={title} className="py-7">
              <h3 className="card-title">{title}</h3>
              <p className="mt-2 text-muted-foreground"><BrandText text={text} /></p>
              <Link to={to} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold hover:text-primary">
                {action}<ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
