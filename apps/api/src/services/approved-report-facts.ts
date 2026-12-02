import type { AssessmentFormManifest, FormAnswers } from "@niq/application-contracts";
import { reportAge } from "../../../../packages/report-pdf/src/generated-report-format";
import type { ReportFacts, ReportFoodExclusion } from "./scoring-report-content";

const tumourTypes = ["tumour_type_solid", "tumour_type_haematological", "tumour_type_metastatic_secondary", "tumour_type_in_situ"];
const kidneyTypes = ["ckd", "aki", "esrd"] as const;
const dialysisStatuses = ["haemodialysis", "peritoneal_dialysis", "not_on_dialysis"] as const;
const chemotherapyOption = "current_cancer_treatment_chemotherapy";
const kidneyOption = "co_morbidities_kidney_disease";

const foodAliases: Readonly<Record<string, ReportFoodExclusion | undefined>> = {
  milk: "milk", dairy: "milk", "cow's milk": "milk", paneer: "milk", curd: "milk", yogurt: "milk", yoghurt: "milk",
  lactose: "lactose", "lactose intolerance": "lactose", gluten: "gluten", "gluten sensitivity": "gluten",
  wheat: "wheat", soy: "soy", soya: "soy", soybean: "soy", soybeans: "soy", tofu: "soy",
  egg: "egg", eggs: "egg", fish: "fish", shellfish: "shellfish", prawns: "shellfish", shrimp: "shellfish",
  peanut: "peanut", peanuts: "peanut", groundnut: "peanut", groundnuts: "peanut",
  "tree nut": "tree_nut", "tree nuts": "tree_nut", almond: "tree_nut", almonds: "tree_nut", cashew: "tree_nut",
  cashews: "tree_nut", walnut: "tree_nut", walnuts: "tree_nut", sesame: "sesame",
  lentil: "lentils", lentils: "lentils", "mung bean": "mung_bean", "mung beans": "mung_bean", "moong dal": "mung_bean",
  chickpea: "chickpea", chickpeas: "chickpea", chana: "chickpea", pea: "pea", peas: "pea",
  rice: "rice", oat: "oats", oats: "oats", pumpkin: "pumpkin", carrot: "carrot", carrots: "carrot",
  "green bean": "green_bean", "green beans": "green_bean", chicken: "chicken", potato: "potato", potatoes: "potato",
  banana: "banana", bananas: "banana", spinach: "spinach", zucchini: "zucchini",
  "butternut squash": "butternut_squash", quinoa: "quinoa",
};

const restrictionName = (value: string) => value.normalize("NFKC").toLowerCase()
  .replace(/[’‘]/gu, "'").replace(/[_-]+/gu, " ").replace(/\s+/gu, " ").trim();

function restrictionDetails(value: FormAnswers[string] | undefined): string[] {
  const entries = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[,;\n]/u) : [];
  return entries.map(restrictionName).filter(Boolean);
}

/** Normalize recognised restrictions locally. Free-text answers never cross the report boundary. */
export function reportedFoodRestrictions(answers: FormAnswers): NonNullable<ReportFacts["foodRestrictions"]> {
  const recorded = answers.intolerances;
  const selected = Array.isArray(recorded) ? recorded : typeof recorded === "string" && recorded.trim() ? [recorded] : [];
  const allergies = restrictionDetails(answers.allergy_details);
  const intolerances = restrictionDetails(answers.intolerance_details);
  const flag = typeof answers.has_intolerance === "string" ? restrictionName(answers.has_intolerance).replace(/^has intolerance /u, "") : "";
  const unresolved: NonNullable<ReportFacts["foodRestrictions"]> = { status: "unresolved", exclusions: [] };
  const hasRestrictions = selected.length > 0 || allergies.length > 0 || intolerances.length > 0;
  if (flag === "no") {
    return hasRestrictions ? unresolved : { status: "none_reported", exclusions: [] };
  }
  if (flag === "unknown" || flag === "not sure") return hasRestrictions ? unresolved : { status: "unknown", exclusions: [] };
  if (!flag && !hasRestrictions) return { status: "unknown", exclusions: [] };
  const options = selected.map(value => restrictionName(value).replace(/^intolerances? /u, ""));
  const allergyChoices = ["specific", "specific food allergy", "other allergy"];
  const intoleranceChoice = "other intolerance";
  if ((options.some(option => allergyChoices.includes(option)) && !allergies.length)
    || (options.includes(intoleranceChoice) && !intolerances.length)) return unresolved;
  const names = [...options.filter(value => !allergyChoices.includes(value) && value !== intoleranceChoice), ...allergies, ...intolerances];
  const exclusions = names.map(name => Object.hasOwn(foodAliases, name) ? foodAliases[name] : undefined);
  if (!exclusions.length || exclusions.some(exclusion => !exclusion)) {
    return unresolved;
  }
  return { status: "recorded", exclusions: [...new Set(exclusions.filter(exclusion => exclusion !== undefined))] };
}

