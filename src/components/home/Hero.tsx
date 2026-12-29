import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import FinanceBackground from "./FinanceBackground";
import { BrandText } from "@/components/BrandName";
import { HeroExampleDashboard } from "./HeroExampleDashboard";

const Hero = () => {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-border bg-background">
      <FinanceBackground />
      <div className="container relative z-10 px-5 py-14 md:px-8 lg:py-16">
        <div className="grid min-w-0 items-center gap-8 lg:grid-cols-[minmax(0,1.28fr)_minmax(0,0.92fr)] lg:gap-10">
          <div className="min-w-0 [container-type:inline-size]">
            <h1
              id="hero-title"
              className="font-bold leading-[1.05] tracking-tight text-[clamp(1.15rem,5.95vw,3.75rem)] lg:text-[clamp(2.375rem,6.7cqi,2.75rem)]"
            >
              <span className="block whitespace-nowrap text-foreground dark:text-white">LAUNCH YOUR CAREER IN</span>
              <span className="block whitespace-nowrap text-brand-orange dark:text-primary">MANAGEMENT ACCOUNTING</span>
            </h1>
            <div className="max-w-3xl">
              <p className="mt-5 text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base md:text-lg">
                <BrandText text="Finatix is an independent study platform for all sixteen CIMA exams. Each course has lessons in syllabus order, marked practice questions and flashcards. The four Certificate courses are free." />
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
          <HeroExampleDashboard />
        </div>
      </div>
    </section>
  );
};

export default Hero;
