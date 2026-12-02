import { expect, test } from "bun:test";
import { clearInactiveAssessmentAnswers, getEffectiveAssessmentAnswers, getScoringAssessmentAnswers, isAssessmentFieldApplicable, validateAssessmentAnswers } from "./assessment-form-validation";
import { ASSESSMENT_FORM_VERSION, OTHER_DRUG_CLASS_ID, assessmentFormDisplayLabels, buildAssessmentForm, upgradeDraftAssessmentForm } from "./assessment-form";
function fixture() {
  const field = (id: string, type: string) => ({ id, type, label: id, options: type === "calculated" || type === "derived" ? [] : [{ id: `${id}_yes`, label: "Yes" }], dependencies: [] as string[] });
  const q = { formatVersion: 2, profile: "NIQ_FINAL_ASSESSMENT", sections: [
    { id: "disease_status", title: "Disease", fields: [field("tumour_type", "multi_select"), field("stage", "select"), field("relapse_status", "select")] },
    { id: "treatment", title: "Treatment", fields: [field("treatment_status", "conditional"), field("cancer_surgical_status", "select"), field("current_cancer_treatment", "multi_select"), field("current_medications", "multi_select"), field("supplements_intake", "multi_select")] },
    { id: "health_history", title: "History", fields: [field("co_morbidities", "multi_select"), field("previous_surgeries", "count"), field("family_history_cancer", "yes_no")] },
    { id: "clinical_gut_health", title: "Gut", fields: [field("appetite_status", "select"), field("gastrointestinal_symptoms", "multi_select")] },
    { id: "dietary_details", title: "Dietary", fields: [field("weight_loss", "calculated"), field("dietary_symptoms", "multi_select"), field("functional_capacity", "select"), field("stress_level", "select"), field("protein_intake", "derived"), field("fluid_intake", "select")] },
  ], supportingInputs: ["palliative_status", "palliative_timing", "previous_surgery_count", "previous_weight_kg", "current_weight_kg", "dietary_intake"].map(id => ({ id, label: id, kind: id.includes("weight") || id.endsWith("count") ? "number" : "select", options: [{ id: "post_treatment", label: "Post treatment" }] })) };
  const all = q.sections.flatMap(s => s.fields);
  all.find(f => f.id === "stage")!.options = [{ id: "stage_metastatic", label: "Metastatic" }];
  all.find(f => f.id === "treatment_status")!.options = [{ id: "treatment_status_newly_diagnosed", label: "Newly Diagnosed" }, { id: "treatment_status_palliative_care", label: "Palliative" }];
  all.find(f => f.id === "cancer_surgical_status")!.options = ["done", "planned"].map(id => ({ id: `cancer_surgical_status_${id}`, label: id }));
  all.find(f => f.id === "current_cancer_treatment")!.options = ["chemotherapy", "radiation", "other"].map(id => ({ id: `current_cancer_treatment_${id}`, label: id }));
  all.find(f => f.id === "co_morbidities")!.options = ["kidney_disease", "diabetes"].map(id => ({ id: `co_morbidities_${id}`, label: id }));
  all.find(f => f.id === "treatment_status")!.dependencies = ["palliative_status", "palliative_timing"];
  all.find(f => f.id === "previous_surgeries")!.dependencies = ["previous_surgery_count"];
  all.find(f => f.id === "weight_loss")!.dependencies = ["previous_weight_kg", "current_weight_kg"];
  all.find(f => f.id === "protein_intake")!.dependencies = ["dietary_intake"];
  return q;
}
test("overlay preserves remote labels and IDs, counts current weight only once, and supplies exact cancer list", () => {
  const form = buildAssessmentForm(fixture());
  const fields = form.sections.flatMap(s => s.fields);
  expect(form.sections).toHaveLength(6);
  expect(form.sections[0]!.fields.map(f => f.id)).toEqual(["patient_name", "age", "gender", "contact", "height_cm", "current_weight_kg", "bmi"]);
  expect(form.sections[1]!.fields.map(f => f.id)).toEqual(["tumour_type", "cancer_type", "cancer_type_other", "stage", "metastasis_site", "metastasis_other", "relapse_status"]);
  expect(fields.filter(f => f.id === "current_weight_kg")).toHaveLength(1);
  const cancerOptions = fields.find(f => f.id === "cancer_type")!.options!;
  expect(cancerOptions).toHaveLength(37);
  expect(cancerOptions.find(option => option.id === "cancer_15")?.label).toBe("Kidney/Renal Cancer");
  expect(cancerOptions.filter(option => option.label === "Kidney/Renal Cancer")).toHaveLength(1);
  expect(cancerOptions.map(option => option.label)).toEqual(expect.arrayContaining([
    "Chronic Myeloid Leukemia (CML)", "Triple Negative Breast Cancer", "HER2-Positive Breast Cancer",
    "ER-Positive Breast Cancer", "Biliary Cancer", "Acute Lymphoblastic Leukemia (ALL)",
    "Small Cell Lung Cancer", "Gastrointestinal Stromal Tumour (GIST)", "Mesothelioma",
    "Non-Small Cell Lung Cancer", "Sarcoma", "Kaposi Sarcoma", "B-Cell Lymphomas",
  ]));
  expect(fields.find(f => f.id === "contact")).toMatchObject({ required: true, owner: "context", readOnly: true });
  expect(fields.find(f => f.id === "tumour_type")!.required).toBe(false);
  expect(fields.some(f => f.id === "haemoglobin")).toBe(false);
});
test("unknown versions, missing fields, conditional option changes and wrong dependencies fail closed", () => {
  expect(() => buildAssessmentForm({ ...fixture(), formatVersion: 1 })).toThrow();
  const missing = fixture(); missing.sections[0]!.fields.pop();
  expect(() => buildAssessmentForm(missing)).toThrow();
  const changed = fixture(); changed.sections[0]!.fields[1]!.options = [{ id: "new_option", label: "Other" }];
  expect(() => buildAssessmentForm(changed)).toThrow();
  const deps = fixture(); deps.sections[4]!.fields[0]!.dependencies = ["unknown"];
  expect(() => buildAssessmentForm(deps)).toThrow();
});