/** Extract only the recorded inputs for approved report calculations. */
export function approvedReportFacts(answers: FormAnswers, dateOfBirth: string | null, assessmentDate: string): Pick<ReportFacts,
  "ageYears" | "heightCm" | "bmi" | "weightSixMonthsKg" | "cycleDays" | "tumourTypeIds" | "kidneyDiseaseTypeId" | "dialysisStatusId"> {
  const positive = (value: FormAnswers[string] | undefined) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
  const ageYears = reportAge(dateOfBirth, assessmentDate);
  const heightCm = positive(answers.height_cm);
  const weightKg = positive(answers.current_weight_kg);
  // Keep the calculated precision for BMI thresholds. Display rounding happens separately.
  const bmi = heightCm && weightKg ? weightKg / (heightCm / 100) ** 2 : undefined;
  const weightSixMonthsKg = positive(answers.weight_six_months_kg);
  const treatments = answers.current_cancer_treatment;
  const cycle = answers.chemotherapy_cycle_days;
  const cycleDays = Array.isArray(treatments) && treatments.includes(chemotherapyOption)
    ? ([14, 21, 28] as const).find(days => String(days) === cycle) : undefined;
  const selectedTumours = answers.tumour_type;
  const tumourTypeIds = Array.isArray(selectedTumours) ? tumourTypes.filter(id => selectedTumours.includes(id)) : [];
  const conditions = answers.co_morbidities;
  const kidneyDiseaseTypeId = Array.isArray(conditions) && conditions.includes(kidneyOption)
    ? kidneyTypes.find(id => id === answers.kidney_disease_type) : undefined;
  const dialysisStatusId = kidneyDiseaseTypeId ? dialysisStatuses.find(id => id === answers.dialysis_status) : undefined;
  return {
    ...(ageYears !== null ? { ageYears } : {}),
    ...(heightCm !== undefined ? { heightCm } : {}),
    ...(bmi && Number.isFinite(bmi) ? { bmi } : {}),
    ...(weightSixMonthsKg !== undefined ? { weightSixMonthsKg } : {}),
    ...(cycleDays !== undefined ? { cycleDays } : {}),
    ...(tumourTypeIds.length ? { tumourTypeIds } : {}),
    ...(kidneyDiseaseTypeId !== undefined ? { kidneyDiseaseTypeId } : {}),
    ...(dialysisStatusId !== undefined ? { dialysisStatusId } : {}),
  };
}

/** Only surface gaps that affect the approved report's calculations or food guidance. */
export function missingApprovedReportInputs(facts: Pick<ReportFacts,
  "weightSixMonthsKg" | "foodRestrictions" | "cycleDays" | "treatmentTypeIds" | "drugClassIds">, manifest: AssessmentFormManifest): string[] {
  const missing: string[] = [];
  if (facts.weightSixMonthsKg === undefined) missing.push("six-month weight");
  const asksAboutFoodRestrictions = manifest.sections.some(section => section.fields.some(field =>
    ["has_intolerance", "intolerances", "allergy_details", "intolerance_details"].includes(field.id)));
  if (asksAboutFoodRestrictions && facts.foodRestrictions?.status === "unknown") missing.push("food allergy status");
  if (facts.cycleDays === undefined && facts.treatmentTypeIds.includes(chemotherapyOption) && !facts.drugClassIds.includes("other")) {
    missing.push("chemotherapy cycle length");
  }
  return missing;
}
