import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HOME_FAQS } from "@/components/home/homeFaqs";
import { BrandText } from "@/components/BrandName";

const FAQ = () => (
  <section aria-labelledby="faq-heading" className="bg-background section-space">
    <div className="container mx-auto grid gap-12 px-5 md:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
      <div>
        <h2 id="faq-heading" className="section-title text-foreground">Common questions</h2>
        <p className="lede mt-4"><BrandText text="Levels, cost, exam fees and how Finatix relates to CIMA." /></p>
      </div>
      <Accordion type="single" collapsible className="border-t border-foreground/80">
        {HOME_FAQS.map((faq, i) => (
          <AccordionItem key={faq.question} value={`item-${i}`} className="border-b border-border">
            <AccordionTrigger className="py-5 text-left text-base font-medium text-foreground hover:no-underline"><BrandText text={faq.question} /></AccordionTrigger>
            <AccordionContent className="pb-5 leading-relaxed text-muted-foreground"><BrandText text={faq.answer} /></AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  </section>
);

export default FAQ;
