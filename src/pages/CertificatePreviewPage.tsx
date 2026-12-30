import Layout from "@/components/layout/Layout";
import CertificatePreview from "@/components/certificate/CertificatePreview";

const CertificatePreviewPage = () => {
  const demoData = {
    studentName: "Amelia Clarke",
    courseName: "BA1 - Fundamentals of Business Economics",
    certificateNumber: "FTX-R3K8X2-M7YN4P",
    issuedAt: new Date("2026-12-29T12:00:00Z"),
    passedFinalExam: true,
    courseSlug: "ba1-business-economics",
  };

  return (
    <Layout>
      <div className="container max-w-5xl pt-24 pb-12">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Certificate Preview</h1>
          <p className="text-muted-foreground">
            This is how your completion certificate will look
          </p>
        </div>

        <CertificatePreview
          studentName={demoData.studentName}
          courseName={demoData.courseName}
          certificateNumber={demoData.certificateNumber}
          issuedAt={demoData.issuedAt}
          passedFinalExam={demoData.passedFinalExam}
          courseSlug={demoData.courseSlug}
        />
      </div>
    </Layout>
  );
};

export default CertificatePreviewPage;
