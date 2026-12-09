import { hasPermission, patientPhonePattern, patientPhoneSchema, type MembershipRole } from "@niq/application-contracts";
import { assessmentFieldError, clearInactiveAssessmentAnswers, getAssessmentCompletion, getAssessmentAnswerCoverage, getReportSubmissionIssues, hasUsableFaceScan, isUnderOneYearOldForFaceScan, isAssessmentFieldApplicable, validateAssessmentAnswers, type AssessmentWorkflow, type AuthenticatedUser, type FaceScanSession, type FormAnswer, type FormAnswers } from "@niq/application-contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, Link, useLocation, useOutletContext, useParams } from "react-router-dom";
import { PatientHeader } from "@/components/PatientHeader";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, ScanFace, Star } from "lucide-react";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { AssessmentFields } from "./AssessmentFields";
import { AssessmentSectionNavigation } from "./AssessmentSectionNavigation";
import { AssessmentReview } from "./AssessmentReview";
import { AssessmentDraftCopy } from "./AssessmentDraftCopy";
import { AssessmentSubmissionDialog } from "./AssessmentSubmissionDialog";
import { assessmentResultView, sectionScoreLabel } from "./AssessmentResult";
import { ClinicalReviewPanel } from "./ClinicalReviewPanel";
import { useClinicalReview } from "./useClinicalReview";
import { AssessmentScoreReview } from "./AssessmentScoreReview";
import { AssessmentReports } from "./AssessmentReports";
import { AssessmentFaceScan, type MissingScanInput } from "./AssessmentFaceScan";
import { useDraftNavigationGuard } from "./useDraftNavigationGuard";
import { assessmentRequest, AssessmentRequestError, getAssessment, reconcileAssessmentScoring, retryAssessmentScoring, saveAssessment, submitAssessment } from "./workflow-api";
import { metricUnits, readMeasurementUnits, rememberMeasurementUnits, type MeasurementUnits } from "./measurement-units";
import { setAssessmentPriority } from "../../lib/api";
import type { WorkspaceChange } from "../notifications/useWorkspaceEvents";

