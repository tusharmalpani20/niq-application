import { z } from "zod";
import { cancerTypeOptions } from "./assessment-form-options";

export const ASSESSMENT_ANSWER_TEXT_LIMIT = 2000;
export const ASSESSMENT_FORM_VERSION = "niq-final-overlay-v5";
export const OTHER_DRUG_CLASS_ID = "other";
const chemotherapy = "current_cancer_treatment_chemotherapy";
const otherTreatment = "current_cancer_treatment_other";
const currentTreatmentAllowed = { fieldId: "treatment_status", notEquals: "treatment_status_newly_diagnosed" };
const kidneyDisease = "co_morbidities_kidney_disease";
export type FormAnswer = string | number | string[] | null;
export type FormAnswers = Record<string, FormAnswer>;
export type FormField = {
  id: string; label: string; kind: "text" | "text_list" | "number" | "date" | "select" | "multi_select" | "calculated";
  required: boolean; owner: "application" | "scoring" | "supporting" | "context"; source: string;
  options?: Array<{ id: string; label: string }>; visibleWhen?: Array<{ fieldId: string; equals?: string; notEquals?: string; includes?: string; includesAny?: string[]; nonEmpty?: true }>;
  min?: number; exclusiveMin?: boolean; integer?: boolean; readOnly?: boolean; unit?: string;
};
/** Display correction only: identifiers and scoring inputs remain unchanged. */
export const assessmentOptionDisplayLabel = (optionId: string, label: string): string =>
  optionId === "dietary_symptoms_mouth_sores" ? "Mouth Ulcers / Mucositis" : label;
export function assessmentFormDisplayLabels(manifest: AssessmentFormManifest): AssessmentFormManifest {
  const needsCorrection = manifest.sections.some(section => section.fields.some(field =>
    field.options?.some(option => assessmentOptionDisplayLabel(option.id, option.label) !== option.label)));
  if (!needsCorrection) return manifest;
  return { ...manifest, sections: manifest.sections.map(section => ({ ...section, fields: section.fields.map(field => ({
    ...field, ...(field.options ? { options: field.options.map(option => ({ ...option, label: assessmentOptionDisplayLabel(option.id, option.label) })) } : {}),
  })) })) };
}
export type DrugClassSuggestion = { cancerTypeId: string | null; treatmentTypeId: string; classId: string };
export type AssessmentFormManifest = { version: string; preConditioningStartPolicy?: "date_window" | "relative_guidance"; sections: Array<{ id: string; title: string; fields: FormField[] }>; drugClassSuggestions?: DrugClassSuggestion[] };
const withOtherDrugClass = (options: Array<{ id: string; label: string }>) =>
  options.some(option => option.id === OTHER_DRUG_CLASS_ID) ? options : [...options, { id: OTHER_DRUG_CLASS_ID, label: "Other" }];
/** The published catalogue stores cancer suggestions. The picker uses their union by treatment. */
export function treatmentDrugClassIds(manifest: AssessmentFormManifest, answers: FormAnswers): string[] {
  const treatments = answers.current_cancer_treatment;
  if (!Array.isArray(treatments)) return [];
  return [...new Set((manifest.drugClassSuggestions ?? [])
    .filter(mapping => mapping.treatmentTypeId !== otherTreatment && treatments.includes(mapping.treatmentTypeId))
    .map(mapping => mapping.classId))];
}

function applyTreatmentFieldRules(manifest: AssessmentFormManifest): AssessmentFormManifest {
  const mappedTreatments = [...new Set((manifest.drugClassSuggestions ?? [])
    .filter(mapping => mapping.treatmentTypeId !== otherTreatment && mapping.classId !== OTHER_DRUG_CLASS_ID)
    .map(mapping => mapping.treatmentTypeId))];
  return { ...manifest, version: ASSESSMENT_FORM_VERSION, sections: manifest.sections.map(section => section.id === "treatment" ? {
    ...section, fields: section.fields.map(field => {
      switch (field.id) {
        case "current_cancer_treatment":
        case "treatment_cycle_number":
        case "treatment_cycle_frequency":
          return { ...field, visibleWhen: [currentTreatmentAllowed] };
        case "chemotherapy_cycle_days":
          return { ...field, visibleWhen: [{ fieldId: "current_cancer_treatment", includes: chemotherapy }, currentTreatmentAllowed] };
        case "drug_classes":
          return { ...field, visibleWhen: [{ fieldId: "current_cancer_treatment", includesAny: mappedTreatments }, currentTreatmentAllowed] };
        default:
          return field;
      }
    }),
  } : section) };
}
const option = z.object({ id: z.string().min(1), label: z.string().min(1) });
export const foodRestrictionConfigSchema = z.object({
  options: z.array(z.object({ id: z.string().regex(/^[a-z][a-z0-9_]{0,79}$/u), label: z.string().trim().min(1).max(100) }).strict()).max(50),
}).strict().refine(({ options }) => new Set(options.map(item => item.id)).size === options.length &&
  options.every(item => !["other_allergy", "other_intolerance", "other_food_allergy", "other_food_intolerance"].includes(item.id)), "Invalid food restriction choices");
