import { expect, test } from "bun:test";
import { OTHER_DRUG_CLASS_ID, treatmentDrugClassIds, upgradeDraftAssessmentForm, type AssessmentFormManifest } from "./assessment-form";
import { clearInactiveAssessmentAnswers, getScoringAssessmentAnswers, isAssessmentFieldApplicable, validateAssessmentAnswers } from "./assessment-form-validation";

const manifest: AssessmentFormManifest = {
  version: "niq-final-overlay-v4",
  sections: [
    { id: "disease_status", title: "Disease", fields: [{ id: "cancer_type", label: "Cancer", kind: "select", required: true, owner: "application", source: "test", options: [{ id: "cancer_lung", label: "Lung" }, { id: "cancer_breast", label: "Breast" }, { id: "cancer_other", label: "Other" }] }] },
    { id: "treatment", title: "Treatment", fields: [
      { id: "current_cancer_treatment", label: "Treatment", kind: "multi_select", required: false, owner: "scoring", source: "test", options: [{ id: "chemotherapy", label: "Chemotherapy" }, { id: "immunotherapy", label: "Immunotherapy" }] },
      { id: "drug_classes", label: "Drug classes", kind: "multi_select", required: false, owner: "application", source: "test", options: [{ id: "platinum", label: "Platinum agents" }, { id: "checkpoint", label: "Checkpoint inhibitors" }, { id: "tki", label: "Tyrosine kinase inhibitors" }], visibleWhen: [{ fieldId: "cancer_type", nonEmpty: true }, { fieldId: "current_cancer_treatment", nonEmpty: true }] },
      { id: "treatment_status", label: "Treatment status", kind: "select", required: false, owner: "scoring", source: "test", options: [{ id: "treatment_status_newly_diagnosed", label: "Newly Diagnosed" }, { id: "treatment_status_under_treatment", label: "Under Treatment" }] },
      { id: "treatment_cycle_number", label: "Cycle number", kind: "text", required: false, owner: "application", source: "test" },
      { id: "chemotherapy_cycle_days", label: "Chemotherapy cycle length", kind: "select", required: false, owner: "application", source: "test", options: [{ id: "21", label: "21 days" }] },
    ] },
  ],
  drugClassSuggestions: [
    { cancerTypeId: "cancer_lung", treatmentTypeId: "chemotherapy", classId: "platinum" },
    { cancerTypeId: null, treatmentTypeId: "chemotherapy", classId: "tki" },
    { cancerTypeId: null, treatmentTypeId: "immunotherapy", classId: "checkpoint" },
  ],
};

test("drug classes follow all selected treatments without relying on cancer type", () => {
  const form = upgradeDraftAssessmentForm(manifest);
  const answers = { current_cancer_treatment: ["chemotherapy", "immunotherapy"], drug_classes: ["platinum", "checkpoint"] };
  for (const cancerType of [null, "cancer_breast", "cancer_other"]) {
    expect(treatmentDrugClassIds(form, { ...answers, cancer_type: cancerType })).toEqual(["platinum", "tki", "checkpoint"]);
  }
  const field = form.sections[1]!.fields[1]!;
  expect(isAssessmentFieldApplicable(field, answers)).toBe(true);
  expect(isAssessmentFieldApplicable(field, { current_cancer_treatment: ["radiation"] })).toBe(false);
  expect(validateAssessmentAnswers(form, answers)).toEqual({});
  const chemotherapyOnly = { ...answers, current_cancer_treatment: ["chemotherapy"] };
  expect(validateAssessmentAnswers(form, chemotherapyOnly).drug_classes).toBe("Choose drug classes for the selected treatment");
  expect(clearInactiveAssessmentAnswers(form, chemotherapyOnly).drug_classes).toEqual(["platinum"]);
  expect(validateAssessmentAnswers(form, clearInactiveAssessmentAnswers(form, { ...answers, drug_classes: ["unknown"] })).drug_classes).toBe("Choose valid options");
});

test("Newly Diagnosed removes current-treatment answers from drafts and scoring", () => {
  const form = upgradeDraftAssessmentForm(manifest);
  const answers = { treatment_status: "treatment_status_newly_diagnosed", current_cancer_treatment: ["current_cancer_treatment_chemotherapy"], drug_classes: ["platinum"], treatment_cycle_number: "7", chemotherapy_cycle_days: "21" };
  expect(clearInactiveAssessmentAnswers(form, answers)).toEqual({ treatment_status: answers.treatment_status });
  expect(getScoringAssessmentAnswers(form, answers)).toEqual({ treatment_status: answers.treatment_status });
  for (const status of ["treatment_status_under_treatment", "treatment_status_post_treatment"]) {
    const current = { ...answers, treatment_status: status, current_cancer_treatment: ["chemotherapy"] };
    expect(clearInactiveAssessmentAnswers(form, current).drug_classes).toEqual(["platinum"]);
  }
});

test("drug classes are optional, conditional, and absent from scoring input", () => {
  const field = manifest.sections[1]!.fields[1]!;
  expect(isAssessmentFieldApplicable(field, {})).toBe(false);
  expect(isAssessmentFieldApplicable(field, { cancer_type: "cancer_lung", current_cancer_treatment: [] })).toBe(false);
  expect(isAssessmentFieldApplicable(field, { cancer_type: "cancer_lung", current_cancer_treatment: ["chemotherapy"] })).toBe(true);
  const answers = { cancer_type: "cancer_lung", current_cancer_treatment: ["chemotherapy"], drug_classes: ["tki"] };
  expect(getScoringAssessmentAnswers(manifest, answers)).toEqual({ current_cancer_treatment: ["chemotherapy"] });
});

test("older pinned class catalogues gain Other in draft forms without changing scoring input", () => {
  const upgraded = upgradeDraftAssessmentForm(manifest);
  expect(upgraded.drugClassSuggestions).toEqual(manifest.drugClassSuggestions);
  const options = upgraded.sections[1]!.fields[1]!.options;
  expect(options?.at(-1)).toEqual({ id: OTHER_DRUG_CLASS_ID, label: "Other" });
  expect(upgradeDraftAssessmentForm(upgraded)).toBe(upgraded);
  const answers = { cancer_type: "cancer_lung", current_cancer_treatment: ["chemotherapy"], drug_classes: [OTHER_DRUG_CLASS_ID] };
  expect(validateAssessmentAnswers(upgraded, answers)).toEqual({});
  expect(getScoringAssessmentAnswers(upgraded, answers)).toEqual({ current_cancer_treatment: ["chemotherapy"] });
  expect(validateAssessmentAnswers(upgraded, { ...answers, drug_classes: ["platinum", OTHER_DRUG_CLASS_ID] }).drug_classes)
    .toBe("Other cannot be selected with named drug classes");
  expect(validateAssessmentAnswers(manifest, answers).drug_classes).toBe("Choose valid options");
});
