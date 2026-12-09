import { assessmentRequest } from "./workflow-api";
import type { GeneratedReport, ReportPdfStatus } from "@niq/application-contracts";

export type { GeneratedReport };

export type GeneratedReportResponse = {
  report: GeneratedReport | null;
  generation: { status: "QUEUED" | "GENERATING" | "FAILED" | "READY"; failureCode?: string | null } | null;
};

const reportPath = (id: string) => `/assessments/${encodeURIComponent(id)}/generated-report`;

export const getGeneratedReport = (organizationId: string, assessmentId: string, signal?: AbortSignal) =>
  assessmentRequest<GeneratedReportResponse>(organizationId, reportPath(assessmentId), "GET", undefined, signal);

export const refreshGeneratedReportPdf = (organizationId: string, assessmentId: string) =>
  assessmentRequest<{ report: GeneratedReport }>(organizationId, `${reportPath(assessmentId)}/refresh-pdf`, "POST");

export const regenerateGeneratedReport = (organizationId: string, assessmentId: string) =>
  assessmentRequest<GeneratedReportResponse>(organizationId, `${reportPath(assessmentId)}/regenerate`, "POST");

export const getGeneratedReportPdfStatus = (organizationId: string, assessmentId: string, signal: AbortSignal) =>
  assessmentRequest<{ status: ReportPdfStatus }>(organizationId, `${reportPath(assessmentId)}/pdf-status`, "GET", undefined, signal);

export function generatedReportPdfUrl(organizationId: string, assessmentId: string) {
  return `/api/v1/organizations/${encodeURIComponent(organizationId)}${reportPath(assessmentId)}/pdf`;
}

export async function downloadGeneratedReportPdf(organizationId: string, assessmentReference: string) {
  // Fetch first so unavailable PDFs show an inline error instead of navigating to JSON.
  const response = await fetch(generatedReportPdfUrl(organizationId, assessmentReference), { credentials: "include" });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error?.message ?? "The PDF could not be downloaded. Please try again.");
  }
  if (!response.headers.get("content-type")?.includes("application/pdf")) {
    throw new Error("The saved PDF is unavailable. Open the assessment to check its status.");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = `NIQ-report-${assessmentReference}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