test("the revised 18-question payload omits dietary stress and adds app-owned diet preference", () => {
  const revised = fixture();
  revised.sections.find(section => section.id === "dietary_details")!.fields = revised.sections.find(section => section.id === "dietary_details")!.fields.filter(field => field.id !== "stress_level");
  const form = buildAssessmentForm(revised);
  const dietary = form.sections.find(section => section.id === "dietary_details")!.fields;
  expect(dietary.some(field => field.id === "stress_level")).toBe(false);
  expect(dietary.find(field => field.id === "diet_preference")).toMatchObject({ owner: "application", kind: "select", required: false });
  expect(dietary.find(field => field.id === "diet_preference")?.options?.map(option => option.label)).toEqual(["Vegetarian", "Non-Vegetarian", "Eggetarian", "Jain"]);
});

test("published drug class configuration becomes an optional, versioned app field", () => {
  const questionnaire = {
    ...fixture(),
    drugClassConfig: {
      classes: [{ id: "platinum_agents", label: "Platinum agents" }],
      suggestions: [{ cancerTypeId: "cancer_2", treatmentTypeId: "current_cancer_treatment_chemotherapy", classId: "platinum_agents" }],
    },
  };
  const form = buildAssessmentForm(questionnaire);
  const drugClasses = form.sections.find(section => section.id === "treatment")!.fields.find(field => field.id === "drug_classes");
  expect(drugClasses).toMatchObject({ owner: "application", kind: "multi_select", required: false });
  expect(drugClasses?.options).toEqual([...questionnaire.drugClassConfig.classes, { id: OTHER_DRUG_CLASS_ID, label: "Other" }]);
  const withOther = { ...questionnaire, drugClassConfig: { ...questionnaire.drugClassConfig, classes: [...questionnaire.drugClassConfig.classes, { id: OTHER_DRUG_CLASS_ID, label: "Other" }] } };
  expect(buildAssessmentForm(withOther).sections.find(section => section.id === "treatment")?.fields.find(field => field.id === "drug_classes")?.options)
    .toEqual(withOther.drugClassConfig.classes);
  expect(form.drugClassSuggestions).toEqual(questionnaire.drugClassConfig.suggestions);
  expect(() => buildAssessmentForm({ ...questionnaire, drugClassConfig: { ...questionnaire.drugClassConfig, suggestions: [{ ...questionnaire.drugClassConfig.suggestions[0]!, classId: "unknown" }] } })).toThrow("Invalid drug class configuration");
});

