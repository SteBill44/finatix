import { useState, useRef, useCallback } from "react";
import type { CertificatePdfInput } from "@/lib/certificatePdf";

interface UseCertificatePDFOptions {
  fileName?: string;
  certificate?: CertificatePdfInput;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

async function captureCertificate(element: HTMLElement): Promise<HTMLCanvasElement> {
  const { default: html2canvas } = await import("html2canvas");
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.transform = "none";
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText =
    "position:fixed;left:-12000px;top:0;width:1485px;height:1050px;overflow:hidden;pointer-events:none;";
  host.appendChild(clone);
  document.body.appendChild(host);
  try {
    await document.fonts.ready;
    return await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#fbf9f7",
      logging: false,
      width: 1485,
      height: 1050,
    });
  } finally {
    host.remove();
  }
}

export const useCertificatePDF = (options: UseCertificatePDFOptions = {}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const certificateRef = useRef<HTMLDivElement>(null);

  const downloadPDF = useCallback(async () => {
    if (!options.certificate) {
      console.error("Certificate data not found");
      return;
    }

    setIsGenerating(true);
    try {
      const [{ buildCertificatePdf, loadCertificatePdfFonts }] = await Promise.all([
        import("@/lib/certificatePdf"),
      ]);
      const fonts = await loadCertificatePdfFonts();
      const bytes = await buildCertificatePdf(options.certificate, fonts);
      const pdfBytes = new Uint8Array(bytes);
      downloadBlob(new Blob([pdfBytes], { type: "application/pdf" }), options.fileName || `certificate-${Date.now()}.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      throw error;
    } finally {
      setIsGenerating(false);
    }
  }, [options.certificate, options.fileName]);

  const downloadImage = useCallback(async () => {
    if (!certificateRef.current) {
      console.error("Certificate ref not found");
      return;
    }

    setIsGenerating(true);
    try {
      await document.fonts.ready;
      const canvas = await captureCertificate(certificateRef.current);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not create image");
      downloadBlob(
        blob,
        options.fileName?.replace(/\.pdf$/i, ".png") || `certificate-${Date.now()}.png`,
      );
    } catch (error) {
      console.error("Error generating image:", error);
      throw error;
    } finally {
      setIsGenerating(false);
    }
  }, [options.fileName]);

  return {
    certificateRef,
    isGenerating,
    downloadPDF,
    downloadImage,
  };
};
