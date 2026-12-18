import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

/** Short explainer of the qualification. CIMA structure facts only. */
const WhatIsCIMA = () => (
  <section aria-labelledby="what-heading" className="section-space border-b border-border bg-secondary/50">
    <div className="container grid gap-8 px-5 md:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
      <h2 id="what-heading" className="section-title">What the CIMA qualification is</h2>
      <div className="space-y-5 text-lg leading-relaxed text-muted-foreground">
        <p>
          CIMA is the professional qualification for management accountants: the people who turn financial information into business decisions.
          It is awarded by the Chartered Institute of Management Accountants, and you sit every exam with CIMA itself.
        </p>
        <p>
          There are four levels. The Certificate covers the fundamentals. Operational, Management and Strategic each have an Enterprise,
          a Performance and a Financial exam, followed by a case study that draws on all three.
        </p>
        <Link to="/why-cima" className="inline-flex items-center gap-2 pt-1 text-base font-semibold text-primary hover:underline">
          More about CIMA and where it leads<ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  </section>
);

export default WhatIsCIMA;
