import { assessFaceScanRange, reportFaceScanAdditionalMetricGroups, type FaceScanSession, type GeneratedReport } from "@niq/application-contracts";
import { reportAge } from "../../../../packages/report-pdf/src/generated-report-format";

const postureLabels = {
  resting: "Resting",
  standing: "Standing",
  walking: "Walking",
  exercising: "Exercising",
};

/** Project available scan values for the local report snapshot, outside the model input. */
export function reportVitalObservations(session: FaceScanSession | null, approved: boolean): GeneratedReport["metrics"] {
  if (!session) return [];
  const metrics: GeneratedReport["metrics"] = [];
  const measuredAt = session.historicalSource?.capturedAt ?? session.completedAt;
  const face = (id: string, label: string, raw: number | string | null | undefined, unit?: string, rangeKey?: string, rangeValue = raw) => {
    if (raw === null || raw === undefined || raw === "") return;
    const range = rangeKey && session.context && rangeValue !== undefined ? assessFaceScanRange(rangeKey, rangeValue, session.context) : null;
    metrics.push({ id, label, value: String(raw), source: "face_scan",
      ...(unit ? { unit } : {}), ...(measuredAt ? { measuredAt } : {}),
      ...(range ? { referenceRange: range.reference, outsideReferenceRange: range.outside } : {}),
      ...(session.historicalSource ? { historicalSource: session.historicalSource } : {}) });
  };
  const { result, score, context } = session;
  const scored = score?.status === "SCORED" ? score : null;
  face("vital_iq_points", "Vital IQ points", scored?.points);
  face("wellness_score", "Wellness score", result?.wellnessScore ?? (approved ? scored?.wellnessScore : null), "/100");
  face("health_risk_score", "Health risk score", result?.healthRiskScore, "/100");
  face("physiological_score", "Physiological health score", result?.physiologicalScore, "/100");
  face("mental_wellbeing_score", "Mental wellbeing score", result?.mentalWellbeingScore, "/100");
  face("heart_rate", "Heart rate", result?.vitals?.heartRate, "bpm", "heartRate");
  face("oxygen_saturation", "Oxygen saturation", result?.vitals?.oxygenSaturation, "%", "oxygenSaturation");
  face("respiratory_rate", "Breathing rate", result?.vitals?.respiratoryRate, "/min", "respiratoryRate");
  const systolic = result?.vitals?.systolic;
  const diastolic = result?.vitals?.diastolic;
  const pressure = systolic != null && diastolic != null ? `${systolic}/${diastolic}` : null;
  face("systolic", "Systolic blood pressure", systolic, "mmHg", "bloodPressure", pressure);
  face("diastolic", "Diastolic blood pressure", diastolic, "mmHg", "bloodPressure", pressure);
  const details = result?.additionalMetrics;
  for (const group of reportFaceScanAdditionalMetricGroups) for (const metric of group.metrics) {
    const value = metric.key === "stressIndex" ? score?.stressIndex ?? details?.stressIndex : details?.[metric.key];
    face(metric.id, metric.label, value, metric.unit, metric.key);
  }
  face("stress_band", "Stress band", score?.stressBand);
  if (approved) {
    face("wellness_points", "Wellness score points", scored?.wellnessPoints);
    face("stress_points", "Stress index points", scored?.stressPoints);
    if ((result || scored) && context) {
      face("scan_age_years", "Age at scan", reportAge(context.dob, measuredAt), "years");
      const gender = context.gender === "female" ? "Female" : context.gender === "male" ? "Male" : undefined;
      face("scan_gender", "Gender at scan", gender);
      face("scan_height_cm", "Height at scan", context.heightCm, "cm");
      face("scan_weight_kg", "Weight at scan", context.weightKg, "kg");
      face("scan_posture", "Posture", postureLabels[context.posture]);
    }
  }
  return metrics;
}
