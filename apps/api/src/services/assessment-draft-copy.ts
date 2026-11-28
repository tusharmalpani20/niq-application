import {
  clearInactiveAssessmentAnswers,
  formatAssessmentReference,
  hasUsableFaceScan,
  type AssessmentFormManifest,
  type FaceScanSession,
  type FormAnswers,
} from "@niq/application-contracts";
import { and, eq } from "drizzle-orm";
import { assessmentFaceScans, assessments, assessmentSubmissions } from "../db/schema";
import { ServiceError, type Principal, type RequestContext } from "./application";
import { AssessmentFaceScanReuseService } from "./assessment-face-scan-reuse";
import { AssessmentFaceScanService } from "./assessment-face-scan";
import type { AssessmentWorkflowService, StoredWorkflow } from "./assessment-workflow";

const unavailableScanNotice = "The original Vital IQ result could not be reused. Your copied answers are saved in this draft.";

export function draftCopyAnswers(manifest: AssessmentFormManifest, initialized: FormAnswers, source: FormAnswers) {
  const answers = { ...initialized };
  for (const field of manifest.sections.flatMap(section => section.fields)) {
    if (!field.readOnly && field.kind !== "calculated" && Object.hasOwn(source, field.id)) {
      answers[field.id] = source[field.id]!;
    }
  }
  // Earlier questionnaires recorded the cycle as free text. Accept only an exact supported day count.
  const oldCycle = source.treatment_cycle_frequency;
  if (!answers.chemotherapy_cycle_days && typeof oldCycle === "string" &&
      manifest.sections.some(section => section.fields.some(field => field.id === "chemotherapy_cycle_days"))) {
    const cycle = /^(14|21|28)\s+days?$/i.exec(oldCycle.trim())?.[1];
    if (cycle) answers.chemotherapy_cycle_days = cycle;
  }
  return clearInactiveAssessmentAnswers(manifest, answers);
}

export async function copyCompletedAssessment(
  workflow: AssessmentWorkflowService, actor: Principal, organizationId: string,
  assessmentId: string, requestKey: string, context: RequestContext,
) {
  workflow.clinicalActor(actor, organizationId, "assessments.create");
  workflow.clinicalActor(actor, organizationId, "assessments.edit");
  const source = await workflow.authorize(actor, organizationId, assessmentId);
  if (source.status !== "COMPLETED" || !source.currentSubmissionId)
    throw new ServiceError("CONFLICT", "Choose a completed assessment to copy.");

  const [submission] = await workflow.db.select({ snapshot: assessmentSubmissions.snapshot }).from(assessmentSubmissions)
    .where(and(eq(assessmentSubmissions.id, source.currentSubmissionId), eq(assessmentSubmissions.organizationId, organizationId),
      eq(assessmentSubmissions.assessmentId, source.id), eq(assessmentSubmissions.status, "SUCCEEDED")));
  if (!submission) throw new ServiceError("CONFLICT", "The submitted answers are unavailable.");
  const frozen = workflow.unseal<StoredWorkflow>(submission.snapshot);
  const [scan] = await workflow.db.select().from(assessmentFaceScans)
    .where(and(eq(assessmentFaceScans.organizationId, organizationId), eq(assessmentFaceScans.assessmentId, source.id),
      eq(assessmentFaceScans.isCurrent, true), eq(assessmentFaceScans.state, "COMPLETED")));
  const session = scan?.projection ? workflow.unseal<FaceScanSession>(scan.projection) : null;
  let reusableScan = scan?.remoteId && session && hasUsableFaceScan(session) ? scan : null;
  if (reusableScan && session?.historicalSource) {
    // Reuse the original measurement when copying a draft that already used
    // historical Vital IQ. Scoring only accepts original completed captures.
    const original = session.historicalSource;
    const [ancestor] = await workflow.db.select({ scan: assessmentFaceScans }).from(assessmentFaceScans)
      .innerJoin(assessments, and(eq(assessments.id, assessmentFaceScans.assessmentId),
        eq(assessments.organizationId, organizationId), eq(assessments.patientId, source.patientId),
        eq(assessments.status, "COMPLETED")))
      .where(and(eq(assessmentFaceScans.organizationId, organizationId),
        eq(assessmentFaceScans.remoteId, original.sessionId), eq(assessmentFaceScans.state, "COMPLETED")));
    reusableScan = null;
    if (ancestor?.scan.projection) {
      try {
        const originalAssessment = await workflow.authorize(actor, organizationId, ancestor.scan.assessmentId);
        const reference = formatAssessmentReference(originalAssessment.serialNumber);
        const capture = workflow.unseal<FaceScanSession>(ancestor.scan.projection);
        if ((original.assessmentReference === reference || original.assessmentReference === originalAssessment.id)
          && !capture.historicalSource && hasUsableFaceScan(capture) && capture.completedAt === original.capturedAt) {
          reusableScan = ancestor.scan;
        }
      } catch (error) {
        if (!(error instanceof ServiceError) || !["NOT_FOUND", "FORBIDDEN"].includes(error.code)) throw error;
      }
    }
  }
  if (reusableScan) workflow.clinicalActor(actor, organizationId, "scans.perform");

  const started = await workflow.initialize(actor, organizationId, {
    patientId: source.patientId, requestKey: `copy:${source.id}:${requestKey}`,
  }, context);
  if (!started.assessmentId)
    throw new ServiceError("SCORING_UNAVAILABLE", "The copy could not bind to the current rules yet. Retry the same request.");
  let target = await workflow.read(actor, organizationId, started.assessmentId);
  let notice: string | undefined;
  if (target.status === "DRAFT" && target.revision === 0) {
    target = await workflow.save(actor, organizationId, target.id, {
      revision: target.revision,
      answers: draftCopyAnswers(target.manifest, target.answers, frozen.answers),
      measurementUnits: frozen.measurementUnits,
    }, context);
  }
  if (target.status === "DRAFT" && target.revision === 1 && (reusableScan || session?.historicalSource)) {
    // Reuse the same key on retry so a lost response cannot duplicate the scan mapping.
    const [present] = await workflow.db.select({ id: assessmentFaceScans.id }).from(assessmentFaceScans)
      .where(and(eq(assessmentFaceScans.organizationId, organizationId), eq(assessmentFaceScans.assessmentId, target.id),
        eq(assessmentFaceScans.isCurrent, true)));
    if (!present && !reusableScan) notice = unavailableScanNotice;
    if (!present && reusableScan) {
      try {
        await new AssessmentFaceScanReuseService(new AssessmentFaceScanService(workflow)).reuse(
          actor, organizationId, target.id, {
            revision: target.revision, requestKey: `scan-copy:${target.id}`, sourceAssessmentId: reusableScan.assessmentId, sourceSessionId: reusableScan.id,
          }, context,
        );
      } catch (error) {
        if (!(error instanceof ServiceError) || !["CONFLICT", "NOT_FOUND", "FORBIDDEN", "SCORING_UNAVAILABLE", "SCORING_NOT_CONFIGURED"].includes(error.code)) throw error;
        notice = unavailableScanNotice;
      }
    }
  }
  return { reference: target.reference, binding: target.binding, ...(notice ? { notice } : {}) };
}
