import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import FinanceBackground from "./FinanceBackground";

const Hero = () => {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-border bg-background">
      <FinanceBackground />
      <div className="container relative z-10 px-5 py-14 md:px-8 lg:py-20">
        <div className="min-w-0 max-w-3xl">
          <h1 id="hero-title" className="text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl xl:text-6xl">
            <span className="block text-foreground dark:text-white">Launch Your Career In</span>
            <span className="block text-brand-orange dark:text-primary">Management Accounting</span>
          </h1>
          <p className="lede mt-6">
            Finatix is an independent study platform for all sixteen CIMA exams. Each course has lessons in syllabus order, marked practice questions and flashcards. The four Certificate courses are free.
          </p>
          <div className="mt-8 flex flex-col items-start gap-x-6 gap-y-4 sm:flex-row sm:items-center">
            <Button asChild size="lg">
              <Link to="/courses" onClick={() => trackEvent("hero_cta_click", { cta: "explore_courses" })}>Browse all exams<ArrowRight /></Link>
            </Button>
            <Link
              to="/cima-journey"
              onClick={() => trackEvent("hero_cta_click", { cta: "cima_journey" })}
              className="text-sm font-semibold underline decoration-primary decoration-2 underline-offset-4 hover:text-primary"
            >
              New to CIMA? See where to start
            </Link>
          </div>
        </div>


      </div>
    </section>
  );
};

export default Hero;
