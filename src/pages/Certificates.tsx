import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Award, Calendar, Eye, Search, ExternalLink, FileX, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth-context";
import { useQuery } from "@tanstack/react-query";
import { formatDate } from "@/lib/formatDate";
import { profileDisplayName } from "@/lib/profile";
import CertificateTemplate from "@/components/certificate/CertificateTemplate";
import CertificateFrame from "@/components/certificate/CertificateFrame";
import CertificateDownloadButton from "@/components/certificate/CertificateDownloadButton";
import { useCertificatePDF } from "@/hooks/useCertificatePDF";
import {
  certificateFileStem,
  formatCertificateCourseTitle,
  resolveCertificateView,
} from "@/lib/certificate";
import { EmptyState } from "@/components/EmptyState";
import { CERTIFICATE_MEANING } from "@/lib/claims";
import { CERTIFICATE_REQUIREMENT } from "@/lib/certificateRule";
import { useEnrollments } from "@/hooks/useStudentProgress";
import { useCourseAccess } from "@/hooks/useCourseAccess";
import { CertificateStatusCard } from "@/components/certificate/CertificateStatusCard";
import { BrandText } from "@/components/BrandName";

interface Certificate {
  id: string;
  course_id: string;
  certificate_number: string;
  issued_at: string;
  holder_name?: string | null;
  course_title?: string | null;
  template_version?: string | null;
  passed_final_exam?: boolean | null;
  course: {
    title: string;
    slug: string;
  };
}

interface CertificateWithProfile extends Certificate {
  profile: {
    full_name: string | null;
  } | null;
}

