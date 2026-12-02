import { assessmentAnswerSchema } from "./assessment-workflow";
import { ASSESSMENT_ANSWER_TEXT_LIMIT, ASSESSMENT_FORM_VERSION, OTHER_DRUG_CLASS_ID, treatmentDrugClassIds, type AssessmentFormManifest, type FormAnswers, type FormField } from "./assessment-form";

export function isAssessmentFieldApplicable(field: FormField, answers: FormAnswers): boolean {
  return (field.visibleWhen ?? []).every(test => {
    const value = answers[test.fieldId];
    if (test.nonEmpty) return typeof value === "string" ? value.trim().length > 0 : Array.isArray(value) ? value.length > 0 : false;
    if (test.includes !== undefined) return Array.isArray(value) && value.includes(test.includes);
    if (test.includesAny) return Array.isArray(value) && test.includesAny.some(option => value.includes(option));
    if (test.notEquals !== undefined) return value !== test.notEquals;
    return value === test.equals;
  });
}
/** Clear hidden draft values, including descendants whose parent is itself cleared.
 * Unknown keys remain present so normal validation can reject them.
 */
export function clearInactiveAssessmentAnswers(manifest: AssessmentFormManifest, answers: FormAnswers): FormAnswers {
  const cleaned = { ...answers };
  const conditionalFields = manifest.sections.flatMap(section => section.fields).filter(field => field.visibleWhen?.length);
  let changed: boolean;
  do {
    changed = false;
    for (const field of conditionalFields) {
      if (Object.hasOwn(cleaned, field.id) && !isAssessmentFieldApplicable(field, cleaned)) {
        delete cleaned[field.id];
        changed = true;
      }
    }
  } while (changed);
  if (manifest.version === ASSESSMENT_FORM_VERSION && Array.isArray(cleaned.drug_classes)) {
    const field = manifest.sections.flatMap(section => section.fields).find(item => item.id === "drug_classes");
    const allowed = treatmentDrugClassIds(manifest, cleaned);
    // Drop stale mapped choices, while leaving unrecognized values for ordinary validation.
    const kept = cleaned.drug_classes.filter(id => id === OTHER_DRUG_CLASS_ID || allowed.includes(id) || !field?.options?.some(option => option.id === id));
    if (kept.length) cleaned.drug_classes = kept;
    else delete cleaned.drug_classes;
  }
  return cleaned;
}
const unanswered = (value: unknown) => value === undefined || value === null || value === "" || (typeof value === "string" && !value.trim());
export function assessmentFieldError(field: FormField, value: unknown): string | null {
  if (unanswered(value)) return field.required ? "Required" : null;
  if (field.kind === "calculated") return "Calculated values cannot be supplied";
  if (field.kind === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) return "Enter a valid number";
    if (field.integer && !Number.isSafeInteger(value)) return "Enter a whole number";
    if (field.min !== undefined && (field.exclusiveMin ? value <= field.min : value < field.min)) return "Enter a valid positive value";
    return null;
  }
  if (field.kind === "multi_select") {
    if (!Array.isArray(value) || value.length > 200 || new Set(value).size !== value.length || !value.every(v => typeof v === "string" && field.options?.some(o => o.id === v))) return "Choose valid options";
    if (field.required && !value.length) return "Required";
    if (field.id === "drug_classes" && value.includes(OTHER_DRUG_CLASS_ID) && value.length > 1) return "Other cannot be selected with named drug classes";
    return null;
  }
  if (field.kind === "text_list") {
    if (!Array.isArray(value) || value.length > 100 || !value.every(item => typeof item === "string" && item.trim() && item.length <= 100)) return "Enter valid items";
    if (field.required && !value.length) return "Required";
    if (new Set(value.map(item => item.trim().toLocaleLowerCase())).size !== value.length) return "Remove duplicate items";
    return null;
  }
  if (typeof value !== "string" || value.length > ASSESSMENT_ANSWER_TEXT_LIMIT) return "Enter valid text";
  if (field.kind === "select" && !field.options?.some(o => o.id === value)) return "Choose a valid option";
  if (field.kind === "date") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Enter a valid date";
    const date = new Date(`${value}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "Enter a valid date";
  }
  return null;
}
export type AssessmentCompletion = {
  answered: number; required: number; percent: number | null; configurationError: boolean;
  sections: Array<{ id: string; answered: number; required: number; percent: number | null; missingFieldIds: string[] }>;
};
export function getAssessmentCompletion(manifest: AssessmentFormManifest, answers: FormAnswers): AssessmentCompletion {
  const ids = manifest.sections.flatMap(section => section.fields.map(field => field.id));
  const duplicated = new Set(ids).size !== ids.length;
  const sections = manifest.sections.map(section => {
    const required = section.fields.filter(field => field.required && field.kind !== "calculated" && isAssessmentFieldApplicable(field, answers));
    const missingFieldIds = required.filter(field => assessmentFieldError(field, answers[field.id]) !== null).map(field => field.id);
    const answered = required.length - missingFieldIds.length;
    return { id: section.id, answered, required: required.length, percent: required.length ? Math.floor(answered / required.length * 100) : null, missingFieldIds };
  });
  const required = sections.reduce((sum, section) => sum + section.required, 0);
  const answered = sections.reduce((sum, section) => sum + section.answered, 0);
  const configurationError = duplicated || required === 0;
  return { answered, required, percent: configurationError ? null : Math.floor(answered / required * 100), configurationError, sections };
}
/** Missing draft values are accepted; draft callers clear inactive values before validation. */
export function validateAssessmentAnswers(manifest: AssessmentFormManifest, answers: FormAnswers, options: { requireComplete?: boolean } = {}): Record<string, string> {
  const fields = manifest.sections.flatMap(section => section.fields);
  const errors: Record<string, string> = {};
  for (const id of Object.keys(answers)) {
    const field = fields.find(field => field.id === id);
    if (!field) { errors[id] = "Unknown field"; continue; }
    // Hidden answers do not affect effective validation (historical snapshots may contain them).
    // All supplied data still obeys the same bounded primitive contract as the API request.
    if (!assessmentAnswerSchema.safeParse(answers[id]).success) {
      errors[id] = "Enter a valid answer";
      continue;
    }
    if (!isAssessmentFieldApplicable(field, answers)) continue;
    if (!unanswered(answers[id])) {
      const error = assessmentFieldError(field, answers[id]);
      if (error) errors[id] = error;
      else if (id === "drug_classes" && manifest.version === ASSESSMENT_FORM_VERSION && Array.isArray(answers[id])) {
        const allowed = treatmentDrugClassIds(manifest, answers);
        if (answers[id].some(choice => choice !== OTHER_DRUG_CLASS_ID && !allowed.includes(choice))) {
          errors[id] = "Choose drug classes for the selected treatment";
        }
      }
    }
  }
  if (options.requireComplete) for (const field of fields) {
    if (!isAssessmentFieldApplicable(field, answers) || field.kind === "calculated") continue;
    const error = assessmentFieldError(field, answers[field.id]);
    if (error) errors[field.id] = error;
  }
  if (getAssessmentCompletion(manifest, answers).configurationError) errors._form = "Questionnaire configuration is invalid";
  return errors;
}
export function getEffectiveAssessmentAnswers(manifest: AssessmentFormManifest, answers: FormAnswers): FormAnswers {
  return Object.fromEntries(manifest.sections.flatMap(section => section.fields).filter(field => field.kind !== "calculated" && isAssessmentFieldApplicable(field, answers) && !unanswered(answers[field.id])).map(field => [field.id, answers[field.id]! ]));
}
export function getScoringAssessmentAnswers(manifest: AssessmentFormManifest, answers: FormAnswers): FormAnswers {
  const effective = getEffectiveAssessmentAnswers(manifest, answers);
  return Object.fromEntries(manifest.sections.flatMap(section => section.fields).filter(field =>
    (field.owner === "scoring" || field.owner === "supporting") && effective[field.id] !== undefined &&
    // Current weight is required patient context, not an attempt to answer optional weight loss.
    (field.id !== "current_weight_kg" || effective.previous_weight_kg !== undefined)
  ).map(field => [field.id, effective[field.id]!]));
}
export function calculateAssessmentBmi(heightCm: number, weightKg: number): number | null {
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg) || heightCm <= 0 || weightKg <= 0) return null;
  const result = weightKg / ((heightCm / 100) ** 2);
  return Number.isFinite(result) ? result : null;
}
export function calculateAssessmentWeightChange(previousKg: number, currentKg: number): number | null {
  if (!Number.isFinite(previousKg) || !Number.isFinite(currentKg) || previousKg <= 0 || currentKg <= 0) return null;
  const result = (previousKg - currentKg) / previousKg * 100;
  return Number.isFinite(result) ? result : null;
}
