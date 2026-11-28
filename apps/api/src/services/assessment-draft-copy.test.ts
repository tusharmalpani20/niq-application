import { expect, test } from "bun:test";
import type { AssessmentFormManifest, FormField } from "@niq/application-contracts";
import { draftCopyAnswers } from "./assessment-draft-copy";

const field = (id: string, kind: FormField["kind"], options: Partial<FormField> = {}): FormField => ({
  id, label: id, kind, owner: "application", source: "test", required: false, ...options,
});
const chemo = "current_cancer_treatment_chemotherapy";
const manifest: AssessmentFormManifest = { version: "current", sections: [{ id: "treatment", title: "Treatment", fields: [
  field("patient_name", "text", { readOnly: true }),
  field("current_cancer_treatment", "multi_select"),
  field("chemotherapy_cycle_days", "select", {
    visibleWhen: [{ fieldId: "current_cancer_treatment", includes: chemo }],
  }),
  field("weight_six_months_kg", "number"),
  field("bmi", "calculated"),
] }] };

test("copy transfers recorded visible values and translates the legacy day count", () => {
  const old = { patient_name: "Old snapshot", bmi: 20, treatment_cycle_frequency: "21 days ", current_cancer_treatment: [chemo] };
  expect(draftCopyAnswers(manifest, { patient_name: "Current profile" }, old)).toEqual({
    patient_name: "Current profile", current_cancer_treatment: [chemo], chemotherapy_cycle_days: "21",
  });
  expect(old).toHaveProperty("treatment_cycle_frequency", "21 days ");
});

test("copy preserves a recorded current cycle and leaves uncertain legacy values unanswered", () => {
  const old = { current_cancer_treatment: [chemo], treatment_cycle_frequency: "21 or 28 days" };
  expect(draftCopyAnswers(manifest, {}, old)).not.toHaveProperty("chemotherapy_cycle_days");
  expect(draftCopyAnswers(manifest, {}, { ...old, chemotherapy_cycle_days: "28" }).chemotherapy_cycle_days).toBe("28");
  expect(draftCopyAnswers(manifest, {}, { treatment_cycle_frequency: "21 days" })).not.toHaveProperty("chemotherapy_cycle_days");
});
