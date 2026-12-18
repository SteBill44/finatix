import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";

/** Closing band on public pages: one clear next action. */
const FinalCTA = () => (
  <section aria-labelledby="final-cta-title" className="cta-band py-16 md:py-20">
    <div className="container flex flex-col items-start gap-8 px-5 md:px-8 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <h2 id="final-cta-title" className="section-title max-w-xl">Find your exam and start studying.</h2>
        <p className="mt-3 max-w-md">The four Certificate courses are free with an account.</p>
      </div>
      <Button asChild size="lg">
        <Link to="/courses" onClick={() => trackEvent("hero_cta_click", { cta: "final_explore_courses" })}>Browse all exams<ArrowRight /></Link>
      </Button>
    </div>
  </section>
);

export default FinalCTA;
