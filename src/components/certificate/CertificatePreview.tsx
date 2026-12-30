import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Share2, Printer } from "lucide-react";
import { toast } from "sonner";
import CertificateTemplate from "./CertificateTemplate";
import CertificateFrame from "./CertificateFrame";
import CertificateDownloadButton from "./CertificateDownloadButton";
import { useCertificatePDF } from "@/hooks/useCertificatePDF";
import { certificateFileStem, formatCertificateCourseTitle } from "@/lib/certificate";

interface CertificatePreviewProps {
  studentName: string;
  courseName: string;
  certificateNumber: string;
  issuedAt: string | Date;
  passedFinalExam?: boolean;
  courseSlug?: string | null;
}

const CertificatePreview = ({
  studentName,
  courseName,
  certificateNumber,
  issuedAt,
  passedFinalExam = false,
  courseSlug,
}: CertificatePreviewProps) => {
  const courseTitle = formatCertificateCourseTitle(courseName, courseSlug);
  const certificate = useMemo(
    () => ({
      studentName,
      courseName: courseTitle,
      certificateNumber,
      issuedAt,
      passedFinalExam,
      courseSlug,
    }),
    [studentName, courseTitle, certificateNumber, issuedAt, passedFinalExam, courseSlug],
  );
  const { certificateRef, isGenerating, downloadPDF, downloadImage } = useCertificatePDF({
    fileName: `${certificateFileStem(courseTitle)}-certificate.pdf`,
    certificate,
  });

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${courseTitle} Certificate`,
          text: `I've completed the ${courseTitle} course on Finatix!`,
          url: window.location.href,
        });
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          toast.error("Failed to share certificate");
        }
      }
    } else {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied to clipboard!");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-3 justify-center print:hidden">
        <CertificateDownloadButton
          onDownloadPDF={downloadPDF}
          onDownloadImage={downloadImage}
          isGenerating={isGenerating}
          variant="outline"
          size="sm"
        />
        <Button variant="outline" size="sm" onClick={handlePrint} className="gap-2">
          <Printer className="w-4 h-4" />
          Print
        </Button>
        <Button variant="outline" size="sm" onClick={handleShare} className="gap-2">
          <Share2 className="w-4 h-4" />
          Share
        </Button>
      </div>

      <div
        className="rounded-xl overflow-hidden shadow-xl border border-border bg-white print:shadow-none print:border-none print:rounded-none"
        data-certificate-container
      >
        <CertificateFrame>
          <CertificateTemplate
            ref={certificateRef}
            studentName={studentName}
            courseName={courseTitle}
            certificateNumber={certificateNumber}
            issuedAt={issuedAt}
            passedFinalExam={passedFinalExam}
            courseSlug={courseSlug}
          />
        </CertificateFrame>
      </div>

      <style>{`
        @page { size: A4 landscape; margin: 0; }
        @media print {
          body * { visibility: hidden; }
          .print\\:hidden { display: none !important; }
          [data-certificate-container],
          [data-certificate-container] * { visibility: visible; }
          [data-certificate-container] {
            position: absolute;
            left: 0;
            top: 0;
            width: 297mm;
            height: 210mm;
          }
        }
      `}</style>
    </div>
  );
};

export default CertificatePreview;
