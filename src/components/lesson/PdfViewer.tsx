import { forwardRef, useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, FileText, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { parseStorageUrl } from "@/lib/storageUrl";

interface PdfViewerProps {
  sourceUrl: string;
  title: string;
}

const PdfViewer = forwardRef<HTMLDivElement, PdfViewerProps>(({ sourceUrl, title }, ref) => {
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isActive = true;
    let objectUrl: string | null = null;

    const loadPdf = async () => {
      setIsLoading(true);
      setHasError(false);
      setPdfBlobUrl(null);

      try {
        const parsed = new URL(sourceUrl, window.location.origin);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          throw new Error("Unsupported PDF address");
        }
        // The resources bucket is private: its files need a short-lived signed
        // link, never the public address stored with the lesson.
        let fetchUrl = parsed.toString();
        const stored = parseStorageUrl(fetchUrl);
        if (stored?.bucket === "resources") {
          const { data, error } = await supabase.storage
            .from("resources")
            .createSignedUrl(stored.path, 3600);
          if (error || !data?.signedUrl) {
            throw new Error(`Could not sign PDF link: ${error?.message ?? "no link returned"}`);
          }
          fetchUrl = data.signedUrl;
        }

        const response = await fetch(fetchUrl, {
          method: "GET",
          mode: "cors",
          credentials: "omit",
        });

        if (!response.ok) {
          throw new Error(`Failed to load PDF (${response.status})`);
        }

        const blob = await response.blob();
        objectUrl = URL.createObjectURL(
          blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" }),
        );

        if (isActive) {
          setPdfBlobUrl(objectUrl);
        }
      } catch (error) {
        console.error("PDF load failed:", error);
        if (isActive) {
          setHasError(true);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    };

    void loadPdf();

    return () => {
      isActive = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [sourceUrl, attempt]);

  const openPdf = () => {
    if (pdfBlobUrl) window.open(pdfBlobUrl, "_blank", "noopener,noreferrer");
  };

  if (isLoading) {
    return (
      <Card className="p-8 bg-card border-border">
        <div className="flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Loading study notes…</p>
        </div>
      </Card>
    );
  }

  if (hasError || !pdfBlobUrl) {
    return (
      <Card className="p-8 bg-card border-border">
        <div className="flex flex-col items-center justify-center gap-4 text-center">
          <AlertTriangle className="w-8 h-8 text-muted-foreground" />
          <div>
            <h3 className="font-semibold text-foreground">
              These study notes could not be loaded right now
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              Please try again in a moment. If the problem continues, let us know and we'll look into it.
            </p>
          </div>
          <Button onClick={() => setAttempt((n) => n + 1)} variant="outline" className="gap-2">
            <RotateCw className="w-4 h-4" />
            Try again
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div ref={ref} className="rounded-lg overflow-hidden border border-border bg-card">
      <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-border bg-secondary/30">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-primary flex-shrink-0" />
          <p className="min-w-0 text-sm text-foreground break-words">{title}</p>
        </div>
        <Button variant="ghost" size="sm" className="gap-2 shrink-0" onClick={openPdf}>
          <ExternalLink className="w-4 h-4" />
          Open
        </Button>
      </div>

      <div className="h-[80vh] overflow-hidden">
        <object
          data={pdfBlobUrl}
          type="application/pdf"
          className="w-full h-full"
          aria-label={`${title} PDF preview`}
        >
          <iframe
            src={pdfBlobUrl}
            className="w-full h-full border-none"
            title={`${title} - Study Material`}
          />
        </object>
      </div>
    </div>
  );
});

PdfViewer.displayName = "PdfViewer";

export default PdfViewer;