test("the pinned rule adds unscored food restrictions below stool frequency and clears hidden answers", () => {
  const fieldIds = (form: ReturnType<typeof buildAssessmentForm>) => form.sections.find(section => section.id === "clinical_gut_health")!.fields.map(field => field.id);
  expect(fieldIds(buildAssessmentForm(fixture()))).not.toContain("has_intolerance");
  const form = buildAssessmentForm({ ...fixture(), foodRestrictionConfig: { options: [{ id: "lactose", label: "Lactose intolerance" }] } });
  expect(fieldIds(form).slice(-5)).toEqual(["stool_frequency", "has_intolerance", "intolerances", "allergy_details", "intolerance_details"]);
  const answers = { has_intolerance: "yes", intolerances: ["lactose", "other_allergy", "other_intolerance"], allergy_details: ["Peanuts", "Fish"], intolerance_details: ["Soy"] };
  expect(validateAssessmentAnswers(form, answers)).toEqual({});
  expect(validateAssessmentAnswers(form, { ...answers, allergy_details: [] }).allergy_details).toBe("Required");
  expect(validateAssessmentAnswers(form, { ...answers, allergy_details: ["Fish", "fish"] }).allergy_details).toBe("Remove duplicate items");
  expect(getScoringAssessmentAnswers(form, answers)).toEqual({});
  for (const status of ["no", "unknown"]) {
    expect(clearInactiveAssessmentAnswers(form, { ...answers, has_intolerance: status })).toEqual({ has_intolerance: status });
  }
});

test("every workbook conditional detail is required only while its parent path is active", () => {
  const form = buildAssessmentForm(fixture());
  const fields = form.sections.flatMap(section => section.fields);
  const cases = [
    ["cancer_type_other", { cancer_type: "cancer_other" }, "Other cancer"],
    ["metastasis_site", { stage: "stage_metastatic" }, "brain"],
    ["metastasis_other", { stage: "stage_metastatic", metastasis_site: "others" }, "Other site"],
    ["surgery_date", { cancer_surgical_status: "cancer_surgical_status_done" }, "2026-01-01"],
    ["planned_surgery_date", { cancer_surgical_status: "cancer_surgical_status_planned" }, "2026-10-01"],
    ["previous_surgery_count", { previous_surgeries: "previous_surgeries_yes" }, 1],
    ["family_relationship", { family_history_cancer: "family_history_cancer_yes" }, "Parent"],
    ["palliative_status", { treatment_status: "treatment_status_palliative_care" }, "post_treatment"],
    ["palliative_timing", { treatment_status: "treatment_status_palliative_care", palliative_status: "post_treatment" }, "post_treatment"],
  ] as const;
  for (const [id, parents, value] of cases) {
    const field = fields.find(field => field.id === id)!;
    expect(isAssessmentFieldApplicable(field, {})).toBe(false);
    expect(isAssessmentFieldApplicable(field, parents)).toBe(true);
    expect(validateAssessmentAnswers(form, parents, { requireComplete: true })[id]).toBe("Required");
    expect(validateAssessmentAnswers(form, { ...parents, [id]: value }, { requireComplete: true })[id]).toBeUndefined();
    expect(getEffectiveAssessmentAnswers(form, { [id]: value })[id]).toBeUndefined();
  }
  const timing = fields.find(field => field.id === "palliative_timing")!;
  expect(isAssessmentFieldApplicable(timing, { palliative_status: "post_treatment" })).toBe(false);
  const site = fields.find(field => field.id === "metastasis_other")!;
  expect(isAssessmentFieldApplicable(site, { metastasis_site: "others" })).toBe(false);
});

test("new assessments collect a planned treatment date only for newly diagnosed patients", () => {
  const form = buildAssessmentForm(fixture());
  const field = form.sections.flatMap(section => section.fields).find(item => item.id === "planned_treatment_start_date")!;
  expect(field).toMatchObject({ kind: "date", owner: "application", required: false });
  expect(isAssessmentFieldApplicable(field, { treatment_status: "treatment_status_newly_diagnosed" })).toBe(true);
  expect(isAssessmentFieldApplicable(field, { treatment_status: "treatment_status_under_treatment" })).toBe(false);
  expect(getEffectiveAssessmentAnswers(form, { treatment_status: "treatment_status_under_treatment", planned_treatment_start_date: "2026-10-20" }).planned_treatment_start_date).toBeUndefined();
});

