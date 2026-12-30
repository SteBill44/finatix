import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import FinalCTA from "@/components/home/FinalCTA";
import { QualificationDisclosure } from "@/components/credibility/QualificationDisclosure";
import { CIMA_LEVELS } from "@/lib/cimaLevels";
import { EXAM_GROUPS, examName } from "@/lib/examPresentation";
import { BrandText } from "@/components/BrandName";

const STARTING_POINTS = [
  { who: "You have not studied accounting before", start: "Certificate", detail: "BA1 to BA4 cover economics, management accounting, financial accounting and business law. The Finatix courses for all four are free with an account.", to: "/courses?level=certificate" },
  { who: "You hold a relevant degree, AAT or another accounting qualification", start: "Usually Operational", detail: "CIMA may exempt you from the Certificate and sometimes from later exams. Apply to CIMA for your exemptions before you choose a course; Finatix cannot confirm them.", to: "/courses?level=operational" },
  { who: "You are already part-way through CIMA", start: "Your next exam", detail: "Subject exams within a level can be sat in any order. The case study comes last, once you have passed or been exempted from that level's three subjects.", to: "/courses" },
];

/** The one beginner guide: where to start and what each level involves. CIMA structure facts only. */
const CimaJourney = () => (
  <Layout>
    <SEOHead
      title="Where to start with CIMA: the four levels explained"
      description="Which CIMA level to begin at, the exams in each of the four levels from Certificate to Strategic, and the award you earn at each stage."
      canonicalUrl="https://finatix.io/cima-journey"
    />
    <section className="public-hero">
      <div className="container px-5 md:px-8">
        <h1 className="public-title">Where to start with CIMA</h1>
        <p className="lede mt-5">
          The qualification has four levels and sixteen exams. Which level you begin at depends on what you have studied before. This page sets out the starting points, then each level in order.
        </p>
      </div>
    </section>

    <section aria-labelledby="starting-points" className="section-space border-b border-border bg-background">
      <div className="container px-5 md:px-8">
        <h2 id="starting-points" className="section-title">Find your starting point</h2>
        <div className="mt-8 border-t border-border">
          {STARTING_POINTS.map(({ who, start, detail, to }) => (
            <div key={who} className="grid gap-3 border-b border-border py-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-12">
              <div>
                <h3 className="card-title">{who}</h3>
                <p className="mt-1 text-sm text-muted-foreground">Start at: <span className="font-semibold text-foreground">{start}</span></p>
              </div>
              <div>
                <p className="text-muted-foreground"><BrandText text={detail} /></p>
                <Link to={to} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
                  {start === "Your next exam" ? "Browse all exams" : `${start.replace("Usually ", "")} exams`}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>

    <section aria-labelledby="levels-title" className="section-space border-b border-border bg-secondary/50">
      <div className="container px-5 md:px-8">
        <h2 id="levels-title" className="section-title">The four levels, in order</h2>
        <ol className="mt-10 space-y-12">
          {CIMA_LEVELS.map((lv, i) => {
            const exams = EXAM_GROUPS.find((g) => g.level === lv.id)?.exams ?? [];
            return (
              <li key={lv.id} className="grid gap-6 border-t-2 border-foreground pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-12">
                <div>
                  <p className="text-sm font-semibold text-primary">Level {i + 1} of 4</p>
                  <h3 className="mt-1 text-2xl font-bold tracking-tight">{lv.full}</h3>
                  <p className="mt-3 text-muted-foreground">{lv.who}</p>
                  <p className="mt-4 text-sm"><span className="text-muted-foreground">Completing it earns: </span><span className="font-semibold">{lv.award}</span></p>
                </div>
                <ul className="divide-y divide-border self-start border-y border-border bg-card">
                  {exams.map((exam) => (
                    <li key={exam.code}>
                      <Link to={`/courses/${exam.courseSlug}`} className="group flex items-center gap-4 px-4 py-3.5 hover:text-primary">
                        <span className="w-10 shrink-0 text-sm font-bold">{exam.code}</span>
                        <span className="min-w-0 flex-1 text-sm">{examName(exam)}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>

    <section aria-label="What Finatix does and does not cover" className="section-space bg-background">
      <div className="container grid gap-10 px-5 md:px-8 lg:grid-cols-2">
        <div>
          <h2 className="section-title">What sits outside the exams</h2>
          <p className="mt-4 text-muted-foreground">
            <BrandText text="You register with CIMA, pay CIMA's subscription and exam fees, and book each exam through CIMA. The CGMA designation also requires verified practical experience. Finatix provides the study courses only." />
          </p>
          <Link to="/why-cima" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
            More about the CIMA qualification<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <QualificationDisclosure />
      </div>
    </section>
    <FinalCTA />
  </Layout>
);

export default CimaJourney;