const CertificateDownloadDialog = ({
  certificate,
  userName,
  open,
  onOpenChange,
}: {
  certificate: Certificate;
  userName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const view = resolveCertificateView(certificate, {
    holderName: userName,
    courseTitle: certificate.course.title,
    courseSlug: certificate.course.slug,
  });
  const { certificateRef, isGenerating, downloadPDF, downloadImage } = useCertificatePDF({
    fileName: `${certificateFileStem(view.courseTitle)}-certificate.pdf`,
    certificate: {
      studentName: view.studentName,
      courseName: view.courseTitle,
      certificateNumber: certificate.certificate_number,
      issuedAt: certificate.issued_at,
      passedFinalExam: view.passedFinalExam,
      courseSlug: view.courseSlug,
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            Download Certificate
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg overflow-hidden border">
            <CertificateFrame>
              <CertificateTemplate
                ref={certificateRef}
                studentName={view.studentName}
                courseName={view.courseTitle}
                certificateNumber={certificate.certificate_number}
                issuedAt={certificate.issued_at}
                passedFinalExam={view.passedFinalExam}
                courseSlug={view.courseSlug}
              />
            </CertificateFrame>
          </div>
          <div className="flex justify-end">
            <CertificateDownloadButton
              onDownloadPDF={downloadPDF}
              onDownloadImage={downloadImage}
              isGenerating={isGenerating}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const Certificates = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCertificate, setSelectedCertificate] = useState<CertificateWithProfile | null>(null);

  const { data: profile } = useQuery({
    queryKey: ["user-profile", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("full_name, first_name, last_name")
        .eq("user_id", user.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  const { data: enrollments } = useEnrollments();
  const { hasAccess } = useCourseAccess();
  const { data: certificates, isLoading } = useQuery({
    queryKey: ["user-certificates", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const withSnapshot = await supabase
        .from("certificates")
        .select(`
          id,
          course_id,
          certificate_number,
          issued_at,
          holder_name,
          course_title,
          template_version,
          passed_final_exam,
          course:courses(title, slug)
        `)
        .eq("user_id", user.id)
        .order("issued_at", { ascending: false });

      if (!withSnapshot.error) return withSnapshot.data as Certificate[];

      // Existing databases without the snapshot columns still list certificates.
      const fallback = await supabase
        .from("certificates")
        .select(`
          id,
          course_id,
          certificate_number,
          issued_at,
          course:courses(title, slug)
        `)
        .eq("user_id", user.id)
        .order("issued_at", { ascending: false });

      if (fallback.error) throw fallback.error;
      return fallback.data as Certificate[];
    },
    enabled: !!user,
  });

  const userName = profileDisplayName(profile, "Certificate Holder");

  const filteredCertificates = certificates?.filter((cert) => {
    const query = searchQuery.toLowerCase();
    const title = cert.course_title || cert.course.title;
    return (
      cert.certificate_number.toLowerCase().includes(query) ||
      title.toLowerCase().includes(query)
    );
  });

  const claimableCourses = useMemo(() => {
    const issuedIds = new Set((certificates ?? []).map((cert) => cert.course_id));
    return (enrollments ?? []).filter(
      (enrollment) =>
        enrollment.completed_at &&
        !issuedIds.has(enrollment.course_id) &&
        hasAccess(enrollment.course_id, enrollment.courses?.price),
    );
  }, [certificates, enrollments, hasAccess]);

  if (!user) {
    return (
      <Layout>
        <div className="container max-w-4xl py-10 lg:py-12">
          <div className="text-center">
            <Award className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">
              Sign in to view your certificates
            </h1>
            <p className="text-muted-foreground mb-6">
              You need to be logged in to access your certificate gallery.
            </p>
            <Button onClick={() => navigate("/auth")}>Sign In</Button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container max-w-4xl py-10 lg:py-12">
        <div className="page-header">
          <h1 className="text-foreground">Your certificates</h1>
          <p>
            <BrandText text="View, download and share the certificates for Finatix courses you have completed." />
          </p>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground break-words">
            <BrandText text={CERTIFICATE_REQUIREMENT} />
          </p>
          <p className="mx-auto mt-3 max-w-2xl text-xs text-muted-foreground break-words">
            <BrandText text={`${CERTIFICATE_MEANING.is} ${CERTIFICATE_MEANING.isNot}`} />
          </p>
        </div>

        {claimableCourses.length > 0 && (
          <div className="mb-8 space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Certificates to finish</h2>
            {claimableCourses.map((enrollment) => (
              <CertificateStatusCard
                key={enrollment.course_id}
                courseId={enrollment.course_id}
                courseSlug={enrollment.courses.slug}
                courseTitle={enrollment.courses.title}
              />
            ))}
          </div>
        )}

        {/* Search */}
        <div className="relative mb-8">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by course name or certificate number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {isLoading ? (
          <div className="grid gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <Skeleton className="w-12 h-12 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                    <Skeleton className="h-9 w-20" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredCertificates && filteredCertificates.length > 0 ? (
          <div className="grid gap-4">
            {filteredCertificates.map((cert) => (
              <Card
                key={cert.id}
                className="group hover:border-primary/50 transition-colors"
              >
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Award className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground mb-1 break-words">
                        {formatCertificateCourseTitle(cert.course_title || cert.course.title, cert.course.slug)}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(cert.issued_at)}
                        </div>
                        <Badge variant="outline" className="text-xs font-mono">
                          {cert.certificate_number}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          navigate(`/verify?cert=${cert.certificate_number}`)
                        }
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        View
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => setSelectedCertificate({
                          ...cert,
                          profile: { full_name: userName }
                        })}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Download
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={FileX}
                title={searchQuery ? "No certificates found" : "No certificates yet"}
                description={
                  searchQuery
                    ? "Try adjusting your search query."
                    : "Complete every lesson and pass the final exam, where the course has one, then claim your certificate here."
                }
                action={
                  !searchQuery
                    ? { label: "Browse Courses", onClick: () => navigate("/courses") }
                    : undefined
                }
              />
            </CardContent>
          </Card>
        )}

        {/* Verify another certificate link */}
        <div className="mt-8 text-center">
          <Button
            variant="ghost"
            onClick={() => navigate("/verify")}
            className="text-muted-foreground hover:text-foreground"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Verify another certificate
          </Button>
        </div>
      </div>

      {/* Download Dialog */}
      {selectedCertificate && (
        <CertificateDownloadDialog
          certificate={selectedCertificate}
          userName={userName}
          open={!!selectedCertificate}
          onOpenChange={(open) => !open && setSelectedCertificate(null)}
        />
      )}
    </Layout>
  );
};

export default Certificates;