export function AssessmentEditorPage() {
  const user = useOutletContext<AuthenticatedUser>();
  const { assessmentId = "" } = useParams();
  if (!hasPermission(user.role, "assessments.read")) return <Navigate to="/assessments" replace />;
  // Remounting prevents a patient/org switch from retaining another patient's in-memory answers.
  return <AssessmentEditor key={`${user.userId}:${user.organizationId}:${assessmentId}`} organizationId={user.organizationId} userId={user.userId} assessmentId={assessmentId} role={user.role} developmentToolsEnabled={user.developmentToolsEnabled === true} />;
}
function AssessmentEditor({ organizationId, userId, assessmentId, role, developmentToolsEnabled }: { organizationId: string; userId: string; assessmentId: string; role: MembershipRole; developmentToolsEnabled: boolean }) {
  const location = useLocation();
  const [record, setRecord] = useState<AssessmentWorkflow | null>(null);
  const clinical = useClinicalReview(organizationId, record?.id);
  const [reviewBusy, setReviewBusy] = useState(false);
  useEffect(() => { if (record) void clinical.refresh(); }, [record?.status, record?.revision, clinical.refresh]);
  const [answers, setAnswers] = useState<FormAnswers>({});
  const [measurementUnits, setMeasurementUnits] = useState<MeasurementUnits>(metricUnits);
  const [savedMeasurementUnits, setSavedMeasurementUnits] = useState<MeasurementUnits>(metricUnits);
  const [sectionId, setSectionId] = useState(() => location.state?.startAtFaceScan === true ? "face_scan" : "personal_details");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [checkedSections, setCheckedSections] = useState<string[]>([]);
  const [lastCheckedSectionId, setLastCheckedSectionId] = useState<string | null>(null);
  const [showSubmissionIssues, setShowSubmissionIssues] = useState(false);
  const [scanCorrection, setScanCorrection] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanStatus, setScanStatus] = useState("Vital IQ unavailable");
  const [scanSession, setScanSession] = useState<FaceScanSession | null>(null);
  const [scanAccess, setScanAccess] = useState<boolean | null>(null);
  const [showScoredAnswers, setShowScoredAnswers] = useState(false);
  const [reportDirty, setReportDirty] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [phone, setPhone] = useState("");
  const [contactOpen, setContactOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [priorityBusy, setPriorityBusy] = useState(false);
  const [priorityError, setPriorityError] = useState("");
  const [verificationRecord, setVerificationRecord] = useState<AssessmentWorkflow | null>(null);
  const dirty = !!record && (JSON.stringify(answers) !== JSON.stringify(record.answers) || JSON.stringify(measurementUnits) !== JSON.stringify(savedMeasurementUnits));
  const editable = record?.status === "DRAFT" && hasPermission(role, "assessments.edit") && (record.canEditDraft ?? true) && clinical.review?.canEditDraft !== false && !clinical.error;
  const navigationDialog = useDraftNavigationGuard(dirty || reportDirty || reportBusy || scanBusy || reviewBusy || contactOpen && !!phone, scanBusy ? "Camera capture or upload is unfinished. Leaving may discard the local capture. Accepted uploads continue processing." : undefined);
  const accept = useCallback((value: AssessmentWorkflow) => { const units = value.measurementUnits ?? readMeasurementUnits(organizationId, userId, value.id); setRecord(value); setAnswers(value.status === "DRAFT" ? clearInactiveAssessmentAnswers(value.manifest, value.answers) : value.answers); setMeasurementUnits(units); setSavedMeasurementUnits(units); setConflict(false); if (value.result) { setShowScoredAnswers(false); requestAnimationFrame(() => document.getElementById("assessment-summary-heading")?.focus()); } }, [organizationId, userId]);
  const changeMeasurementUnits = (units: MeasurementUnits) => { setMeasurementUnits(units); if (record) rememberMeasurementUnits(organizationId, userId, record.id, units); };
  const handleError = useCallback((cause: unknown) => {
    if (cause instanceof AssessmentRequestError && cause.status === 401) {
      setAnswers({}); setRecord(null); window.location.assign("/sign-in"); return;
    }
    if (cause instanceof AssessmentRequestError && cause.status === 409 && /reload|changed|editable/i.test(cause.message)) setConflict(true);
    setError(cause instanceof Error ? cause.message : "Could not save assessment. Your changes are still on this page.");
  }, []);
  const reload = useCallback(async () => { const value = await getAssessment(organizationId, assessmentId); accept(value); }, [organizationId, assessmentId, accept]);
  const liveState = useRef({ dirty, reportDirty, reportBusy, scanBusy, reviewBusy, busy, priorityBusy, contactOpen, verificationRecord, record });
  liveState.current = { dirty, reportDirty, reportBusy, scanBusy, reviewBusy, busy, priorityBusy, contactOpen, verificationRecord, record };
  const inProgress = (state: typeof liveState.current) => state.dirty || state.reportDirty || state.reportBusy || state.scanBusy || state.reviewBusy || state.busy || state.priorityBusy || state.contactOpen || !!state.verificationRecord;
  const liveRequestSequence = useRef(0);
  useEffect(() => {
    let active = true;
    const onChange = (event: Event) => {
      const change = (event as CustomEvent<WorkspaceChange>).detail;
      if (change?.scope !== "organization" && change?.scope !== "patient" && (change?.scope !== "assessment" || change.assessmentId !== (liveState.current.record?.id ?? assessmentId))) return;
      const requestSequence = ++liveRequestSequence.current;
      const current = liveState.current;
      if (inProgress(current)) {
        setNotice("New saved changes may be available. Finish your work before reloading.");
        void getAssessment(organizationId, assessmentId).catch(cause => {
          if (active && requestSequence === liveRequestSequence.current && cause instanceof AssessmentRequestError && [403, 404].includes(cause.status)) {
            setConflict(true);
            setError("This assessment was reassigned or your access changed. Your local entries remain on this page, but they cannot be saved.");
          }
        });
        return;
      }
      void getAssessment(organizationId, assessmentId).then(value => {
        if (!active || requestSequence !== liveRequestSequence.current) return;
        const latest = liveState.current;
        if (inProgress(latest)) return;
        if (latest.record && value.revision < latest.record.revision) return;
        if (latest.record && value.revision === latest.record.revision && value.status === latest.record.status && value.updatedAt === latest.record.updatedAt && value.isPriority === latest.record.isPriority && value.pdfAvailable === latest.record.pdfAvailable && JSON.stringify(value.patient) === JSON.stringify(latest.record.patient)) return;
        setRecord(value);
        setAnswers(value.status === "DRAFT" ? clearInactiveAssessmentAnswers(value.manifest, value.answers) : value.answers);
        const units = value.measurementUnits ?? readMeasurementUnits(organizationId, userId, value.id);
        setMeasurementUnits(units); setSavedMeasurementUnits(units);
        setNotice("Assessment updated");
      }).catch(cause => {
        if (!active || requestSequence !== liveRequestSequence.current) return;
        if (cause instanceof AssessmentRequestError && [403, 404].includes(cause.status)) {
          setRecord(null); setAnswers({}); setError("This assessment is no longer available to you.");
        } else setNotice("A change is available. Reload when ready.");
      });
    };
    window.addEventListener("niq:workspace-change", onChange);
    return () => { active = false; liveRequestSequence.current++; window.removeEventListener("niq:workspace-change", onChange); };
  }, [organizationId, assessmentId]);
  useEffect(() => {
    let active = true;
    getAssessment(organizationId, assessmentId).then(value => {
      if (!active) return;
      const latest = liveState.current;
      if (!inProgress(latest) && (!latest.record || value.revision >= latest.record.revision)) accept(value);
    }).catch(cause => { if (active) handleError(cause); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId, assessmentId, accept, handleError]);
  const internalId = record?.id ?? assessmentId;
  async function togglePriority() {
    if (!record || priorityBusy) return;
    const next = !record.isPriority;
    setPriorityBusy(true); setPriorityError("");
    try {
      await setAssessmentPriority(organizationId, record.id, next);
      setRecord(current => current?.id === record.id ? { ...current, isPriority: next } : current);
    } catch (cause) { setPriorityError(cause instanceof Error ? cause.message : "Could not update priority. Please try again."); }
    finally { setPriorityBusy(false); }
  }
  async function refreshReports() {
    try {
      const value = await getAssessment(organizationId, assessmentId);
      // A report mutation advances the same revision as answers. Do not silently
      // adopt another editor's answer revision while retaining stale local answers.
      const serverAnswersChanged = !!record && (JSON.stringify(value.answers) !== JSON.stringify(record.answers) || JSON.stringify(value.measurementUnits) !== JSON.stringify(record.measurementUnits));
      if (dirty && (serverAnswersChanged || value.status !== "DRAFT")) {
        setConflict(true);
        setError("Saved answers changed while updating reports. Your local changes are preserved. Load the saved version before continuing.");
      } else if (!dirty) {
        setAnswers(value.status === "DRAFT" ? clearInactiveAssessmentAnswers(value.manifest, value.answers) : value.answers);
        const units = value.measurementUnits ?? readMeasurementUnits(organizationId, userId, value.id);
        setMeasurementUnits(units); setSavedMeasurementUnits(units);
      }
      setRecord(value);
    } catch (cause) { handleError(cause); throw cause; }
  }
  async function persist(): Promise<AssessmentWorkflow | null> {
    if (!record || !editable || conflict || operation.current) return null;
    const invalid = validateAssessmentAnswers(record.manifest, answers);
    setScanCorrection(false);
    setErrors(invalid);
    if (Object.keys(invalid).length) { setError("Correct invalid values before saving. Incomplete fields can be saved in a draft."); return null; }
    if (!dirty && record.measurementUnits) return record;
    operation.current = true; setBusy(true); setError("");
    try {
      const value = await saveAssessment(organizationId, internalId, record.revision, answers, measurementUnits);
      accept(value); setNotice("Draft saved"); return value;
    } catch (cause) { handleError(cause); return null; }
    finally { operation.current = false; setBusy(false); }
  }
  function checkSection(id: string) {
    if (!record || !record.manifest.sections.some(section => section.id === id)) return;
    setCheckedSections(current => current.includes(id) ? current : [...current, id]);
    setLastCheckedSectionId(id);
  }
  async function saveCurrentSection() {
    if (await persist()) checkSection(sectionId);
  }
  async function selectSection(id: string, save = false, fieldId?: string) {
    if (busy || reportBusy || scanBusy) return;
    if (id === "review") setShowSubmissionIssues(true);
    setShowScoredAnswers(true);
    if (save && editable) {
      if (dirty && !await persist()) return;
      checkSection(sectionId);
    }
    setSectionId(id); setError("");
    requestAnimationFrame(() => (document.getElementById(fieldId ? `assessment-field-${fieldId}` : "assessment-section-heading") ?? document.getElementById("assessment-section-heading"))?.focus());
  }
  function showMissingScanInputs(fields: MissingScanInput[]) {
    const fieldIds: Record<MissingScanInput, string> = { dob: "age", gender: "gender", heightCm: "height_cm", weightKg: "current_weight_kg" };
    const messages: Record<MissingScanInput, string> = {
      dob: "Save a valid date of birth in the patient's profile before starting a Vital IQ capture.",
      gender: "Save male or female gender in the patient's profile before starting a Vital IQ capture.",
      heightCm: "Enter a valid height before starting a Vital IQ capture.",
      weightKg: "Enter a valid current weight before starting a Vital IQ capture."
    };
    setErrors(Object.fromEntries(fields.map(field => [fieldIds[field], messages[field]])));
    setScanCorrection(true);
    setError("");
    setShowScoredAnswers(true);
    setSectionId("personal_details");
    requestAnimationFrame(() => document.getElementById(`assessment-field-${fieldIds[fields[0]!]}`)?.focus());
  }
  async function openVerification() {
    if (!hasPermission(role, "assessments.submit")) return;
    if (!record || busy || reportBusy || scanBusy || reportDirty || conflict) return;
    setShowSubmissionIssues(true);
    const invalid = validateAssessmentAnswers(record.manifest, answers, { requireComplete: true });
    setErrors(invalid);
    if (Object.keys(invalid).length) { setError("Complete required fields before requesting a score."); return; }
    if (scanAccess === null && !isUnderOneYearOldForFaceScan(record.patient.dateOfBirth)) { setError("Vital IQ access could not be checked. Refresh the scan status before submitting."); return; }
    if (scanAccess && !isUnderOneYearOldForFaceScan(record.patient.dateOfBirth) && !hasUsableFaceScan(scanSession)) {
      setSectionId("face_scan");
      setError("A usable Vital IQ capture result is required before submitting this assessment. If the scan has finished without a result, try again.");
      requestAnimationFrame(() => document.getElementById("assessment-section-heading")?.focus());
      return;
    }
    const incompleteIndex = record.reports.findIndex(report => getReportSubmissionIssues(report).length > 0);
    if (incompleteIndex !== -1) {
      const issues = getReportSubmissionIssues(record.reports[incompleteIndex]!);
      const descriptions = issues.map(issue => issue === "name" ? "a report name" : issue === "date" ? "a date" : "an uploaded file");
      setSectionId("reports");
      setError(`Report ${incompleteIndex + 1} needs ${descriptions.join(" and ")} before submission. Edit it or remove the report.`);
      requestAnimationFrame(() => document.getElementById("assessment-section-heading")?.focus());
      return;
    }
    const saved = await persist(); if (!saved) return;
    setBusy(true); setError("");
    try {
      const fresh = await getAssessment(organizationId, internalId);
      if (fresh.status !== "DRAFT" || fresh.revision !== saved.revision || JSON.stringify(fresh.answers) !== JSON.stringify(saved.answers) || JSON.stringify(fresh.reports) !== JSON.stringify(saved.reports)) {
        setConflict(true);
        setError("The assessment changed before verification. Load the saved version and review it again.");
        return;
      }
      accept(fresh);
      setVerificationRecord(fresh);
    } catch (cause) { handleError(cause); }
    finally { setBusy(false); }
  }
  async function submit(reviewedSectionIds: string[]) {
    if (!verificationRecord || operation.current) return;
    operation.current = true; setBusy(true); setError("");
    try {
      const submitted = await submitAssessment(organizationId, internalId, {
        revision: verificationRecord.revision,
        reviewToken: verificationRecord.reviewToken,
        attestation: { statementVersion: 2, reviewedSectionIds: reviewedSectionIds.map(id => id === "face_scan" ? "face-scan" : id === "reports" ? "attachments" : id), confirmed: true },
      });
      setVerificationRecord(null);
      accept(submitted);
      setNotice(submitted.status === "DRAFT" ? "Scoring needs corrected answers" : "Assessment submitted");
    }
    catch (cause) {
      handleError(cause);
      // Submission can be accepted before the response is lost. Reload the durable state before allowing another action.
      setVerificationRecord(null);
      try { await reload(); } catch { setConflict(true); }
    } finally { operation.current = false; setBusy(false); }
  }
  async function retry(reconcile = false) {
    if (operation.current) return;
    operation.current = true; setBusy(true); setError("");
    try { accept(await (reconcile ? reconcileAssessmentScoring : retryAssessmentScoring)(organizationId, internalId)); }
    catch (cause) { handleError(cause); }
    finally { operation.current = false; setBusy(false); }
  }
  async function updateContact() {
    if (!record || operation.current) return;
    const parsed = patientPhoneSchema.safeParse(phone);
    if (!parsed.success) { setError(parsed.error.issues[0]!.message); return; }
    const saved = dirty ? await persist() : record;
    if (!saved) return;
    setBusy(true); operation.current = true; setError("");
    try { await assessmentRequest(organizationId, `/patients/${record.patientId}/contact`, "PATCH", { phone: parsed.data, assessmentId: internalId, revision: saved.revision }); await reload(); setPhone(""); setContactOpen(false); setNotice("Patient contact updated"); }
    catch (cause) { handleError(cause); }
    finally { operation.current = false; setBusy(false); }
  }
  function changeAnswer(id: string, value: FormAnswer) {
    if (!record) return;
    const currentSection = record.manifest.sections.find(section => section.id === sectionId);
    setAnswers(current => clearInactiveAssessmentAnswers(record.manifest, { ...current, [id]: value }));
    setNotice(""); setError("");
    // A new choice can reveal a new required field. Show its error on the next Save or Continue.
    setShowSubmissionIssues(false);
    setCheckedSections(current => current.filter(checked => checked !== sectionId));
    setLastCheckedSectionId(current => current === sectionId ? null : current);
    setErrors(current => Object.fromEntries(Object.entries(current).filter(([fieldId]) => !currentSection?.fields.some(field => field.id === fieldId))));
  }
  if (loading) return <p role="status">Loading assessment…</p>;
  if (!record) return <div className="grid gap-4"><h1 className="text-2xl font-semibold">Assessment unavailable</h1><p role="alert">{error || "This assessment could not be found."}</p><Button onPress={() => { setError(""); void reload().catch(handleError); }}>Retry</Button><Link to="/assessments">Back to assessments</Link></div>;
  const scored = assessmentResultView(record);
  const sectionScores = Object.fromEntries((scored?.sections ?? []).flatMap(section => { const label = sectionScoreLabel(section); return label ? [[section.id, label]] : []; }));
  const progress = getAssessmentCompletion(record.manifest, answers);
  const coverage = getAssessmentAnswerCoverage(record.manifest, answers);
  const tabs = record.manifest.sections.flatMap(section => [{ id: section.id, title: section.title }, ...(section.id === "personal_details" ? [{ id: "face_scan", title: "Vital IQ" }] : [])]).concat([{ id: "reports", title: "Attachments" }, { id: "review", title: "Review & score" }]);
  const sectionCoverage = coverage.sections.find(item => item.id === sectionId);
  const section = record.manifest.sections.find(item => item.id === sectionId);
  const checkedSection = record.manifest.sections.find(item => item.id === lastCheckedSectionId);
  const missingCheckedIds = new Set(progress.sections.find(item => item.id === lastCheckedSectionId)?.missingFieldIds ?? []);
  const missingCheckedFields = checkedSection?.fields.filter(field => missingCheckedIds.has(field.id)) ?? [];
  const missingCheckedLabels = missingCheckedFields.map(field => field.label);
  const missingCheckedNames = missingCheckedLabels.length < 2 ? missingCheckedLabels[0] : `${missingCheckedLabels.slice(0, -1).join(", ")} and ${missingCheckedLabels.at(-1)}`;
  const missingCurrentIds = new Set(progress.sections.find(item => item.id === sectionId)?.missingFieldIds ?? []);
  const visibleErrors = { ...errors };
  if (checkedSections.includes(sectionId)) for (const field of section?.fields ?? []) {
    if (missingCurrentIds.has(field.id)) visibleErrors[field.id] ??= "Required";
  }
  const index = tabs.findIndex(tab => tab.id === sectionId);
  const locked = busy || reportBusy || scanBusy || reviewBusy || conflict;
  const scanStepStatus = scanStatus === "Scan complete" ? "Done" : scanStatus === "Vital IQ ready" ? "Pending" : scanStatus === "Scan being processed" ? "Processing" : scanStatus === "Capturing scan" ? "Capturing" : scanStatus === "Preparing scan" ? "Preparing" : scanStatus === "Uploading scan" ? "Uploading" : scanStatus.replace(/^Vital IQ |^Scan /, "");
  const issueSections = new Set<string>();
  if (!scored) {
    for (const section of record.manifest.sections) {
      if (!showSubmissionIssues && sectionId !== "review" && !checkedSections.includes(section.id)) continue;
      if (section.fields.some(field => field.kind !== "calculated" && isAssessmentFieldApplicable(field, answers) && assessmentFieldError(field, answers[field.id]))) issueSections.add(section.id);
    }
    if (showSubmissionIssues || sectionId === "review") {
      if (record.reports.some(report => getReportSubmissionIssues(report).length > 0)) issueSections.add("reports");
      if ((!isUnderOneYearOldForFaceScan(record.patient.dateOfBirth) && scanAccess && !hasUsableFaceScan(scanSession)) || (record.submission?.status === "REJECTED" && record.submission.failureCode === "FACE_SCAN_UNAVAILABLE")) issueSections.add("face_scan");
    }
  }
  const attachmentCounts = { reports: record.reports.length, files: record.reports.reduce((total, report) => total + report.files.filter(file => file.status === "READY").length, 0) };
  const separatedEditor = record.result !== null || clinical.review?.state === "RETURNED" || !!clinical.error
    || !!error || missingCheckedFields.length > 0 || (!scanCorrection && Object.keys(errors).length > 0)
    || (["SCORING_PENDING", "SCORING_UNAVAILABLE"].includes(record.status) && !record.result);
  return <div className="assessment-workflow @container">
    <PatientHeader compact patient={record.patient} assessmentLabel={`${record.reference} · ${record.status === "DRAFT" ? "Draft" : record.status.replaceAll("_", " ").toLowerCase()} assessment`} action={<div className="flex flex-wrap items-center gap-3"><Button variant="outline" size="sm" className={record.isPriority ? "border-amber-300 bg-amber-50 text-amber-800" : ""} aria-pressed={record.isPriority} isDisabled={priorityBusy} onPress={() => { void togglePriority(); }}><Star className={`size-4 ${record.isPriority ? "fill-current" : ""}`} aria-hidden="true" />{record.isPriority ? "Priority" : "Mark priority"}</Button><span className="text-xs text-muted-foreground" role="status">{dirty ? "Unsaved changes" : notice || `Saved ${new Date(record.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}</span></div>} />
    {priorityError && <p role="alert" className="mb-3 text-sm text-destructive">{priorityError}</p>}
    {record.status === "DRAFT" && typeof location.state?.draftCopyNotice === "string" &&
      <p role="status" className="mb-3 rounded-lg border border-border bg-card p-3 text-sm">{location.state.draftCopyNotice}</p>}
    {developmentToolsEnabled && record.status === "COMPLETED" && hasPermission(role, "assessments.create") &&
      hasPermission(role, "assessments.edit") && hasPermission(role, "scans.perform") &&
      <AssessmentDraftCopy organizationId={organizationId} assessmentId={record.id}/>}
    <div className={`assessment-progress-sticky sticky z-20 bg-background ${separatedEditor ? "rounded-xl" : "rounded-t-xl"}`}>
    <div className={`border border-border bg-card px-4 py-3 sm:px-5 ${separatedEditor ? "rounded-xl" : "rounded-t-xl"}`}>
      <div className="min-w-0"><div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm"><span>Questionnaire <strong>{coverage.percent === 100 ? "completed" : `${coverage.percent ?? "—"}% complete`}</strong></span><span className="text-xs text-muted-foreground">{coverage.answered}/{coverage.total} answered</span></div><div className="h-2 overflow-hidden rounded-full bg-muted shadow-inner" role="progressbar" aria-label="Overall questionnaire completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={coverage.percent ?? 0}><div className="assessment-progress-fill h-full rounded-full bg-primary transition-all" style={{ width: `${coverage.percent ?? 0}%` }} /></div></div>
      <p className="mt-2 truncate text-xs text-muted-foreground">{record.patient.displayName} · {record.patient.reference} <span className="mx-1">·</span> {progress.answered}/{progress.required} required answers complete</p>
    </div>
    </div>
    {missingCheckedFields.length > 0 && <div role="status" className="mb-4 rounded-lg border border-primary/25 bg-primary/5 p-4 text-sm">
      <p className="font-medium">{checkedSection?.title} still needs {missingCheckedFields.length} required {missingCheckedFields.length === 1 ? "answer" : "answers"}.</p>
      <p className="mt-1 text-muted-foreground">{missingCheckedNames}. You can finish {missingCheckedFields.length === 1 ? "it" : "them"} before submitting.</p>
      {checkedSection?.id !== sectionId && <Button variant="link" className="mt-1 h-auto px-0" onPress={() => { void selectSection(checkedSection!.id); }}>Return to {checkedSection?.title}</Button>}
    </div>}
    {error && <div role="alert" className="mb-4 rounded-lg border border-destructive/30 p-4"><p>{error}</p>{conflict && <Button className="mt-2" variant="outline" onPress={() => setDiscardOpen(true)}>Load saved version</Button>}</div>}
    {!scanCorrection && Object.keys(errors).length > 0 && <div className="mb-4 rounded-lg border border-destructive/30 p-4"><strong>Check these fields</strong><ul className="mt-2 list-inside list-disc">{Object.entries(errors).map(([id, message]) => { const owner = record.manifest.sections.find(item => item.fields.some(field => field.id === id)); const field = owner?.fields.find(item => item.id === id); return <li key={id}><button className="text-brand-ink underline" onClick={() => { if (owner) void selectSection(owner.id, false, id); }}>{field?.label ?? "Questionnaire"}: {message}</button></li>; })}</ul></div>}
    {["SCORING_PENDING", "SCORING_UNAVAILABLE"].includes(record.status) && !record.result && <div className="mb-5 rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">{record.submission?.status === "RECONCILIATION_REQUIRED" ? "Administrator review needed" : record.status === "SCORING_PENDING" ? "Scoring result pending" : "Scoring needs attention"}</h2><p className="my-2 text-sm text-muted-foreground">{record.submission?.status === "RECONCILIATION_REQUIRED" ? "The scoring service has not confirmed this request. An organisation administrator must check it. Your submitted answers and reports remain preserved." : "The submitted assessment is preserved. Retry checks the same scoring request."}</p>{record.submission?.status === "RECONCILIATION_REQUIRED" ? hasPermission(role, "assessments.reconcile") && <Button variant="outline" isDisabled={busy} onPress={() => { void retry(true); }}>Check original scoring request</Button> : hasPermission(role, "assessments.submit") && <Button variant="outline" isDisabled={busy} onPress={() => { void retry(); }}>Retry scoring</Button>}</div>}
    {(record.result !== null || clinical.review?.state === "RETURNED" || clinical.review?.allowedActions.includes("TRANSFER_OWNER") || !!clinical.error) && <ClinicalReviewPanel developmentToolsEnabled={developmentToolsEnabled} organizationId={organizationId} assessmentId={internalId} review={clinical.review} attestations={record.attestations} error={clinical.error} loading={clinical.loading} blocked={dirty || reportDirty || busy || reportBusy || scanBusy || contactOpen || conflict} onRefresh={clinical.refresh} onChanged={async () => { await reload(); await clinical.refresh(); }} onBusyChange={setReviewBusy} />}
    {record.result !== null && !showScoredAnswers && <AssessmentScoreReview developmentToolsEnabled={developmentToolsEnabled} canReview={hasPermission(role, "scores.review") && clinical.review?.canAdjustScores === true && !reviewBusy && !clinical.loading && !clinical.error} onSaved={clinical.refresh} scanStatus={scanStatus} record={record} organizationId={organizationId} renderScan={active => <AssessmentFaceScan organizationId={organizationId} record={record} active={active} disabled={!hasPermission(role, "scans.perform") || !editable || busy || reportBusy || reviewBusy || conflict} beforeStart={persist} onBusyChange={setScanBusy} onStatusChange={setScanStatus}/>} reportsContent={<AssessmentReports organizationId={organizationId} assessmentId={internalId} revision={record.revision} reports={record.reports} limits={record.reportLimits} readOnly={!hasPermission(role, "reports.manage") || !editable || busy || conflict} onChanged={refreshReports} onBusyChange={setReportBusy} onDirtyChange={setReportDirty} />} />}
    {record.result !== null && showScoredAnswers && <Button className="my-4" variant="outline" onPress={() => setShowScoredAnswers(false)}><ArrowLeft aria-hidden="true"/>Back to summary</Button>}
    <div hidden={record.result !== null && !showScoredAnswers}>
    <div className={`grid min-w-0 border-x border-border bg-card @min-[48rem]:grid-cols-[250px_minmax(0,1fr)] ${separatedEditor ? "rounded-t-xl border-t" : ""}`}>
      <AssessmentSectionNavigation tabs={tabs} selected={sectionId} coverage={coverage} scores={sectionScores} scanStatus={scanStepStatus} attachmentCounts={attachmentCounts} issueSections={issueSections} disabled={locked} onSelect={id => { void selectSection(id); }} />
      <div className="min-w-0 p-4 sm:p-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 id="assessment-section-heading" tabIndex={-1} className="flex scroll-mt-40 items-center gap-2 text-xl font-semibold outline-none">{sectionId === "face_scan" && <ScanFace className="size-5 shrink-0 text-primary" aria-hidden="true" />}{tabs[index]?.title}</h2>{sectionId === "reports" && <span className="text-xs text-muted-foreground tabular-nums">{attachmentCounts.files} {attachmentCounts.files === 1 ? "file" : "files"} uploaded</span>}{sectionCoverage && <span className="text-xs text-muted-foreground">{sectionCoverage.answered}/{sectionCoverage.total} answered · {sectionCoverage.percent ?? 0}%</span>}</div>
        {(record.result === null || showScoredAnswers) && <AssessmentFaceScan organizationId={organizationId} record={{ ...record, answers }} active={sectionId === "face_scan"} disabled={!hasPermission(role, "scans.perform") || !editable || busy || reportBusy || reviewBusy || conflict} beforeStart={persist} onMissingInputs={showMissingScanInputs} onBusyChange={setScanBusy} onStatusChange={setScanStatus} onSessionChange={setScanSession} onAccessChange={setScanAccess}/>}
        {section && <section><AssessmentFields assessmentDate={record.createdAt} heightSourceDate={record.heightSource?.recordedAt} section={section} manifest={record.manifest} answers={answers} errors={visibleErrors} readOnly={!editable || locked} measurementUnits={measurementUnits} onMeasurementUnitsChange={changeMeasurementUnits} patientReference={record.patient.reference} canEditPatient={hasPermission(role, "patients.edit")} canCorrectDob={role === "ORGANIZATION_ADMIN"} onEditContact={editable ? () => { setPhone(typeof answers.contact === "string" ? answers.contact : ""); setContactOpen(true); } : undefined} onChange={changeAnswer} /></section>}
        <div hidden={sectionId !== "reports"}>{(record.result === null || showScoredAnswers) && <AssessmentReports organizationId={organizationId} assessmentId={internalId} revision={record.revision} reports={record.reports} limits={record.reportLimits} readOnly={!hasPermission(role, "reports.manage") || !editable || busy || conflict} onChanged={refreshReports} onBusyChange={setReportBusy} onDirtyChange={setReportDirty} />}</div>
        {sectionId === "review" && <AssessmentReview record={record} answers={answers} weightUnit={measurementUnits.weight} scanStatus={scanStepStatus} scanSession={scanSession} scanRequired={scanAccess === true && !isUnderOneYearOldForFaceScan(record.patient.dateOfBirth)} organizationId={organizationId} assessmentId={internalId} onSection={(id, fieldId) => { void selectSection(id, false, fieldId); }} />}
      </div>
    </div>
    <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border border-border bg-card px-4 py-3 sm:px-5">
      <Button variant="outline" className="h-10" isDisabled={index <= 0 || locked} onPress={() => { void selectSection(tabs[index - 1]!.id); }}><ArrowLeft aria-hidden="true"/>Back</Button>
      <div className="flex flex-wrap gap-2">{editable && <Button variant="outline" className="h-10" isDisabled={locked || !dirty} onPress={() => { void saveCurrentSection(); }}>{busy ? "Saving…" : "Save"}</Button>}{index < tabs.length - 1 ? <Button className="h-10" isDisabled={locked} onPress={() => { void selectSection(tabs[index + 1]!.id, true); }}>Continue<ArrowRight aria-hidden="true"/></Button> : editable && hasPermission(role, "assessments.submit") && <Button className="h-10" isDisabled={locked || reportDirty || progress.percent !== 100} onPress={() => { void openVerification(); }}>Submit and request score<ArrowRight aria-hidden="true"/></Button>}</div>
    </footer>
    </div>
    {contactOpen && <Dialog isOpen isDismissable={!busy} showCloseButton={!busy} ariaLabel="Update patient contact" onOpenChange={open => { if (!busy) setContactOpen(open); }}><DialogTitle>Patient contact</DialogTitle><p className="text-sm text-muted-foreground">This number is saved to the patient's profile.</p><form className="mt-4 grid gap-4" noValidate onSubmit={event => { event.preventDefault(); void updateContact(); }}><label className="grid gap-2 text-sm font-medium">Phone number<Input autoFocus type="tel" inputMode="numeric" pattern={patientPhonePattern} value={phone} onChange={event => { setPhone(event.target.value); setError(""); }} required disabled={busy}/></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex justify-end gap-2"><Button variant="outline" isDisabled={busy} onPress={() => setContactOpen(false)}>Cancel</Button><Button type="submit" isDisabled={busy}>Save contact</Button></div></form></Dialog>}
    {verificationRecord && <AssessmentSubmissionDialog key={verificationRecord.reviewToken} record={verificationRecord} scanStatus={scanStepStatus} scanSession={scanSession} busy={busy} onClose={() => setVerificationRecord(null)} onEdit={id => { setVerificationRecord(null); void selectSection(id); }} onSubmit={submit} />}
    {navigationDialog}
    {discardOpen && <Dialog isOpen ariaLabel="Load saved assessment" onOpenChange={setDiscardOpen}><DialogTitle>Load saved assessment?</DialogTitle><p className="text-sm text-muted-foreground">Your local changes will be replaced with the saved answers.</p><div className="flex justify-end gap-2"><Button variant="outline" onPress={() => setDiscardOpen(false)}>Keep editing</Button><Button variant="destructive" onPress={() => { setDiscardOpen(false); setError(""); void reload().catch(handleError); }}>Load saved answers</Button></div></Dialog>}
  </div>;
}
