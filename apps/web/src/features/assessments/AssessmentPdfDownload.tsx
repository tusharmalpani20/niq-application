import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ReportPdfStatus } from "@niq/application-contracts";
import { Download, LoaderCircle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { downloadGeneratedReportPdf, getGeneratedReportPdfStatus } from "./generated-report-api";
import { AssessmentRequestError } from "./workflow-api";

const PDF_STATUS_POLL_MS = 3000;
const PDF_STATUS_MAX_RETRY_MS = 30_000;

export function AssessmentPdfDownload({ organizationId, assessmentReference, assessmentId, pdfAvailable = false, initialPdfStatus }: {
  organizationId: string; assessmentReference: string; assessmentId?: string; pdfAvailable?: boolean; initialPdfStatus?: ReportPdfStatus;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [observedPdfStatus, setPdfStatus] = useState<ReportPdfStatus>();
  const pdfStatus = observedPdfStatus ?? initialPdfStatus;
  const ready = pdfAvailable || pdfStatus === "READY";
  const generating = !ready && pdfStatus === "GENERATING";
  const failed = !ready && pdfStatus === "FAILED";

  useEffect(() => {
    setPdfStatus(undefined);
    if (!assessmentId || pdfAvailable) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let pollDelay = PDF_STATUS_POLL_MS;
    const checkStatus = async () => {
      try {
        const { status } = await getGeneratedReportPdfStatus(organizationId, assessmentId, controller.signal);
        if (controller.signal.aborted) return;
        setPdfStatus(status);
        if (status !== "GENERATING") return;
        pollDelay = PDF_STATUS_POLL_MS;
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof AssessmentRequestError && cause.status < 500 && cause.status !== 408 && cause.status !== 429) {
          setPdfStatus("UNAVAILABLE");
          return;
        }
        // A failed status request does not mean the PDF job has stopped.
        pollDelay = Math.min(pollDelay * 2, PDF_STATUS_MAX_RETRY_MS);
      }
      timer = window.setTimeout(() => void checkStatus(), pollDelay);
    };
    void checkStatus();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [assessmentId, organizationId, pdfAvailable, initialPdfStatus]);

  async function download() {
    if (busy || !ready) return;
    setBusy(true);
    setError("");
    try {
      await downloadGeneratedReportPdf(organizationId, assessmentReference);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The PDF could not be downloaded. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="min-w-0" title={!ready && !generating && !failed ? "The PDF is not available yet." : undefined}>
    <div role="status">
      {generating && <span className={buttonVariants({variant:"outline",size:"sm",className:"text-primary"})}>
        <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true"/>Generating PDF
      </span>}
      {failed && <p className="text-xs text-destructive">PDF generation failed</p>}
    </div>
    {!generating && <Button variant="outline" size="sm" isDisabled={busy || !ready} aria-label={`Download PDF for ${assessmentReference}`} onPress={() => { void download(); }}>
      {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true"/> : <Download className="size-4" aria-hidden="true"/>}{busy ? "Downloading PDF" : "Download PDF"}
    </Button>}
    {error && <p role="alert" className="mt-1 max-w-64 whitespace-normal text-xs text-destructive">{error} <Link className="underline" to={`/assessments/${encodeURIComponent(assessmentReference)}`}>Open assessment</Link></p>}
  </div>;
}
