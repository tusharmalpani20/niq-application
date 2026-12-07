import { AssessmentDateInput } from "./AssessmentDateInput";
import { AssessmentTextList } from "./AssessmentTextList";
import { ASSESSMENT_ANSWER_TEXT_LIMIT, OTHER_DRUG_CLASS_ID, calculateAssessmentWeightChange, isAssessmentFieldApplicable, treatmentDrugClassIds, type AssessmentFormManifest, type FormAnswer, type FormAnswers, type FormField } from "@niq/application-contracts";
import { AssessmentWeightComparison } from "./AssessmentWeightComparison";
import { AssessmentBmiCard } from "./AssessmentBmiCard";
import { Tooltip, TooltipTrigger } from "../../components/ui/tooltip";
import { Pill, X } from "lucide-react";
import { SearchCombobox } from "../../components/ui/combobox";
import { ChoiceGroup, MultipleChoiceGroup } from "../../components/ui/choice-group";
import { Input } from "../../components/ui/input";
import { Button } from "../../components/ui/button";
import { Link } from "react-router-dom";
import { assessmentNumericInput } from "./assessmentNumericInput";
import { AssessmentMeasurementInput, AssessmentMeasurementUnitControl } from "./AssessmentMeasurementInput";
import { metricUnits, type MeasurementUnits } from "./measurement-units";
import { TumourTypeIcon } from "./TumourTypeIcon";
import { CancerTypeIcon } from "./CancerTypeIcon";
import { DiseaseChoiceIcon } from "./DiseaseChoiceIcon";
import { TreatmentChoiceIcon } from "./TreatmentChoiceIcon";
import { MedicationSupplementIcon } from "./MedicationSupplementIcon";
import { HealthHistoryChoiceIcon } from "./HealthHistoryChoiceIcon";
import { ClinicalGutChoiceIcon } from "./ClinicalGutChoiceIcon";
import { DietaryIntakeIcon } from "./DietaryIntakeIcon";
import { DietaryPreferenceIcon } from "./DietaryPreferenceIcon";
import { DietaryStatusIcon } from "./DietaryStatusIcon";
import { DietarySymptomIcon } from "./DietarySymptomIcon";
import { formatGenderAnswer } from "./formatGenderAnswer";
import { PatientGenderIcon } from "../../components/PatientGenderIcon";
import { assessmentOptionLabel } from "./assessmentOptionLabel";
export { assessmentNumericInput } from "./assessmentNumericInput";