export const publicAssessmentQuestionnaireSchema = z.object({
  formatVersion: z.literal(2), profile: z.literal("NIQ_FINAL_ASSESSMENT"),
  preConditioningStartPolicy: z.enum(["date_window", "relative_guidance"]).optional(),
  foodRestrictionConfig: foodRestrictionConfigSchema.optional(),
  drugClassConfig: z.object({
    classes: z.array(option).max(200),
    suggestions: z.array(z.object({ cancerTypeId: z.string().min(1).nullable(), treatmentTypeId: z.string().min(1), classId: z.string().min(1) })).max(2000),
  }).optional(),
  sections: z.array(z.object({ id: z.string(), title: z.string(), fields: z.array(z.object({
    id: z.string(), label: z.string(), type: z.string(), unit: z.string().optional(),
    options: z.array(option), dependencies: z.array(z.string()),
  })) })),
  supportingInputs: z.array(z.object({ id: z.string(), label: z.string(), kind: z.string(), unit: z.string().optional(), options: z.array(option).optional() })),
});
const expected: Record<string, Record<string, [string, string]>> = {
  disease_status: { tumour_type: ["multi_select", "F11:F14"], stage: ["select", "F39:F41"], relapse_status: ["select", "F47:F49"] },
  treatment: { treatment_status: ["conditional", "F50:H53"], cancer_surgical_status: ["select", "F54:H57"], current_cancer_treatment: ["multi_select", "F58:F63"], current_medications: ["multi_select", "F66:F75"], supplements_intake: ["multi_select", "F76:F81"] },
  health_history: { co_morbidities: ["multi_select", "F89:F96"], previous_surgeries: ["count", "F97:H98"], family_history_cancer: ["yes_no", "F99:H100"] },
  clinical_gut_health: { appetite_status: ["select", "F101:F103"], gastrointestinal_symptoms: ["multi_select", "F104:F112"] },
  dietary_details: { weight_loss: ["calculated", "F120:H125"], dietary_symptoms: ["multi_select", "F132:F145"], functional_capacity: ["select", "F146:F148"], stress_level: ["select", "F149:F151"], protein_intake: ["derived", "F152:H153"], fluid_intake: ["select", "F154:F156"] },
};
const when = (fieldId: string, equals: string) => ({ fieldId, equals });
const app = (id: string, label: string, kind: FormField["kind"], source: string, extra: Partial<FormField> = {}): FormField => ({ id, label, kind, source, required: false, owner: "application", ...extra });
const choices = (values: string[]) => values.map(label => ({ id: label.toLowerCase().replaceAll(/[^a-z0-9]+/g, "_"), label }));
const applicationFieldPositions: Record<string, number> = {
  planned_treatment_start_date: 53.5,
  drug_classes: 63.5,
  chemotherapy_cycle_days: 65,
  kidney_disease_type: 89.1,
  dialysis_status: 89.2,
  weight_six_months_kg: 120.5,
  diet_preference: 131.5,
  has_intolerance: 119.1,
  intolerances: 119.2,
  allergy_details: 119.3,
  intolerance_details: 119.4,
};

