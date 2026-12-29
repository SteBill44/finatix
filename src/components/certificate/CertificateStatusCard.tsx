import { Link, useNavigate } from "react-router-dom";
import { Award, CheckCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCertificateStatus } from "@/hooks/useCertificateStatus";
import { useGenerateCertificate } from "@/hooks/useCertificates";
import { CERTIFICATE_REQUIREMENT } from "@/lib/certificateRule";
import { formatDate } from "@/lib/formatDate";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errorHandling";
import { BrandText } from "@/components/BrandName";

interface Props {
  courseId: string;
  courseSlug?: string | null;
  courseTitle?: string;
}

export const CertificateStatusCard = ({ courseId, courseSlug, courseTitle }: Props) => {
  const navigate = useNavigate();
  const status = useCertificateStatus(courseId, courseSlug);
  const generate = useGenerateCertificate();

  if (status.isLoading || status.state === undefined) {
    return (
      <Card className="p-5" aria-busy="true" aria-label="Loading certificate status">
        <p className="text-sm text-muted-foreground">Checking certificate eligibility…</p>
      </Card>
    );
  }

  const claim = async () => {
    try {
      await generate.mutateAsync(courseId);
      toast.success("Your certificate is ready.");
      navigate("/certificates");
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not issue the certificate"));
    }
  };

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          {status.state === "issued" ? (
            <CheckCircle className="h-5 w-5 text-primary" />
          ) : (
            <Award className="h-5 w-5 text-primary" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground break-words">
            {courseTitle ? `${courseTitle} certificate` : "Course certificate"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground break-words"><BrandText text={CERTIFICATE_REQUIREMENT} /></p>

          {status.state === "issued" && (
            <p className="mt-3 text-sm text-foreground break-words">
              Issued{status.issuedAt ? ` on ${formatDate(status.issuedAt)}` : ""}.
            </p>
          )}
          {status.state === "lessons_incomplete" && (
            <p className="mt-3 text-sm text-muted-foreground break-words">
              {status.lessonsCompleted} of {status.lessonsTotal} lessons complete.
              {status.finalExamRequired ? " Pass the final exam after you finish every lesson." : ""}
            </p>
          )}
          {status.state === "final_exam_required" && (
            <p className="mt-3 text-sm text-muted-foreground break-words">
              Every lesson is complete. Pass the final exam to claim this certificate.
            </p>
          )}
          {status.state === "eligible" && (
            <p className="mt-3 text-sm text-foreground break-words">
              You have met the requirements. Claim your certificate to add it to your gallery.
            </p>
          )}
          {status.state === "unknown" && (
            <p className="mt-3 text-sm text-muted-foreground break-words">
              The final exam could not be checked just now. Try again in a moment.
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {status.state === "issued" && (
              <Button asChild>
                <Link to="/certificates">View certificate</Link>
              </Button>
            )}
            {status.state === "eligible" && (
              <Button onClick={claim} disabled={generate.isPending}>
                {generate.isPending ? "Issuing…" : "Claim certificate"}
              </Button>
            )}
            {status.state === "final_exam_required" && status.finalExamId && (
              <Button onClick={() => navigate(`/mock-exam/${status.finalExamId}`)}>
                Sit the final exam
              </Button>
            )}
            {status.state === "unknown" && (
              <Button variant="outline" onClick={() => window.location.reload()}>
                Try again
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};
