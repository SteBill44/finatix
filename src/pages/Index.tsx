import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import JsonLd from "@/components/JsonLd";
import Hero from "@/components/home/Hero";
import ExamDirectory from "@/components/exams/ExamDirectory";
import PlatformExperience from "@/components/home/PlatformExperience";
import StudyWorkspacePreview from "@/components/home/StudyWorkspacePreview";
import WhyFinatix from "@/components/home/WhyFinatix";
import WhatIsCIMA from "@/components/home/WhatIsCIMA";
import WhereToStart from "@/components/home/WhereToStart";
import QualificationDisclosure from "@/components/credibility/QualificationDisclosure";
import FAQ from "@/components/home/FAQ";
import { HOME_FAQS } from "@/components/home/homeFaqs";
import FinalCTA from "@/components/home/FinalCTA";

const BASE_URL = "https://finatix.io";

const homepageSchemas = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Finatix",
    url: BASE_URL,
    logo: `${BASE_URL}/favicon.svg`,
    sameAs: ["https://twitter.com/Finatix"],
    description: "Independent CIMA study platform covering Certificate, Operational, Management and Strategic levels and case studies.",
    contactPoint: { "@type": "ContactPoint", contactType: "customer support", url: `${BASE_URL}/contact` },
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Finatix",
    url: BASE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${BASE_URL}/courses?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOME_FAQS.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  },
];

const Index = () => {
  return (
    <Layout>
      <SEOHead
        description="Independent study courses for all sixteen CIMA exams, Certificate to Strategic. Lessons in syllabus order, marked practice questions and flashcards. Certificate courses are free."
        keywords="CIMA, management accounting, CIMA training, CIMA courses, CIMA exam prep"
        canonicalUrl={BASE_URL}
      />
      <JsonLd schema={homepageSchemas} id="homepage-schema" />
      {/* home-type: section headings step down on phones so the headline stays largest */}
      <div className="home-type">
      <Hero />
      <ExamDirectory />
      <WhereToStart />
      <StudyWorkspacePreview />
      <PlatformExperience />
      <WhyFinatix />
      <WhatIsCIMA />
      <section aria-label="Independence" className="bg-background pt-14">
        <div className="container px-5 md:px-8">
          <QualificationDisclosure compact />
        </div>
      </section>
      <FAQ />
      <FinalCTA />
      </div>
    </Layout>
  );
};

export default Index;