/** Merge only the supported final profile with the application overlay. Never import scoring formulas or points. */
export function buildAssessmentForm(input: unknown): AssessmentFormManifest {
  const remote = publicAssessmentQuestionnaireSchema.parse(input);
  const seen = new Set<string>();
  const sections = remote.sections.map(section => {
    const spec = expected[section.id];
    if (!spec || seen.has(section.id)) throw new Error("Unsupported questionnaire section");
    seen.add(section.id);
    const fields = section.fields.map(field => {
      if (!spec[field.id] || spec[field.id]![0] !== field.type || seen.has(field.id)) throw new Error("Unsupported questionnaire field");
      seen.add(field.id);
      const dependencies: Record<string, string[]> = { treatment_status: ["palliative_status", "palliative_timing"], previous_surgeries: ["previous_surgery_count"], weight_loss: ["previous_weight_kg", "current_weight_kg"], protein_intake: ["dietary_intake"] };
      const requiredDependencies = dependencies[field.id] ?? [];
      if (field.dependencies.length !== requiredDependencies.length || requiredDependencies.some((id, index) => field.dependencies[index] !== id)) throw new Error("Unsupported questionnaire dependencies");
      if (new Set(field.options.map(o => o.id)).size !== field.options.length) throw new Error("Duplicate option identifiers");
      const calculated = field.type === "calculated" || field.type === "derived";
      if (!calculated && !field.options.length) throw new Error("Questionnaire options missing");
      return { id: field.id, label: field.label, kind: calculated ? "calculated" : field.type === "multi_select" ? "multi_select" : "select", required: false, owner: "scoring", source: spec[field.id]![1], options: field.options.map(option => ({ ...option, label: assessmentOptionDisplayLabel(option.id, option.label) })), readOnly: calculated, unit: field.unit } as FormField;
    });
    const optionalLegacyStress = section.id === "dietary_details" && !fields.some(field => field.id === "stress_level") ? 1 : 0;
    if (fields.length !== Object.keys(spec).length - optionalLegacyStress) throw new Error("Questionnaire fields missing");
    return { id: section.id, title: section.title, fields };
  });
  if (sections.length !== 5) throw new Error("Questionnaire sections missing");
  const personal = { id: "personal_details", title: "Personal details", fields: [
    app("patient_name", "Patient name", "text", "B2:C2", { owner: "context", required: true, readOnly: true }),
    app("age", "Age", "number", "B3:C3", { owner: "context", required: true, readOnly: true, min: 0 }),
    app("gender", "Gender", "text", "B4:F6", { owner: "context", required: true, readOnly: true }),
    app("contact", "Contact number", "text", "B7:C7", { required: true, owner: "context", readOnly: true }),
    app("height_cm", "Height", "number", "B8:C8", { required: true, min: 0, exclusiveMin: true, unit: "cm" }),
    app("bmi", "BMI", "calculated", "B10;H2", { readOnly: true }),
  ] };
  sections.unshift(personal);
  const section = (id: string) => sections.find(s => s.id === id)!;
  const add = (id: string, ...fields: FormField[]) => section(id).fields.push(...fields);
  add("disease_status",
    app("cancer_type", "Type of cancer", "select", "F15:F38", { options: cancerTypeOptions }),
    app("cancer_type_other", "Specify cancer type", "text", "H15", { required: true, visibleWhen: [when("cancer_type", "cancer_other")] }),
    app("metastasis_site", "Metastasis site", "select", "F42:H46", { required: true, options: choices(["Brain", "Liver", "Lung", "Bone", "Others"]), visibleWhen: [when("stage", "stage_metastatic")] }),
    app("metastasis_other", "Specify metastasis site", "text", "H42", { required: true, visibleWhen: [when("stage", "stage_metastatic"), when("metastasis_site", "others")] }));
  add("treatment",
    ...(remote.preConditioningStartPolicy === "relative_guidance" ? [] : [app("planned_treatment_start_date", "Planned treatment start date", "date", "APP_TREATMENT_START_DATE", { visibleWhen: [when("treatment_status", "treatment_status_newly_diagnosed")] })]),
    app("surgery_date", "Surgery date", "date", "H54", { required: true, visibleWhen: [when("cancer_surgical_status", "cancer_surgical_status_done")] }),
    app("planned_surgery_date", "Planned surgery date", "date", "H54", { required: true, visibleWhen: [when("cancer_surgical_status", "cancer_surgical_status_planned")] }),
    app("treatment_cycle_number", "Cycle number", "text", "B64:F64"),
    app("chemotherapy_cycle_days", "Chemotherapy cycle length", "select", "18 Nov NIQ meeting", {
      options: ["14", "21", "28"].map(id => ({ id, label: `${id} days` })),
      visibleWhen: [{ fieldId: "current_cancer_treatment", includes: chemotherapy }],
    }));
  if (remote.drugClassConfig) {
    const { classes, suggestions } = remote.drugClassConfig;
    const treatments = section("treatment").fields.find(field => field.id === "current_cancer_treatment")?.options ?? [];
    const classIds = new Set(classes.map(item => item.id));
    if (classIds.size !== classes.length || suggestions.some(item => !classIds.has(item.classId) || !treatments.some(option => option.id === item.treatmentTypeId) || (item.cancerTypeId !== null && !cancerTypeOptions.some(option => option.id === item.cancerTypeId)))) throw new Error("Invalid drug class configuration");
    add("treatment", app("drug_classes", "Drug classes", "multi_select", "RULE_DRUG_CLASSES", { options: withOtherDrugClass(classes) }));
  }
  const treatments = section("treatment").fields.find(field => field.id === "current_cancer_treatment")!;
  treatments.options = treatments.options?.filter(option => option.id !== otherTreatment);
  if (!treatments.options?.length) throw new Error("Questionnaire treatment options missing");
  const kidneySelected = { fieldId: "co_morbidities", includes: kidneyDisease };
  add("health_history",
    app("kidney_disease_type", "Kidney disease type", "select", "NIQ assessment with changes added, B67", {
      options: [
        { id: "ckd", label: "Chronic Kidney Disease (CKD)" },
        { id: "aki", label: "Acute Kidney Injury (AKI)" },
        { id: "esrd", label: "End-Stage Renal Disease (ESRD)" },
      ],
      visibleWhen: [kidneySelected],
    }),
    app("dialysis_status", "Dialysis status", "select", "NIQ assessment with changes added, B67", {
      options: [
        { id: "haemodialysis", label: "On haemodialysis" },
        { id: "peritoneal_dialysis", label: "On peritoneal dialysis" },
        { id: "not_on_dialysis", label: "Not on dialysis" },
      ],
      visibleWhen: [{ fieldId: "kidney_disease_type", nonEmpty: true }, kidneySelected],
    }),
    app("family_relationship", "Family relationship", "text", "H99", { required: true, visibleWhen: [when("family_history_cancer", "family_history_cancer_yes")] }));
  add("clinical_gut_health", app("bowel_pattern", "Bowel pattern", "select", "F113:F116", { options: choices(["Normal", "Constipation", "Diarrhoea", "Alternating"]) }), app("stool_frequency", "Stool frequency", "select", "F117:F119", { options: [{ id: "daily", label: "Daily" }, { id: "below_3_week", label: "< 3 times/week" }, { id: "above_3_week", label: "> 3 times/week" }] }));
  if (remote.foodRestrictionConfig) {
    const yes = when("has_intolerance", "yes");
    add("clinical_gut_health",
      app("has_intolerance", "Any food allergies or intolerances?", "select", "NIQ assessment with changes added, A103:A106", {
        options: [{ id: "yes", label: "Yes" }, { id: "no", label: "No" }, { id: "unknown", label: "Not sure" }],
      }),
      app("intolerances", "Food allergies and intolerances", "multi_select", "NIQ assessment with changes added, A104:A106", {
        options: [...remote.foodRestrictionConfig.options, { id: "other_allergy", label: "Other food allergy" }, { id: "other_intolerance", label: "Other food intolerance" }],
        required: true, visibleWhen: [yes],
      }),
      app("allergy_details", "Other food allergies", "text_list", "NIQ assessment with changes added, A106", {
        required: true, visibleWhen: [{ fieldId: "intolerances", includes: "other_allergy" }, yes],
      }),
      app("intolerance_details", "Other food intolerances", "text_list", "NIQ assessment with changes added, A103:A106", {
        required: true, visibleWhen: [{ fieldId: "intolerances", includes: "other_intolerance" }, yes],
      }));
  }
  add("dietary_details",
    app("weight_six_months_kg", "Weight 6 months ago", "number", "NIQ assessment with changes added, B151", { min: 0, exclusiveMin: true, unit: "kg" }),
    app("diet_preference", "Diet preference", "select", "APP_DIET_PREFERENCE", { options: choices(["Vegetarian", "Non-Vegetarian", "Eggetarian", "Jain"]) }));
  const support: Record<string, { section: string; kind: string; source: string; extra?: Partial<FormField> }> = {
    current_weight_kg: { section: "personal_details", kind: "number", source: "B9:C9", extra: { required: true, min: 0, exclusiveMin: true } },
    previous_weight_kg: { section: "dietary_details", kind: "number", source: "F120", extra: { min: 0, exclusiveMin: true } },
    dietary_intake: { section: "dietary_details", kind: "select", source: "F126:F131" },
    previous_surgery_count: { section: "health_history", kind: "number", source: "H97", extra: { required: true, min: 1, integer: true, visibleWhen: [when("previous_surgeries", "previous_surgeries_yes")] } },
    palliative_status: { section: "treatment", kind: "select", source: "F53", extra: { required: true, visibleWhen: [when("treatment_status", "treatment_status_palliative_care")] } },
    palliative_timing: { section: "treatment", kind: "select", source: "F53", extra: { required: true, visibleWhen: [when("treatment_status", "treatment_status_palliative_care"), when("palliative_status", "post_treatment")] } },
  };
  for (const input of remote.supportingInputs) {
    const spec = support[input.id];
    if (!spec || seen.has(input.id) || input.kind !== spec.kind) throw new Error("Unsupported supporting input");
    seen.add(input.id);
    if (input.kind === "select" && (!input.options?.length || new Set(input.options.map(o => o.id)).size !== input.options.length)) throw new Error("Supporting options missing or duplicated");
    add(spec.section, app(input.id, input.label, input.kind as FormField["kind"], spec.source, { owner: "supporting", options: input.options, unit: input.unit, ...spec.extra }));
  }
  if (remote.supportingInputs.length !== 6) throw new Error("Supporting inputs missing");
  // Conditions depend on stable IDs, so an incompatible configured option cannot silently hide required detail.
  for (const field of sections.flatMap(s => s.fields)) for (const condition of field.visibleWhen ?? []) {
    const parent = sections.flatMap(s => s.fields).find(f => f.id === condition.fieldId);
    if (!parent || (condition.equals !== undefined && !parent.options?.some(o => o.id === condition.equals)) ||
      (condition.includes !== undefined && (parent.kind !== "multi_select" || !parent.options?.some(o => o.id === condition.includes)))) {
      throw new Error("Unsupported conditional option");
    }
  }
  // Preserve workbook reading order even when a configured projection reorders its sections.
  const order = ["personal_details", ...Object.keys(expected)];
  sections.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  for (const section of sections) section.fields.sort((a, b) => {
    // App-only fields use semantic placement after their controlling question.
    const position = (field: FormField) => applicationFieldPositions[field.id] ?? Number(field.source.match(/\d+/)?.[0]);
    return position(a) - position(b);
  });
  return applyTreatmentFieldRules({ version: ASSESSMENT_FORM_VERSION, sections, ...(remote.preConditioningStartPolicy ? { preConditioningStartPolicy: remote.preConditioningStartPolicy } : {}), ...(remote.drugClassConfig ? { drugClassSuggestions: remote.drugClassConfig.suggestions.filter(item => item.treatmentTypeId !== otherTreatment) } : {}) });
}

/** Apply current form behavior to open drafts without changing submitted snapshots. */
export function upgradeDraftAssessmentForm(manifest: AssessmentFormManifest): AssessmentFormManifest {
  manifest = assessmentFormDisplayLabels(manifest);
  const hasLegacyVersion = manifest.version === "niq-final-overlay-v1";
  const drugClass = manifest.sections.flatMap(section => section.fields).find(field => field.id === "drug_classes");
  if (hasLegacyVersion || (drugClass && !drugClass.options?.some(option => option.id === OTHER_DRUG_CLASS_ID))) {
    manifest = { ...manifest, sections: manifest.sections.map(section => ({
      ...section,
      fields: section.fields.map(field => {
        if (field.id === "drug_classes") return { ...field, options: withOtherDrugClass(field.options ?? []) };
        if (hasLegacyVersion && field.id === "metastasis_site") return { ...field, required: true };
        return field;
      }),
    })) };
  }
  return /^niq-final-overlay-v[1-4]$/u.test(manifest.version) ? applyTreatmentFieldRules(manifest) : manifest;
}