export type AssessmentFieldsProps = {
  section: AssessmentFormManifest["sections"][number]; answers: FormAnswers;
  manifest?: AssessmentFormManifest;
  onChange: (id: string, value: FormAnswer) => void; errors: Record<string, string>; readOnly: boolean; heightSourceDate?: string; onEditContact?: () => void;
  patientReference?: string; canEditPatient?: boolean; canCorrectDob?: boolean;
  measurementUnits?: MeasurementUnits; onMeasurementUnitsChange?: (units: MeasurementUnits) => void; assessmentDate?: string;
};
function calculated(field: FormField, answers: FormAnswers): string {
  if (field.id === "protein_intake") return "Derived from dietary intake when you submit for scoring";
  const current = answers.current_weight_kg; const previous = answers.previous_weight_kg;
  if (field.id === "weight_loss") {
    const loss = typeof previous === "number" && typeof current === "number" ? calculateAssessmentWeightChange(previous, current) : null;
    if (loss === null) return "Enter previous and current weight";
    return loss === 0 ? "No change" : `${Math.abs(loss).toFixed(1)}% ${loss > 0 ? "loss" : "gain"}`;
  }
  return "Calculated when scored";
}
const explicitNoneFields = new Set(["current_medications", "supplements_intake", "co_morbidities", "gastrointestinal_symptoms"]);
const diseaseChoiceFields = new Set(["stage", "metastasis_site", "relapse_status"]);
const treatmentChoiceFields = new Set(["treatment_status", "palliative_status", "palliative_timing", "cancer_surgical_status"]);
const intakeChoiceFields = new Set(["current_medications", "supplements_intake"]);
const healthHistoryChoiceFields = new Set(["previous_surgeries", "family_history_cancer"]);
const clinicalGutChoiceFields = new Set(["appetite_status", "bowel_pattern", "stool_frequency"]);
const dietaryChoiceFields = new Set(["dietary_intake"]);
const dietaryStatusFields = new Set(["functional_capacity", "stress_level", "fluid_intake"]);
const dropdownFields = new Set(["diet_preference", "kidney_disease_type", "dialysis_status", "chemotherapy_cycle_days"]);
export function addAssessmentMultiChoice(selected: string[], choice: string, exclusiveChoice?: string): string[] {
  if (exclusiveChoice && choice === exclusiveChoice) return [choice];
  return [...selected.filter(item => item !== exclusiveChoice), choice];
}
const otherFields: Record<string, { option: string; detail: string }> = {
  cancer_type: { option: "cancer_other", detail: "cancer_type_other" },
  metastasis_site: { option: "others", detail: "metastasis_other" },
};
/** Keep conditional follow-ups with their controlling question, not behind a separator. */
export function assessmentFieldGroups(fields: FormField[], answers: FormAnswers): FormField[][] {
  const visible = fields.filter(field => isAssessmentFieldApplicable(field, answers));
  const parents: Record<string, string> = { age: "patient_name", gender: "patient_name", contact: "patient_name", current_weight_kg: "height_cm", bmi: "height_cm", previous_weight_kg: "weight_loss", weight_six_months_kg: "weight_loss", protein_intake: "dietary_intake", treatment_cycle_number: "current_cancer_treatment", treatment_cycle_frequency: "current_cancer_treatment" };
  const root = (field: FormField): string => {
    // Drug classes has its own position below the current-treatment group.
    if (field.id === "drug_classes") return field.id;
    const parentId = parents[field.id] ?? field.visibleWhen?.find(condition => condition.notEquals === undefined)?.fieldId;
    const parent = visible.find(item => item.id === parentId);
    return parent ? root(parent) : field.id;
  };
  const groups = new Map<string, FormField[]>();
  for (const field of visible) { const id = root(field); groups.set(id, [...(groups.get(id) ?? []), field]); }
  return [...groups.values()].map(group => group[0]?.id === "weight_loss" ? [...group.filter(field => field.id !== "weight_loss"), ...group.filter(field => field.id === "weight_loss")] : group);
}
export function AssessmentFields({ section, answers, manifest, onChange, errors, readOnly, heightSourceDate, onEditContact, patientReference, canEditPatient, canCorrectDob, measurementUnits = metricUnits, onMeasurementUnitsChange, assessmentDate }: AssessmentFieldsProps) {
  const renderField = (field: FormField) => {
    const id = `assessment-field-${field.id}`; const errorId = `${id}-error`;
    const value = answers[field.id]; const error = errors[field.id];
    if (field.kind === "text_list") return <AssessmentTextList key={field.id} id={id} label={field.label}
      entries={Array.isArray(value) ? value : []} onChange={entries => onChange(field.id, entries)} readOnly={readOnly} error={error} />;
    const label = `${field.label}${field.unit && field.unit !== "surgeries" ? ` (${field.unit})` : ""}`;
    const required = field.required ? <><span aria-hidden="true" className="ml-1 text-destructive">*</span><span className="sr-only"> (required)</span></> : null;
    const errorMarkup = error ? <p id={errorId} className="text-sm text-destructive" role="alert">{error}</p> : null;
    const reset = value !== undefined && value !== null && value !== "" && !readOnly && !field.readOnly && field.kind !== "calculated" ? <TooltipTrigger><Button variant="ghost" size="icon" className="size-8" aria-label={`Clear ${field.label}`} onPress={() => onChange(field.id, null)}><X className="size-3.5" /></Button><Tooltip>Clear {field.label.toLowerCase()}</Tooltip></TooltipTrigger> : null;
    if (field.kind === "multi_select") {
      const selected = Array.isArray(value) ? value : [];
      const decoratedLongChoices = intakeChoiceFields.has(field.id) || field.id === "co_morbidities" || field.id === "gastrointestinal_symptoms" || field.id === "dietary_symptoms";
      const longChoiceIcon = (optionId: string) => field.id === "co_morbidities" ? <HealthHistoryChoiceIcon type={optionId} /> : field.id === "gastrointestinal_symptoms" ? <ClinicalGutChoiceIcon type={optionId} /> : field.id === "dietary_symptoms" ? <DietarySymptomIcon type={optionId} /> : <MedicationSupplementIcon type={optionId} />;
      const allOptions = [...(field.options ?? []).map(option => ({ ...option, label: assessmentOptionLabel(field, option.id) })), ...(explicitNoneFields.has(field.id) ? [{ id: "__none__", label: "None" }] : [])];
      if (allOptions.length <= 6 && field.id !== "drug_classes" && field.id !== "intolerances") return <fieldset id={id} key={field.id} tabIndex={-1} aria-describedby={error ? errorId : undefined} aria-invalid={Boolean(error)} className="col-[1/-1] min-w-0 space-y-3">
        <legend className="mb-2 w-full text-base font-medium"><span className="flex min-h-8 items-center justify-between gap-2"><span>{label}{required}</span>{reset}</span></legend>
        <MultipleChoiceGroup label={label} options={allOptions} value={Array.isArray(value) && !selected.length && explicitNoneFields.has(field.id) ? ["__none__"] : selected} disabled={readOnly} iconTiles={field.id === "tumour_type" || field.id === "current_cancer_treatment"} renderIcon={field.id === "tumour_type" ? optionId => <TumourTypeIcon type={optionId} /> : field.id === "current_cancer_treatment" ? optionId => <TreatmentChoiceIcon type={optionId} /> : undefined} onChange={next => {
          if (next.includes("__none__") && !selected.includes("__none__") && selected.length) onChange(field.id, []);
          else { const choices = next.filter(id => id !== "__none__"); onChange(field.id, choices.length ? choices : next.includes("__none__") ? [] : null); }
        }} />{errorMarkup}
      </fieldset>;
      const drugClassIds = field.id === "drug_classes" && manifest ? treatmentDrugClassIds(manifest, answers) : undefined;
      const options = (field.options ?? [])
        .filter(option => !selected.includes(option.id) && (!drugClassIds || option.id === OTHER_DRUG_CLASS_ID || drugClassIds.includes(option.id)))
        .map(option => ({ ...option, label: assessmentOptionLabel(field, option.id),
          ...(field.id === "drug_classes" && option.id === "anthracyclines" ? { searchAliases: ["Arthracyclines", "Anthracyllicines"] } : {}),
        }));
      if (field.id === "drug_classes") {
        // Saved rule versions can include Other among the named classes.
        options.sort((a, b) => Number(a.id === OTHER_DRUG_CLASS_ID) - Number(b.id === OTHER_DRUG_CLASS_ID));
      }
      if (explicitNoneFields.has(field.id)) options.push({ id: "__none__", label: "None" });
      return <fieldset id={id} key={field.id} tabIndex={-1} disabled={readOnly} aria-describedby={error ? errorId : undefined} aria-invalid={Boolean(error)} className="col-[1/-1] min-w-0 space-y-3">
        <legend className="mb-2 w-full text-base font-medium"><span className="flex min-h-8 items-center justify-between gap-2"><span>{label}{required}</span>{reset}</span></legend>
        {Array.isArray(value) && <div className="flex flex-wrap items-center gap-2">{selected.length ? selected.map(item => <span key={item} className="inline-flex max-w-full items-center rounded-full border border-primary/20 bg-primary/5 pl-3 text-base">
          {decoratedLongChoices && <span className="mr-2 text-primary" aria-hidden="true">{longChoiceIcon(item)}</span>}
          <span className="break-words">{assessmentOptionLabel(field, item)}</span>
          <Button variant="ghost" size="icon" className="ml-1 size-9 rounded-full" isDisabled={readOnly} aria-label={`Remove ${assessmentOptionLabel(field, item)}`} onPress={() => onChange(field.id, selected.length === 1 ? null : selected.filter(choice => choice !== item))}><X className="size-3.5" /></Button>
        </span>) : explicitNoneFields.has(field.id) ? <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 pl-3 text-base">{decoratedLongChoices && <span className="mr-2 text-primary" aria-hidden="true">{longChoiceIcon("__none__")}</span>}None<Button variant="ghost" size="icon" className="ml-1 size-9 rounded-full" isDisabled={readOnly} aria-label={`Remove None from ${field.label}`} onPress={() => onChange(field.id, null)}><X className="size-3.5" /></Button></span> : <span className="text-base text-muted-foreground">No selections</span>}</div>}
        {!readOnly && <div className="max-w-md"><SearchCombobox large key={JSON.stringify(value)} label={`Add ${field.label.toLowerCase()}`} placeholder={field.id === "drug_classes" ? "Search drug classes…" : `Add ${field.label.toLowerCase()}…`} options={options} value={null} onChange={choice => onChange(field.id, choice === "__none__" ? [] : addAssessmentMultiChoice(selected, choice, field.id === "drug_classes" ? OTHER_DRUG_CLASS_ID : undefined))} invalid={Boolean(error)} describedBy={error ? errorId : undefined} renderIcon={field.id === "drug_classes" ? () => <Pill className="size-5" aria-hidden="true" /> : decoratedLongChoices ? longChoiceIcon : undefined} primaryHighlight={decoratedLongChoices} /></div>}
        {field.id === "drug_classes" && !readOnly && <p className="text-sm text-muted-foreground">Showing classes for the selected treatment types. Choose Other if the class is missing.</p>}
        {errorMarkup}
      </fieldset>;
    }
    if (field.id === "bmi") return <AssessmentBmiCard key={field.id} answers={answers} />;
    if (field.readOnly || field.kind === "calculated") return <div key={field.id} id={id} tabIndex={-1} className="space-y-1.5">
      <p className="text-base text-muted-foreground">{label}</p><p className="min-h-8 text-base font-medium">{field.kind === "calculated" ? calculated(field, answers) : value === undefined || value === null || value === "" ? "Not provided" : field.id === "gender" && typeof value === "string" ? <span className="inline-flex items-center gap-2"><span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary"><PatientGenderIcon gender={value} /></span>{formatGenderAnswer(value)}</span> : String(value)}</p>{field.id === "contact" && !value && onEditContact && !readOnly && <Button variant="link" className="px-0" onPress={onEditContact}>Add contact</Button>}{errorMarkup}
      {error && field.id === "age" && patientReference && (canCorrectDob ? <Link className="text-sm text-brand-ink underline" to={`/patients/${encodeURIComponent(patientReference)}?edit=dateOfBirth`}>Correct date of birth in patient details</Link> : <p className="text-sm text-muted-foreground">Ask an organization admin to correct the date of birth.</p>)}
      {error && field.id === "gender" && patientReference && (canEditPatient ? <Link className="text-sm text-brand-ink underline" to={`/patients/${encodeURIComponent(patientReference)}?edit=gender`}>Edit gender in patient details</Link> : <p className="text-sm text-muted-foreground">Ask someone with patient editing access to update this detail.</p>)}
    </div>;
    const isHistoricalWeight = field.id === "previous_weight_kg" || field.id === "weight_six_months_kg";
    if (field.id === "height_cm" || field.id === "current_weight_kg" || isHistoricalWeight) {
      const isHeight = field.id === "height_cm";
      const isPreviousWeight = field.id === "previous_weight_kg";
      const fieldLabel = isPreviousWeight ? "Weight 1 Month Ago" : field.label;
      const unit = isHeight ? measurementUnits.height : measurementUnits.weight;
      return <div key={field.id} className="min-w-0 space-y-2">
        <div className="flex min-h-9 items-center justify-between gap-2"><label htmlFor={id} className="block text-base font-medium">{fieldLabel}{isHistoricalWeight ? ` (${unit})` : ""}{required}</label>{reset}</div>
        {!isHistoricalWeight && <div className="flex min-h-10 items-center"><AssessmentMeasurementUnitControl label={field.label} kind={isHeight ? "height" : "weight"} unit={unit} onUnitChange={next => onMeasurementUnitsChange?.({ ...measurementUnits, [isHeight ? "height" : "weight"]: next })} disabled={typeof value === "string"} /></div>}
        <AssessmentMeasurementInput key={`${id}-${unit}`} id={id} label={fieldLabel} kind={isHeight ? "height" : "weight"} value={value} unit={unit} showQuickValues={!isHistoricalWeight} onChange={next => onChange(field.id, next)} disabled={readOnly} invalid={Boolean(error)} describedBy={error ? errorId : undefined} required={field.required} />
        {isHistoricalWeight && <p className="text-xs text-muted-foreground">Uses the unit selected in Personal details</p>}
        {isHeight && heightSourceDate && <p className="text-xs text-muted-foreground">Height from assessment on {new Date(heightSourceDate).toLocaleDateString()}</p>}
        {errorMarkup}
      </div>;
    }
    const other = otherFields[field.id];
    const showChoices = (field.options?.length || 0) <= 6 && !dropdownFields.has(field.id);
    const renderDropdownIcon = field.id === "cancer_type" ? (optionId: string) => <CancerTypeIcon type={optionId} />
      : field.id === "diet_preference" ? (optionId: string) => <DietaryPreferenceIcon type={optionId} />
      : field.id === "kidney_disease_type" || field.id === "dialysis_status" ? (optionId: string) => <HealthHistoryChoiceIcon type={optionId} />
      : undefined;
    return <div key={field.id} className={`min-w-0 space-y-2 ${field.kind === "select" && showChoices ? "col-[1/-1]" : ""}`}>
      <div className="flex min-h-8 items-center justify-between gap-2"><label htmlFor={id} className="block text-base font-medium">{label}{required}</label>{reset}</div>
      {field.kind === "date" ? <AssessmentDateInput large id={id} label={label} value={typeof value === "string" ? value : ""} disabled={readOnly} required={field.required} invalid={Boolean(error)} describedBy={error ? errorId : undefined} onChange={next => onChange(field.id, next)} /> : field.kind === "select" ? showChoices ? <ChoiceGroup id={id} label={label} options={field.options || []} value={typeof value === "string" ? value : ""} onChange={choice => onChange(field.id, choice)} disabled={readOnly} required={field.required} invalid={Boolean(error)} describedBy={error ? errorId : undefined} iconTiles={diseaseChoiceFields.has(field.id) || treatmentChoiceFields.has(field.id) || healthHistoryChoiceFields.has(field.id) || clinicalGutChoiceFields.has(field.id) || dietaryChoiceFields.has(field.id) || dietaryStatusFields.has(field.id)} renderIcon={diseaseChoiceFields.has(field.id) ? optionId => <DiseaseChoiceIcon type={optionId} /> : treatmentChoiceFields.has(field.id) ? optionId => <TreatmentChoiceIcon type={optionId} /> : healthHistoryChoiceFields.has(field.id) ? optionId => <HealthHistoryChoiceIcon type={optionId} /> : clinicalGutChoiceFields.has(field.id) ? optionId => <ClinicalGutChoiceIcon type={optionId} /> : dietaryChoiceFields.has(field.id) ? optionId => <DietaryIntakeIcon type={optionId} /> : dietaryStatusFields.has(field.id) ? optionId => <DietaryStatusIcon type={optionId} /> : undefined} /> : <SearchCombobox large id={id} label={label} options={field.options || []} value={typeof value === "string" ? value : null} onChange={choice => onChange(field.id, choice)} disabled={readOnly} required={field.required} invalid={Boolean(error)} describedBy={error ? errorId : undefined} primaryHighlight={field.id === "cancer_type"} renderIcon={renderDropdownIcon} onCreate={other ? text => { onChange(field.id, other.option); onChange(other.detail, text); } : undefined} /> : <Input id={id} className="min-h-12 bg-background md:text-base" disabled={readOnly} type={field.kind === "number" ? "number" : "text"} min={field.kind === "number" ? field.min : undefined} step={field.kind === "number" ? field.integer ? 1 : "any" : undefined} inputMode={field.kind === "number" ? "decimal" : undefined} maxLength={ASSESSMENT_ANSWER_TEXT_LIMIT} aria-required={field.required} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} value={typeof value === "string" || typeof value === "number" ? value : ""} onChange={event => {
        const next = field.kind === "number" ? assessmentNumericInput(event.target.value) : event.target.value || null;
        if (field.kind === "number" && typeof next === "number" && field.min !== undefined && next < field.min) return;
        onChange(field.id, next);
      }} />}
      {field.id === "height_cm" && heightSourceDate && <p className="text-xs text-muted-foreground">Height from assessment on {new Date(heightSourceDate).toLocaleDateString()}</p>}
      {errorMarkup}
    </div>;
  };
  return <div className="@container space-y-6">{assessmentFieldGroups(section.fields, answers).map(group => <div key={group[0]!.id} data-question-group={group[0]!.id} className={`grid ${(section.id === "personal_details" || group[0]!.id === "current_cancer_treatment") ? "grid-cols-1 @min-[30rem]:grid-cols-2" : "grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]"} items-start gap-x-6 gap-y-4 border-b border-border pb-6 last:border-b-0 last:pb-0`}>{group.some(field => field.id === "weight_loss") && group.some(field => field.id === "previous_weight_kg") ? <AssessmentWeightComparison answers={answers} unit={measurementUnits.weight} assessmentDate={assessmentDate} showSixMonthChange={group.some(field => field.id === "weight_six_months_kg")}>{group.filter(field => field.id !== "weight_loss").map(renderField)}</AssessmentWeightComparison> : group.map(renderField)}</div>)}</div>;
}
