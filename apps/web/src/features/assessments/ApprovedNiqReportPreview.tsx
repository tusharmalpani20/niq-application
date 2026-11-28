import { useLayoutEffect, useRef } from "react";
import type { GeneratedReport } from "@niq/application-contracts";
import { ApprovedNiqReportLayout } from "./ApprovedNiqReportLayout";
import { paginateApprovedReport, waitForApprovedReportMedia } from "./approved-report-pagination";

/** Display the same A4 page breaks as the issued PDF. A copy of the static
 * markup is paginated so the browser never moves React-owned elements. */
export function ApprovedNiqReportPreview({ report, organizationName }: { report: GeneratedReport; organizationName: string }) {
  const container = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const output = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const template = source.current?.firstElementChild;
    const target = output.current;
    const available = container.current;
    if (!template || !target || !available) return;
    const copy = template.cloneNode(true) as HTMLElement;
    copy.classList.add("ar-paper-preview");
    target.style.visibility = "hidden";
    target.replaceChildren(copy);
    const paperWidth = copy.offsetWidth;
    let cancelled = false;
    let observer: ResizeObserver | undefined;

    const scale = () => {
      target.style.zoom = String(Math.min(1, available.clientWidth / paperWidth || 1));
    };
    void (async () => {
      try {
        await waitForApprovedReportMedia(copy);
        if (cancelled) return;
        paginateApprovedReport(copy);
        scale();
        observer = new ResizeObserver(scale);
        observer.observe(available);
      } catch {
        if (cancelled) return;
        // The HTML preview remains readable if browser measurement fails.
        target.replaceChildren(template.cloneNode(true));
        target.style.zoom = "";
      }
      target.style.visibility = "";
    })();
    return () => {
      cancelled = true;
      observer?.disconnect();
      target.style.zoom = "";
      target.replaceChildren();
    };
  }, [report, organizationName]);

  return <div className="ar-preview-canvas" ref={container}>
    <div ref={output}/>
    <div hidden ref={source}><ApprovedNiqReportLayout report={report} organizationName={organizationName}/></div>
  </div>;
}
