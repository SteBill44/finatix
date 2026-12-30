import { COMPANY } from "@/lib/company";
import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import SEOHead from "@/components/SEOHead";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Home } from "lucide-react";
import { BrandText } from "@/components/BrandName";

const PrivacyPolicy = () => {
  return (
    <Layout>
      <SEOHead
        title="Privacy Policy"
        description="How Finatix collects, uses and protects your personal data when you use our CIMA training platform."
        canonicalUrl="/privacy"
      />
        <div className="container mx-auto px-4 pt-24 pb-16 max-w-4xl">
        {/* Breadcrumb */}
        <Breadcrumb className="mb-6">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/" className="flex items-center gap-1">
                  <Home className="h-4 w-4" />
                  Home
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Privacy Policy</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <h1 className="mb-8 text-4xl font-bold">Privacy policy</h1>
        <p className="text-muted-foreground mb-8">Last updated: 29 December 2026</p>

        <div className="prose prose-lg dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">1. Introduction</h2>
            <p className="text-muted-foreground">
              <BrandText text='Finatix ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our learning management system and related services.' />
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">2. Information We Collect</h2>
            <h3 className="text-xl font-medium mb-2">Personal Information</h3>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Name and email address when you create an account</li>
              <li>CIMA registration details if provided</li>
              <li>Payment information for course purchases</li>
              <li>Profile information you choose to share</li>
              <li>Your marketing email choice, including whether you opted in, when you chose, the wording shown, and where you gave or withdrew consent</li>
            </ul>
            <h3 className="text-xl font-medium mb-2 mt-4">Usage Information</h3>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Course progress and completion data</li>
              <li>Quiz and exam results</li>
              <li>Time spent on lessons and modules</li>
              <li>Device and browser information</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">3. How We Use Your Information</h2>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>To provide and maintain our services</li>
              <li>To personalize your learning experience</li>
              <li>To process transactions and send related information</li>
              <li>To send you updates about your courses and progress</li>
              <li>To respond to your comments and questions</li>
              <li>To improve our platform and develop new features</li>
            </ul>
            <h3 className="text-xl font-medium mb-2 mt-4">Marketing emails</h3>
            <p className="text-muted-foreground">
              <BrandText text="Finatix will only send marketing emails about courses, offers and study tips if you opt in. The opt-in is optional, unticked by default, and is not a condition of creating an account or buying a course. We rely on your consent for this marketing. You can withdraw consent at any time in your account settings or by using the unsubscribe link in a marketing email. Unsubscribing does not stop account, purchase, security or study emails that we need to send to provide the service. If you do not opt in, we keep a record that marketing consent was not given so we do not email you for marketing." />
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">4. Data Sharing and Disclosure</h2>
            <p className="text-muted-foreground">
              We do not sell your personal information. We may share your information with:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2 mt-2">
              <li>Service providers who assist in operating our platform</li>
              <li>Professional bodies (e.g., CIMA) for certification verification</li>
              <li>Law enforcement when required by law</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">5. Data Security</h2>
            <p className="text-muted-foreground">
              We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">6. Your Rights</h2>
            <p className="text-muted-foreground">You have the right to:</p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2 mt-2">
              <li>Access your personal data</li>
              <li>Correct inaccurate data</li>
              <li>Request deletion of your data</li>
              <li>Object to processing of your data</li>
              <li>Withdraw marketing consent at any time, without affecting your account</li>
              <li>Data portability</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">7. Contact Us</h2>
            <p className="text-muted-foreground">
              If you have questions about this Privacy Policy, please contact us at{" "}
              <a href={`mailto:${COMPANY.privacyEmail}`} className="text-primary hover:underline">
                {COMPANY.privacyEmail}
              </a>
            </p>
          </section>
        </div>
      </div>
    </Layout>
  );
};

export default PrivacyPolicy;
