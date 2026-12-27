import { useState } from "react";
import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import JsonLd from "@/components/JsonLd";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Mail,
  Clock,
  Send,
  PlayCircle,
  CheckCircle2,
  BarChart3,
  BookOpen,
  CircleHelp,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { contactSchema, validateForm } from "@/lib/validation";
import { COMPANY, mailto } from "@/lib/company";
import BusinessIdentity from "@/components/credibility/BusinessIdentity";
import { POLICY } from "@/lib/catalogue";

type ContactField = "name" | "email" | "subject" | "message";

// Matches the limits in contactSchema, so the browser stops at the same point
// the validation would.
const MAX_LENGTH: Record<ContactField, number> = { name: 100, email: 255, subject: 200, message: 2000 };
const FIELD_ORDER: ContactField[] = ["name", "email", "subject", "message"];

const Contact = () => {
  const [formData, setFormData] = useState<Record<ContactField, string>>({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>({});
  const [handedOver, setHandedOver] = useState(false);

  const setField = (field: ContactField, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setHandedOver(false);
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const fieldProps = (field: ContactField) => ({
    id: `contact-${field}`,
    name: field,
    value: formData[field],
    maxLength: MAX_LENGTH[field],
    required: true,
    "aria-required": true,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `contact-${field}-error` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField(field, e.target.value),
  });

  const fieldError = (field: ContactField) =>
    errors[field] ? (
      <p id={`contact-${field}-error`} className="mt-1.5 text-sm text-destructive">
        {errors[field]}
      </p>
    ) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateForm(contactSchema, formData);
    if (result.success === false) {
      setErrors(result.errors);
      setHandedOver(false);
      const firstInvalid = FIELD_ORDER.find((field) => result.errors[field]);
      if (firstInvalid) document.getElementById(`contact-${firstInvalid}`)?.focus();
      return;
    }
    setErrors({});
    const { name, email, subject, message } = result.data;
    // Opens the visitor's own email app with the message ready to send, so a
    // message is never silently lost and we never claim it was delivered.
    window.location.href = mailto(COMPANY.contactEmail, subject, `${message}\n\n---\nFrom: ${name} (${email})`);
    setHandedOver(true);
  };

  const faqs = [
    {
      question: "How do I access my courses after purchase?",
      answer: "Once you complete your purchase, you'll receive an email with login credentials. You can then access all your courses from the Student Dashboard. All content is available immediately."
    },
    {
      question: "Can I study on mobile devices?",
      answer: "Yes! Our platform is fully responsive and optimized for mobile learning. You can study on any device - phone, tablet, or computer. All your progress syncs automatically across devices."
    },
    {
      question: "What's included in the mock exams?",
      answer: "Mock exams are Finatix-written papers sat under timed conditions in the exam-style format. They are not past CIMA papers and are not set or approved by CIMA. Each mock includes an explanation for every question, performance analytics and weak-area identification."
    },
    {
      question: "What do I get with Finatix?",
      answer: "Finatix brings syllabus-organised lessons, practice and saved progress together in one account. Each exam page lists its resources and access options. CIMA registration, subscription and exam fees are paid separately to AICPA & CIMA."
    },
    {
      question: "Do you offer refunds?",
      answer: POLICY.refundText
    },
    {
      question: "Is my data secure?",
      answer: "Absolutely. We use industry-standard encryption and security practices to protect your data. We're GDPR compliant and never share your information with third parties."
    },
  ];

  return (
    <Layout>
      <SEOHead 
        title="Contact Us"
        description="Get in touch with the Finatix team for help with your CIMA training, technical support or course inquiries."
        keywords="contact Finatix, CIMA support, help, customer service"
        canonicalUrl="/contact"
      />
      <JsonLd
        id="local-business-jsonld"
        schema={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: COMPANY.name,
          url: COMPANY.website,
          email: COMPANY.contactEmail,
          contactPoint: [
            {
              "@type": "ContactPoint",
              contactType: "customer support",
              email: COMPANY.supportEmail,
              availableLanguage: "English",
            },
          ],
          openingHoursSpecification: [
            {
              "@type": "OpeningHoursSpecification",
              dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
              opens: "09:00",
              closes: "17:00",
            },
          ],
        }}
      />
      <section className="public-hero"><div className="container px-5 md:px-8"><h1 className="public-title">Contact Finatix</h1><p className="lede mt-5">Ask us about a course, your account or access to something you have bought.</p><p className="mt-3 text-sm text-muted-foreground">{COMPANY.responseTime} · {COMPANY.supportHours}</p></div></section>

      {/* Contact Section */}
      <section className="section-space">
        <div className="container mx-auto px-5 md:px-8 overflow-hidden">
          <div className="grid lg:grid-cols-2 gap-12">
            {/* Contact Form */}
            <div>
              <h2 className="text-2xl font-bold text-foreground mb-6">Send Us a Message</h2>
              <p className="mb-6 text-sm text-muted-foreground">
                This form writes the email for you. It opens in your own email app and is only sent when you press send there.
              </p>
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-sm font-medium text-foreground mb-2">Name</label>
                    <Input {...fieldProps("name")} autoComplete="name" placeholder="Your name" />
                    {fieldError("name")}
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-sm font-medium text-foreground mb-2">Email</label>
                    <Input {...fieldProps("email")} type="email" autoComplete="email" placeholder="your@email.com" />
                    {fieldError("email")}
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-sm font-medium text-foreground mb-2">Subject</label>
                  <Input {...fieldProps("subject")} placeholder="How can we help?" />
                  {fieldError("subject")}
                </div>
                <div>
                  <label htmlFor="contact-message" className="block text-sm font-medium text-foreground mb-2">Message</label>
                  <Textarea {...fieldProps("message")} placeholder="Tell us more about your question..." rows={6} />
                  <div className="mt-1.5 flex items-start justify-between gap-4">
                    <div>{fieldError("message")}</div>
                    <p className="flex-shrink-0 text-xs text-muted-foreground">
                      {formData.message.length} / {MAX_LENGTH.message}
                    </p>
                  </div>
                </div>
                <Button trace type="submit" size="lg" className="gap-2">
                  <Send className="w-5 h-5" />
                  Open in my email app
                </Button>
                <div role="status" aria-live="polite">
                  {handedOver && (
                    <p className="border-l-2 border-primary bg-secondary px-3 py-2 text-sm text-foreground">
                      Your message has not been sent yet. Press send in your email app to finish. If nothing opened,
                      email us at{" "}
                      <a href={`mailto:${COMPANY.contactEmail}`} className="font-medium text-primary underline underline-offset-2">
                        {COMPANY.contactEmail}
                      </a>
                      .
                    </p>
                  )}
                </div>
              </form>
            </div>

            {/* Contact Info */}
            <div className="space-y-8">
              <h2 className="text-2xl font-bold text-foreground mb-6">Contact Information</h2>
              
              <div className="space-y-6">
                <div className="flex items-start gap-4 p-6 bg-card rounded-md border border-border">
                  <div className="w-12 h-12 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Mail className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Email</h3>
                    <p className="text-muted-foreground">
                      General enquiries:{" "}
                      <a href={`mailto:${COMPANY.contactEmail}`} className="text-primary hover:underline">
                        {COMPANY.contactEmail}
                      </a>
                    </p>
                    <p className="text-muted-foreground">
                      Account and course help:{" "}
                      <a href={`mailto:${COMPANY.supportEmail}`} className="text-primary hover:underline">
                        {COMPANY.supportEmail}
                      </a>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4 p-6 bg-card rounded-md border border-border">
                  <div className="w-12 h-12 rounded-md bg-secondary flex items-center justify-center flex-shrink-0">
                    <Clock className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">When we're around</h3>
                    <p className="text-muted-foreground">{COMPANY.supportHours}</p>
                    <p className="text-muted-foreground">{COMPANY.responseTime}</p>
                  </div>
                </div>

                <BusinessIdentity compact />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-space border-t border-border bg-secondary/30"><div className="container grid gap-10 px-5 md:px-8 lg:grid-cols-[1fr_1.2fr]"><h2 className="section-title">A quick answer<br />might be here.</h2><Accordion type="single" collapsible className="border-t border-border">{faqs.map((faq, i) => <AccordionItem key={faq.question} value={`faq-${i}`}><AccordionTrigger className="text-left font-medium">{faq.question}</AccordionTrigger><AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent></AccordionItem>)}</Accordion></div></section>
    </Layout>
  );
};

export default Contact;