test("existing drafts gain the conditional metastasis requirement without changing the stored manifest", () => {
  const current = buildAssessmentForm(fixture());
  const legacy = {
    ...current,
    version: "niq-final-overlay-v1",
    sections: current.sections.map(section => ({
      ...section,
      fields: section.fields.map(field => field.id === "metastasis_site" ? { ...field, required: false } : field),
    })),
  };
  const upgraded = upgradeDraftAssessmentForm(legacy);
  expect(validateAssessmentAnswers(legacy, { stage: "stage_metastatic" }, { requireComplete: true }).metastasis_site).toBeUndefined();
  expect(validateAssessmentAnswers(upgraded, { stage: "stage_metastatic" }, { requireComplete: true }).metastasis_site).toBe("Required");
  expect(validateAssessmentAnswers(upgraded, { stage: "stage_metastatic" }).metastasis_site).toBeUndefined();
  expect(validateAssessmentAnswers(upgraded, { stage: null }, { requireComplete: true }).metastasis_site).toBeUndefined();
  expect(upgraded.version).toBe(ASSESSMENT_FORM_VERSION);
  expect(upgradeDraftAssessmentForm(upgraded)).toBe(upgraded);
  expect(legacy.sections.flatMap(section => section.fields).find(field => field.id === "metastasis_site")?.required).toBe(false);
});


test("dietary mouth symptom display correction changes only the requested label and is idempotent", () => {
  const original = buildAssessmentForm(fixture());
  const source = { ...original, sections: [...original.sections, { id: "display-fixture", title: "Display", fields: [{
    id: "dietary_symptoms", label: "Dietary symptoms", kind: "multi_select" as const, required: false, owner: "scoring" as const, source: "fixture",
    options: [{ id: "dietary_symptoms_mouth_sores", label: "Mouth sores" }, { id: "dietary_symptoms_taste", label: "Things taste funny" }],
  }] }] };
  const corrected = assessmentFormDisplayLabels(source);
  expect(corrected.sections.at(-1)?.fields[0]?.options).toEqual([
    { id: "dietary_symptoms_mouth_sores", label: "Mouth Ulcers / Mucositis" },
    { id: "dietary_symptoms_taste", label: "Things taste funny" },
  ]);
  expect(source.sections.at(-1)?.fields[0]?.options?.[0]?.label).toBe("Mouth sores");
  expect(assessmentFormDisplayLabels(corrected)).toBe(corrected);
});

test("relative pre-conditioning guidance omits the treatment start date question", () => {
  const remote = { ...fixture(), preConditioningStartPolicy: "relative_guidance" };
  const form = buildAssessmentForm(remote);
  expect(form.sections.flatMap(section => section.fields).some(field => field.id === "planned_treatment_start_date")).toBe(false);
  expect(form.preConditioningStartPolicy).toBe("relative_guidance");
});

test("new clinical inputs are conditional, persist as answers, and do not change the scoring payload", () => {
  const questionnaire = fixture();
  const form = buildAssessmentForm(questionnaire);
  const fields = form.sections.flatMap(section => section.fields);
  const treatment = fields.find(field => field.id === "current_cancer_treatment")!;
  expect(treatment.options?.some(option => option.id === "current_cancer_treatment_other")).toBe(false);
  expect(questionnaire.sections[1]!.fields.find(field => field.id === treatment.id)?.options.some(option => option.id === "current_cancer_treatment_other")).toBe(true);
  expect(fields.find(field => field.id === "treatment_cycle_frequency")).toBeUndefined();
  expect(fields.find(field => field.id === "chemotherapy_cycle_days")?.options?.map(option => option.id)).toEqual(["14", "21", "28"]);
  const answers = {
    current_cancer_treatment: ["current_cancer_treatment_radiation", "current_cancer_treatment_chemotherapy"],
    co_morbidities: ["co_morbidities_diabetes", "co_morbidities_kidney_disease"],
    chemotherapy_cycle_days: "21",
    kidney_disease_type: "aki",
    dialysis_status: "peritoneal_dialysis",
    weight_six_months_kg: 64.5,
  };
  expect(validateAssessmentAnswers(form, answers)).toEqual({});
  expect(validateAssessmentAnswers(form, { ...answers, weight_six_months_kg: 0 }).weight_six_months_kg).toBeDefined();
  expect(getEffectiveAssessmentAnswers(form, answers)).toEqual(answers);
  expect(getScoringAssessmentAnswers(form, answers)).toEqual({
    current_cancer_treatment: answers.current_cancer_treatment,
    co_morbidities: answers.co_morbidities,
  });
  expect(clearInactiveAssessmentAnswers(form, { ...answers, kidney_disease_type: null }).dialysis_status).toBeUndefined();
  const cleared = clearInactiveAssessmentAnswers(form, {
    ...answers,
    current_cancer_treatment: ["current_cancer_treatment_radiation"],
    co_morbidities: ["co_morbidities_diabetes"],
  });
  expect(cleared.chemotherapy_cycle_days).toBeUndefined();
  expect(cleared.kidney_disease_type).toBeUndefined();
  expect(cleared.dialysis_status).toBeUndefined();
  expect(cleared.weight_six_months_kg).toBe(64.5);
});
