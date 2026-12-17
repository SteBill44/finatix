import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import InstructorProfiles from "@/components/credibility/InstructorProfiles";
import PassRateEvidenceCard from "@/components/credibility/PassRateEvidence";
import BusinessIdentity from "@/components/credibility/BusinessIdentity";
import { QualificationDisclosure } from "@/components/credibility/QualificationDisclosure";
import ExamDirectory from "@/components/exams/ExamDirectory";
import QualificationFacts from "@/components/home/QualificationFacts";
import FinalCTA from "@/components/home/FinalCTA";

/** Facts a visitor can check on the site itself; no learner numbers or results. */
const AT_A_GLANCE = [
  { title: "Independent provider", detail: "CIMA sets the exams and awards the qualification" },
  { title: "All sixteen exams", detail: "Certificate through to the Strategic Case Study" },
  { title: "Free Certificate level", detail: "BA1 to BA4 open with a free account" },
  { title: "One study account", detail: "Lessons, practice and progress kept together" },
];

const PRINCIPLES = [
  { title: "Open to start", body: "The four Certificate courses are free with an account, so you can begin studying before you pay for anything." },
  { title: "Organised study", body: "Lessons, marked practice questions, flashcards and your saved progress sit in one place, so you always know where you stopped." },
  { title: "Plain about what we are", body: "Finatix is a study provider. CIMA confirms exemptions, runs the exams and charges its own exam fees separately." },
];

export default function About() {
  return (
    <Layout>
      <SEOHead title="About Finatix" description="Finatix is an independent digital CIMA learning platform, bringing all sixteen exams and your study progress into one place." canonicalUrl="/about" />

      <section className="public-hero">
        <div className="container px-5 md:px-8">
          <p className="eyebrow">About Finatix</p>
          <h1 className="public-title">A better place<br /><span className="text-primary">to focus.</span></h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">Finatix brings the whole CIMA qualification into one connected study platform. Built for the exam you're working towards — and the person you're becoming.</p>
          <Button asChild trace className="mt-7"><Link to="/courses">Explore the exams<ArrowUpRight /></Link></Button>
        </div>
      </section>

      <QualificationFacts />

      <section className="section-space border-b border-border">
        <div className="container grid gap-12 px-5 md:px-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="eyebrow">Our story</p>
            <h2 className="section-title max-w-md">Serious study.<br />Thoughtful technology.</h2>
            <div className="mt-6 space-y-5 text-muted-foreground">
              <p>Studying for CIMA takes commitment. Finding your materials, remembering where you stopped and keeping track of results shouldn't make it harder.</p>
              <p>Our courses follow the qualification's four levels, from Certificate to Strategic. Lessons, practice, personal notes and saved progress live together, so your study stays organised.</p>
              <p>We are an independent study provider. CIMA sets the exams, confirms exemptions and awards the qualification; Finatix provides your study workspace.</p>
            </div>
          </div>
          <aside aria-label="Finatix at a glance" className="self-start border-t-2 border-primary bg-card p-6 lg:p-8">
            <h3 className="text-sm font-semibold text-foreground">Finatix at a glance</h3>
            <dl className="mt-5 divide-y divide-border">
              {AT_A_GLANCE.map(({ title, detail }) => (
                <div key={title} className="py-4 first:pt-0 last:pb-0">
                  <dt className="font-medium text-foreground">{title}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground">{detail}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </section>

      <section className="section-space border-b border-border bg-secondary/40">
        <div className="container px-5 md:px-8">
          <p className="eyebrow">What we stand for</p>
          <h2 className="section-title max-w-xl">Study that respects your time.</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {PRINCIPLES.map(({ title, body }) => (
              <div key={title} className="border-t border-foreground pt-5">
                <h3 className="text-lg font-semibold text-foreground">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ExamDirectory standalone />
      <InstructorProfiles intro="Meet the people behind the course material." />
      <PassRateEvidenceCard className="container mb-8" />

      <section className="section-space border-t border-border bg-secondary/40">
        <div className="container grid gap-10 px-5 md:px-8 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Here to help</p>
            <h2 className="section-title">Get to know<br />who you're studying with.</h2>
            <Button asChild trace variant="outline" className="mt-7"><Link to="/contact">Contact Finatix<ArrowUpRight /></Link></Button>
          </div>
          <div><BusinessIdentity /><div className="mt-6"><QualificationDisclosure /></div></div>
        </div>
      </section>

      <FinalCTA />
    </Layout>
  );
}
