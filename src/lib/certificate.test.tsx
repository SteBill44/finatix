import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  CERTIFICATE_PASSED_LINE,
  CERTIFICATE_TEMPLATE_VERSION,
  certificateVerifyUrl,
  formatCertificateCourseTitle,
  generateCertificateNumber,
  resolveCertificateView,
} from "./certificate";
import CertificateTemplate from "@/components/certificate/CertificateTemplate";
import { buildCertificatePdf } from "./certificatePdf";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

const font = (name: string) => new Uint8Array(readFileSync(join(process.cwd(), "src/assets/fonts", name)));

describe("certificate display rules", () => {
  it("always points the QR code at the public verify address", () => {
    expect(certificateVerifyUrl("FTX-R3K8X2-M7YN4P")).toBe(
      "https://finatix.io/verify?cert=FTX-R3K8X2-M7YN4P",
    );
    expect(read("src/components/certificate/CertificateTemplate.tsx")).not.toContain("window.location.origin");
  });

  it("keeps the course code in front of the title", () => {
    expect(formatCertificateCourseTitle("BA1 - Fundamentals of Business Economics")).toBe(
      "BA1 – Fundamentals of Business Economics",
    );
    expect(formatCertificateCourseTitle("Fundamentals of Business Economics", "ba1-business-economics")).toBe(
      "BA1 – Fundamentals of Business Economics",
    );
    expect(read("src/components/certificate/CertificateTemplate.tsx")).not.toMatch(
      /replace\(\/\^\[A-Z\]\+\\d\+/,
    );
  });

  it("prefers the issue-time snapshot and falls back for older rows", () => {
    expect(
      resolveCertificateView(
        {
          holder_name: "Amelia Clarke",
          course_title: "BA1 - Fundamentals of Business Economics",
          template_version: "sidebar-1",
          passed_final_exam: true,
        },
        { holderName: "Changed Name", courseTitle: "New title" },
      ),
    ).toEqual({
      studentName: "Amelia Clarke",
      courseTitle: "BA1 – Fundamentals of Business Economics",
      courseSlug: null,
      templateVersion: "sidebar-1",
      passedFinalExam: true,
    });

    expect(
      resolveCertificateView(
        { holder_name: null, course_title: null, passed_final_exam: null },
        {
          holderName: "Alex Student",
          courseTitle: "Operational Case Study",
          courseSlug: "ocs-operational-case-study",
        },
      ),
    ).toMatchObject({
      studentName: "Alex Student",
      courseTitle: "OCS – Operational Case Study",
      passedFinalExam: false,
      templateVersion: CERTIFICATE_TEMPLATE_VERSION,
    });
  });

  it("issues hard-to-guess FTX numbers", () => {
    const numbers = new Set(Array.from({ length: 40 }, () => generateCertificateNumber()));
    expect(numbers.size).toBe(40);
    for (const value of numbers) {
      expect(value).toMatch(/^FTX-[A-HJ-NP-Z2-9]{6}-[A-HJ-NP-Z2-9]{6}$/);
    }
    const src = read("supabase/functions/generate-certificate/index.ts");
    expect(src).toContain("generateCertificateNumber");
    expect(src).toContain("holder_name");
    expect(src).toContain("course_title");
    expect(src).toContain("template_version");
    expect(src).toContain("passed_final_exam");
    expect(src).not.toContain("Date.now().toString(36)");
    expect(src).not.toContain("CIMA-${");
  });
});

describe("certificate template", () => {
  it("shows the assessment line only after a passed final exam", () => {
    const { rerender, container } = render(
      <CertificateTemplate
        studentName="Amelia Clarke"
        courseName="BA1 - Fundamentals of Business Economics"
        certificateNumber="FTX-R3K8X2-M7YN4P"
        issuedAt="2026-12-29T12:00:00Z"
        passedFinalExam
      />,
    );
    expect(container.querySelector(".fx-cert-student")?.textContent).toBe("Amelia Clarke");
    expect(container.querySelector(".fx-cert-course")?.textContent).toContain("BA1 –");
    expect(screen.getByText(CERTIFICATE_PASSED_LINE)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Verify this certificate" })).toHaveAttribute(
      "href",
      "https://finatix.io/verify?cert=FTX-R3K8X2-M7YN4P",
    );

    rerender(
      <CertificateTemplate
        studentName="Alexandria Josephine Montgomery-Fitzwilliam Okonkwo"
        courseName="BA4 - Fundamentals of Ethics, Corporate Governance and Business Law"
        certificateNumber="FTX-R3K8X2-M7YN4P"
        issuedAt="2026-12-29T12:00:00Z"
        passedFinalExam={false}
      />,
    );
    expect(screen.queryByText(CERTIFICATE_PASSED_LINE)).not.toBeInTheDocument();
    expect(container.querySelector(".fx-cert-student")?.textContent).toBe(
      "Alexandria Josephine Montgomery-Fitzwilliam Okonkwo",
    );
  });
});

describe("certificate PDF", () => {
  it("embeds selectable text rather than a screenshot", async () => {
    const bytes = await buildCertificatePdf(
      {
        studentName: "Amelia Clarke",
        courseName: "BA1 - Fundamentals of Business Economics",
        certificateNumber: "FTX-R3K8X2-M7YN4P",
        issuedAt: "2026-12-29T12:00:00Z",
        passedFinalExam: true,
      },
      {
        regular: font("Inter-Regular.ttf"),
        medium: font("Inter-Medium.ttf"),
        semibold: font("Inter-SemiBold.ttf"),
        bold: font("Inter-Bold.ttf"),
      },
    );
    const pdf = Buffer.from(bytes).toString("latin1");
    expect(pdf.startsWith("%PDF")).toBe(true);
    expect(pdf).not.toContain("/Subtype /Image");
    const dir = mkdtempSync(join(tmpdir(), "finatix-cert-"));
    const pdfPath = join(dir, "certificate.pdf");
    writeFileSync(pdfPath, bytes);
    const extracted = execFileSync("pdftotext", ["-layout", pdfPath, "-"], { encoding: "utf8" });
    expect(extracted).toContain("Amelia Clarke");
    expect(extracted).toContain("FTX-R3K8X2-M7YN4P");
    expect(extracted).toContain("BA1");
    expect(read("src/hooks/useCertificatePDF.ts")).toContain('import("@/lib/certificatePdf")');
    expect(read("src/hooks/useCertificatePDF.ts")).not.toContain("jspdf");
    expect(read("src/lib/certificatePdf.ts")).not.toContain("html2canvas");
  });
});

describe("certificate snapshot migration", () => {
  it("adds snapshot columns, keeps verify public, and does not change RLS", () => {
    const sql = read("drizzle/migrations/0015_certificate_issue_snapshots.sql");
    expect(sql).toContain("holder_name");
    expect(sql).toContain("course_title");
    expect(sql).toContain("template_version");
    expect(sql).toContain("passed_final_exam");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.verify_certificate(text) TO anon, authenticated");
    expect(sql).not.toMatch(/DROP POLICY|CREATE POLICY|DISABLE ROW LEVEL SECURITY/i);
    expect(read("src/pages/Certificates.tsx")).toContain("holder_name");
    expect(read("src/pages/CertificateVerify.tsx")).toContain("passed_final_exam");
  });
});
