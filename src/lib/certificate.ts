/**
 * Shared certificate display rules. Every surface that draws a certificate
 * reads from here so preview, gallery, verify and downloads cannot drift.
 */
import { paperByCourseSlug } from "@/lib/papers";

export {
  CERTIFICATE_NUMBER_ALPHABET,
  CERTIFICATE_NUMBER_PATTERN,
  generateCertificateNumber,
  isIssuedCertificateNumber,
} from "../../supabase/functions/_shared/certificateNumber.ts";

/** Current visual template. Stored on each newly issued row. */
export const CERTIFICATE_TEMPLATE_VERSION = "sidebar-1";

/** Public site origin used on every QR code, including local previews. */
export const CERTIFICATE_VERIFY_ORIGIN = "https://finatix.io";

export const CERTIFICATE_DISCLAIMER =
  "Finatix is an independent study provider. This certificate is not a CIMA qualification, exam result, membership or professional designation, and carries no exemption from any CIMA exam.";

export const CERTIFICATE_PASSED_LINE = "and passed its final assessment on the Finatix platform";

/** Design canvas matching the Sidebar mockup (A4 landscape at 5×). */
export const CERTIFICATE_WIDTH = 1485;
export const CERTIFICATE_HEIGHT = 1050;

export interface CertificateSnapshotFields {
  holder_name?: string | null;
  course_title?: string | null;
  template_version?: string | null;
  passed_final_exam?: boolean | null;
}

export interface CertificateLiveFallback {
  holderName?: string | null;
  courseTitle?: string | null;
  courseSlug?: string | null;
}

export interface ResolvedCertificateView {
  studentName: string;
  courseTitle: string;
  courseSlug: string | null;
  templateVersion: string;
  passedFinalExam: boolean;
}

export function certificateVerifyUrl(certificateNumber: string): string {
  return `${CERTIFICATE_VERIFY_ORIGIN}/verify?cert=${encodeURIComponent(certificateNumber.trim())}`;
}

/**
 * Course line on the certificate: exam code, en dash, title.
 * Leaves a title that already starts with a code unchanged apart from the dash.
 */
export function formatCertificateCourseTitle(title: string, courseSlug?: string | null): string {
  const trimmed = title.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  const prefixed = trimmed.match(/^([A-Za-z]{1,3}\d?)\s*[-–—:]\s*(.+)$/);
  if (prefixed) {
    return `${prefixed[1].toUpperCase()} – ${prefixed[2]}`;
  }

  const paper = paperByCourseSlug(courseSlug ?? undefined);
  if (paper) {
    const withoutCode = trimmed.replace(new RegExp(`^${paper.code}\\s+`, "i"), "").trim();
    return `${paper.code} – ${withoutCode || trimmed}`;
  }

  return trimmed;
}

/**
 * Prefer the snapshot stored at issue time. Existing rows without those
 * columns (or with nulls) fall back to the live profile and course title.
 * The passed-assessment line is shown only when the snapshot says the final
 * exam was passed; a missing flag is treated as not passed.
 */
export function resolveCertificateView(
  snapshot: CertificateSnapshotFields | null | undefined,
  live: CertificateLiveFallback = {},
): ResolvedCertificateView {
  const studentName =
    snapshot?.holder_name?.trim() || live.holderName?.trim() || "Certificate Holder";
  const rawTitle = snapshot?.course_title?.trim() || live.courseTitle?.trim() || "";
  const courseSlug = live.courseSlug ?? null;
  return {
    studentName,
    courseTitle: formatCertificateCourseTitle(rawTitle, courseSlug),
    courseSlug,
    templateVersion: snapshot?.template_version?.trim() || CERTIFICATE_TEMPLATE_VERSION,
    passedFinalExam: snapshot?.passed_final_exam === true,
  };
}

export function certificateFileStem(courseTitle: string): string {
  const cleaned = courseTitle
    .replace(/^[A-Z0-9]+\s*[-–—]\s*/i, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "certificate";
}
