import { expect, test } from "bun:test";
import { approvedReportEditorialSchema, approvedReportSectionsSchema, reportFaceScanAdditionalMetricGroups, type ApprovedFoodGuide, type ApprovedReportSections, type AssessmentFormManifest, type GeneratedReport } from "@niq/application-contracts";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { paginateApprovedReport, waitForApprovedReportMedia } from "../../../web/src/features/assessments/approved-report-pagination";
import { compatibleRuleFoodExamples } from "../../../web/src/features/assessments/approved-report-diet";
import { reportClinicalFacts } from "./generated-report";
import { renderGeneratedReportHtml, renderGeneratedReportPdf } from "./report-pdf";

const veryLongGuidance = Array.from({ length: 9 }, () => "Retain the approved care guidance and each condition attached to the advice.").join(" ");
const longRows = Array.from({ length: 30 }, (_, index) => ({
  id: `row-${index + 1}`,
  classId: "fixture-class",
  classLabel: "Fixture drug class",
  treatmentTypeId: "fixture-treatment",
  effect: `Supported effect ${index + 1}`,
  riskDots: 2 as const,
  frequencyBasis: "Source description",
  intervention: veryLongGuidance,
  escalation: "Contact the treating team if the recorded triggers apply.",
  actionOwner: "Clinician",
  rationale: "Verified reason.",
  referenceIds: ["drug:1"],
}));
const vitalDetails = [
  ["heart_rate", "Heart rate"], ["oxygen_saturation", "Oxygen saturation"], ["respiratory_rate", "Breathing rate"],
  ["systolic", "Systolic blood pressure"], ["diastolic", "Diastolic blood pressure"],
  ["wellness_points", "Wellness score points"], ["stress_points", "Stress index points"],
  ["scan_age_years", "Age at scan"], ["scan_gender", "Gender at scan"], ["scan_height_cm", "Height at scan"],
  ["scan_weight_kg", "Weight at scan"], ["scan_posture", "Posture"],
  ...reportFaceScanAdditionalMetricGroups.flatMap(group => group.metrics.map(({ id, label }) => [id, label])),
  ["physiological_score", "Physiological health"], ["mental_wellbeing_score", "Mental wellbeing score"], ["stress_band", "Stress band"],
].map(([id, label], index): GeneratedReport["metrics"][number] => ({
  id: id!, label: label!, value: "Recorded", source: "face_scan",
  ...(index % 7 === 0 ? { outsideReferenceRange: true, referenceRange: "Reference range at rest" } : {}),
}));
const monitoring = {
  steps: [
    { key: "counselling", guidance: "Dietary counselling and an enriched diet.", referenceIds: ["drug:1"] },
    { key: "oral", guidance: "Medical nutrition indicated.", trigger: "Saved intake threshold.", included: true, referenceIds: [] },
    { key: "enteral", trigger: "If oral intake remains inadequate.", referenceIds: [] },
  ],
  measurements: [
    { id: "magnesium", parameter: "Magnesium", baseline: "Pre-cycle", referenceIds: ["drug:1"] },
    { id: "weight", parameter: "Body weight", followUp: "Each treatment cycle", trigger: "Saved weight trigger.", referenceIds: [] },
  ],
  checklist: [{ id: "phase", label: "Confirm the recorded supplement phase." }],
} satisfies NonNullable<NonNullable<GeneratedReport["reportSections"]>["monitoring"]>;
const report: GeneratedReport = {
  id: "local-render-fixture",
  revision: 1,
  status: "READY",
  runId: "test",
  model: "gpt-6-luna",
  promptVersion: "fixture",
  generatedAt: "2026-11-28T12:30:00Z",
  approvedAt: null,
  patient: { displayName: "Fixture Patient", reference: "P-DEMO", dateOfBirth: "1970-01-01", gender: "FEMALE" },
  assessment: { id: "a-fixture", reference: "A-DEMO", facilityName: "Fixture Facility", completedAt: "2026-11-27T12:30:00Z", submissionId: "sub-fixture", scoreRevision: 1, ruleVersionId: "rule-fixture", checksum: "f".repeat(64) },
  assessmentAnswerCoverage: { answered: 5, total: 6 },
  classification: { id: "moderate", label: "Moderate risk", score: 21, color: "amber" },
  clinicalFacts: [{ label: "Diagnosis", value: "Fixture diagnosis" }],
  decision: { productStageChoice: null, plannedTreatmentStartDate: null },
  metrics: [
    { id: "vital_iq_points", label: "Vital IQ points", value: "4", source: "face_scan" },
    { id: "wellness_score", label: "Wellness score", value: "81", unit: "/100", source: "face_scan" },
    { id: "health_risk_score", label: "Health risk score", value: "18", unit: "/100", source: "face_scan" },
    ...vitalDetails,
    { id: "bmi", label: "BMI", value: "26.7", source: "assessment" },
    { id: "current_weight_kg", label: "Current weight", value: "60", unit: "kg", source: "assessment" },
    { id: "previous_weight_kg", label: "Weight 1 month ago", value: "62", unit: "kg", source: "assessment" },
    { id: "weight_six_months_kg", label: "Weight 6 months ago", value: "65", unit: "kg", source: "assessment" },
  ],
  weightHistory: [{ date: "2026-10-20", kg: 61 }, { date: "2026-11-27", kg: 60 }],
  guidance: { sections: [] },
  narrative: { overview: "", keyFindings: "Keep the **approved information** readable.", actionSummary: "", monitoringSummary: "", overallSummary: "" },
  reportSections: {
    version: 1,
    nutritionTargets: { weightKg: 60, weightBasis: "actual", energy: { perDay: { min: 1800, max: 2100 }, perKg: { min: 30, max: 35 } }, notes: [] },
    drugClassRows: longRows,
    references: [{ id: "drug:1", text: "Approved test evidence", url: "https://example.com/reference" }],
    monitoring,
  },
  issues: [],
  issueResolution: null,
  artifact: null,
};
const brand = { name: "Fixture Clinic", primaryColor: "#155d61" };

test("the treatment summary prints the submitted cycle number only for current treatment", async () => {
  const chemotherapy = "current_cancer_treatment_chemotherapy";
  const manifest: AssessmentFormManifest = {
    version: "fixture", preConditioningStartPolicy: "relative_guidance",
    sections: [{ id: "treatment", title: "Treatment", fields: [
      { id: "current_cancer_treatment", label: "Current cancer treatment", kind: "multi_select", owner: "scoring",
        source: "fixture", required: false, options: [{ id: chemotherapy, label: "Chemotherapy (Cytotoxic)" }] },
      { id: "treatment_cycle_number", label: "Cycle number", kind: "text", owner: "application", source: "fixture", required: false },
    ] }],
  };
  const current = { treatment_status: "treatment_status_under_treatment", current_cancer_treatment: [chemotherapy] };
  const renderSummary = async (answers: Parameters<typeof reportClinicalFacts>[0]) => {
    const html = await renderGeneratedReportHtml({ ...report, clinicalFacts: reportClinicalFacts(answers, manifest) }, brand);
    return html.split('data-report-title="At a Glance"')[1]!.split('data-report-title=')[0]!;
  };
  expect(await renderSummary({ ...current, treatment_cycle_number: " 7 " }))
    .toContain('Chemotherapy (Cytotoxic)</span><span class="ar-fact-value">Current cycle: 7</span>');
  expect(await renderSummary({ ...current, treatment_cycle_number: "  ", chemotherapy_cycle_days: "21" })).not.toContain("Current cycle:");
  expect(await renderSummary({ ...current, treatment_cycle_number: "2", treatment_status: "treatment_status_newly_diagnosed" }))
    .not.toContain("Current cycle:");
});

test("approved report print assets and HTML share all sections and keep branding on the cover", async () => {
  const html = await renderGeneratedReportHtml(report, brand);
  expect(html).toContain(".niq-approved-report .ar-page-body");
  expect(html).toContain('data:image/svg+xml;base64,');
  expect(html).toContain("data:font/woff2;base64,");
  expect(html).toContain("Knowledge Partner");
  expect(html).toContain("<title>Nutritional Assessment Report</title>");
  expect(html).toContain("<h1>Nutritional<br/><span>Assessment Report</span></h1>");
  expect(html).toContain("Issued by Fixture Clinic, Fixture Facility · Assessed on 27 Nov 2026");
  expect(html.match(/Assessed on /g)).toHaveLength(1);
  expect(html).not.toContain("Issued 28 Nov 2026");
  for (const name of ["nutra-iq-logo.png", "eioms-logo.png"]) {
    const logo = await Bun.file(new URL(`../../../web/public/${name}`, import.meta.url)).arrayBuffer();
    expect(html).toContain(`data:image/png;base64,${Buffer.from(logo).toString("base64")}`);
  }
  expect(html).toContain("6 mo earlier: 65 kg");
  expect(html).toContain("1 mo earlier: 62 kg");
  expect(html).toContain("Approved test evidence");
  expect(html).toContain('href="#ar-ref-1"');
  expect(html).toContain("1,800–2,100");
  expect(html).toContain("<strong>approved information</strong>");
  expect(html).toContain("Nutrition support escalation ladder");
  expect(html).toContain("Clinician verification");
  expect(html).toContain("Based on an assessment 83% complete.");
  expect(html).toContain("at the time of assessment (83% complete). It supports, and does not replace, the clinical judgement");
  expect(html).toContain("<b>Not a prescription.</b> Food, supplement and fluid recommendations become active only after review and signature by a qualified clinician.");
  expect(html).toContain("processed under India’s Digital Personal Data Protection Act, 2023.");
  expect(html).toContain("<b>Emergency.</b> This report is not an emergency service.");
  expect(html).toContain("Conflict of interest.");
  expect(html).not.toContain("Gap corrections");
  expect(html).not.toContain("Report v2.0 (indicative)");
  expect(html).not.toContain('aria-label="Cachexia continuum:');
  expect(html).not.toContain("Aishwarya Gupte");
  const inner = html.slice(html.indexOf('data-report-title="At a Glance"'));
  expect(inner).not.toContain(">Missing inputs</b>");
  expect(inner).not.toContain("nutra-iq-logo");
  expect(inner).not.toContain("EIOMS");
});

test.each([
  ["Asia/Kolkata", "2026-12-05T18:29:59Z", "5 Dec 2026"],
  ["Asia/Kolkata", "2026-12-05T18:45:00Z", "6 Dec 2026"],
  ["America/Los_Angeles", "2026-12-05T18:45:00Z", "5 Dec 2026"],
  ["America/Los_Angeles", "2026-12-06T02:00:00Z", "5 Dec 2026"],
  ["America/Los_Angeles", "2026-12-06", "6 Dec 2026"],
  [undefined, "2026-12-05T18:45:00Z", "5 Dec 2026"],
  ["Invalid/Zone", "2026-12-05T18:45:00Z", "5 Dec 2026"],
] as const)("the cover shows the clinical review date for facility time zone %s at %s", async (facilityTimezone, completedAt, expected) => {
  const html = await renderGeneratedReportHtml({
    ...report, assessment: { ...report.assessment, completedAt, facilityTimezone, recordedAt: "2026-12-04T12:00:00Z" },
    approvedAt: "2026-12-07T12:00:00Z", generatedAt: "2026-12-08T12:00:00Z",
  }, brand);
  expect(html.match(/Assessed on ([^<]+)/g)).toEqual([`Assessed on ${expected}`]);
});

test.each([
  ["Asia/Kolkata", "2026-12-07T18:33:27Z", "8 Dec 2026"],
  ["America/Los_Angeles", "2026-12-08T02:00:00Z", "7 Dec 2026"],
  [undefined, "2026-12-07T18:33:27Z", "7 Dec 2026"],
] as const)("Vital IQ shows the capture date in the facility time zone %s at %s", async (facilityTimezone, measuredAt, expected) => {
  const html = await renderGeneratedReportHtml({
    ...report,
    assessment: { ...report.assessment, completedAt: "2026-12-10T12:00:00Z", facilityTimezone },
    metrics: report.metrics.map(metric => metric.id === "wellness_score" ? { ...metric, measuredAt } : metric),
  }, brand);
  expect(html).toContain("Assessed on 10 Dec 2026");
  expect(html.match(/Measurements recorded [^<]+/g)).toEqual([`Measurements recorded ${expected}.`]);
});

test("At a Glance prints the saved missing inputs beside assessment completion", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    missingReportInputs: ["six-month weight", "food allergy status"],
  }, brand);
  const glance = html.split('data-report-title="At a Glance"')[1]!.split('data-report-title="Vital IQ"')[0]!;
  expect(glance).toContain("Based on an assessment 83% complete.");
  expect(glance).toContain("<b>Missing inputs</b> · six-month weight, food allergy status.");
});

test("approved report icons follow their labels and fit at preview zoom", async () => {
  const priorities = [
    ["Nausea", "Patient or caregiver", "careNausea"],
    ["Recorded weight loss", "Dietitian", "weight"],
    ["Swallowing difficulty", "Patient or caregiver", "swallow"],
    ["Fever warning", "Patient or caregiver", "warning"],
    ["Fluid and sodium plan", "Oncologist or cardiologist", "priorityHeart"],
  ] as const;
  const groups = [
    { classId: "platinum_agents", classLabel: "Platinum agents", icon: "groupTeal" },
    { classId: null, classLabel: "All cytotoxic classes", icon: "diagnosis" },
    { classId: "taxanes", classLabel: "Taxanes", icon: "groupAmber" },
    { classId: "immune_checkpoint_inhibitors", classLabel: "Immune checkpoint inhibitors", icon: "groupViolet" },
  ];
  const warnings = [
    ["Contact the care team for worsening mouth soreness.", "careMouth"],
    ["Contact the care team for reduced urine output or new swelling.", "fluid"],
    ["Contact the care team for persistent diarrhoea.", "careBloat"],
  ] as const;
  const html = await renderGeneratedReportHtml({
    ...report,
    reportEditorial: { priorities: priorities.map(([title, owner]) => ({
      title, owner, why: "Recorded finding.", action: "Approved action.", evidenceIds: ["example"],
    })) },
    reportSections: { ...report.reportSections!, drugClassRows: groups.map(({ classId, classLabel }, index) => ({
      ...longRows[index]!, classId, classLabel,
    })) },
    narrative: { ...report.narrative, redFlagsAdvice: warnings.map(([line]) => line).join("\n") },
  }, brand);
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 660, height: 1123 } });
    await page.setContent(html);
    await page.locator(".niq-approved-report").evaluate(element => {
      element.classList.add("ar-paper-preview");
      element.parentElement!.style.zoom = "0.83";
    });
    const icons = page.locator(".ar-priority-table [data-report-icon]");
    expect(await icons.evaluateAll(elements => elements.map(element => element.getAttribute("data-report-icon"))))
      .toEqual(priorities.map(([, , icon]) => icon));
    expect(await page.locator(".ar-priority-table .ar-chip").allTextContents()).toEqual(priorities.map(([, owner]) => owner));
    expect(await icons.evaluateAll(elements => elements.every(element => {
      const svg = element.querySelector("svg")!;
      const glyph = svg.getBoundingClientRect();
      const slot = element.getBoundingClientRect();
      const cell = element.closest("td")!.getBoundingClientRect();
      return glyph.width > 0 && Math.abs(glyph.width - glyph.height) < 0.5
        && glyph.left > slot.left && glyph.right < slot.right && glyph.right < cell.right
        && glyph.top > slot.top && glyph.bottom < slot.bottom && getComputedStyle(svg).overflow === "visible";
    }))).toBe(true);
    expect(await page.locator(".ar-clinician-table .ar-group [data-report-icon]")
      .evaluateAll(elements => elements.map(element => element.getAttribute("data-report-icon"))))
      .toEqual(groups.map(({ icon }) => icon));
    expect(await page.locator(".ar-red-grid [data-report-icon]")
      .evaluateAll(elements => elements.map(element => element.getAttribute("data-report-icon"))))
      .toEqual(warnings.map(([, icon]) => icon));
  } finally { await browser.close(); }
}, 30_000);

test("At a Glance shows explicit owner chips and retains complete rule actions and qualifiers", async () => {
  const action = "MUCOSITIS · SORE MOUTH\nONCOLOGIST: Optimise the treatment plan if symptoms worsen.\nDIETITIAN: Review meal texture as tolerated.\nFollow local protocol.";
  const reportEditorial = approvedReportEditorialSchema.parse({
    priorities: [{ title: "Mouth discomfort", why: "Makes eating harder.", action, evidenceIds: ["possible:toxicity:test"] }],
  });
  const html = await renderGeneratedReportHtml({
    ...report,
    clinicalFacts: [
      { label: "Current treatment", value: "Chemotherapy (Cytotoxic)" },
      { label: "Drug class", value: "Taxanes" },
    ],
    reportEditorial,
  }, brand);
  const glance = html.split('data-report-title="At a Glance"')[1]!.split('data-report-title="Vital IQ"')[0]!;
  expect(glance).toContain("Priorities for this assessment");
  expect(glance).toContain("Chemotherapy (Cytotoxic)");
  expect(glance).not.toContain("Taxanes");
  expect(glance).toContain("Possible effect");
  expect(glance).toContain("MUCOSITIS · SORE MOUTH");
  expect(glance).toContain('<span class="ar-chip">Oncologist</span> Optimise the treatment plan if symptoms worsen.');
  expect(glance).toContain('<span class="ar-chip ar-chip-green">Dietitian</span> Review meal texture as tolerated.');
  expect(glance).toContain("Follow local protocol.");
  expect(glance.match(/class="ar-chip[^"]*"/g)).toHaveLength(2);
  expect(glance).not.toContain("Patient and care team");
});

test("rule food examples respect recorded restrictions without losing an approved action", () => {
  const filter = (text: string) => compatibleRuleFoodExamples(text, "Vegetarian", ["lactose", "soy"]);
  expect(filter("Choose soft foods (curd rice, banana, tofu) if tolerated.")).toBe("Choose soft foods (banana) if tolerated.");
  expect(filter("DIETITIAN: ORS; soluble-fibre foods (banana, rice, curd, oats)."))
    .toBe("DIETITIAN: ORS; soluble-fibre foods (banana, rice, oats).");
  expect(filter("Include a protein source (dal, paneer, curd, sprouts, milk)."))
    .toBe("Include a protein source (dal, sprouts).");
  expect(filter("Include rice, banana and curd (if tolerated).")).toBe("Include rice, banana (if tolerated).");
  expect(filter("Include curd rice, banana, moong dal soup.")).toBe("Include banana, moong dal soup.");
  expect(filter("Soy milk, tofu, dal.")).toBe("dal.");
  expect(filter("Fortify foods with ingredients such as milk powder, paneer, curd and eggs, as tolerated."))
    .toBe("Fortify foods with ingredients, as tolerated.");
  expect(filter("Mucositis: Recommend soft, moist and non-spicy foods such as curd rice, mashed banana and moong dal soup."))
    .toBe("Mucositis: Recommend soft, moist and non-spicy foods such as mashed banana and moong dal soup.");
  expect(filter("Diarrhoea: oral rehydration solution. Include rice, banana, curd, apple. limit fried and high-fat foods."))
    .toBe("Diarrhoea: oral rehydration solution. Include rice, banana, apple. limit fried and high-fat foods.");
  expect(compatibleRuleFoodExamples("Fortify soft foods (milk, curd, ghee, nut paste, egg).", "Vegetarian", ["milk"]))
    .toBe("Fortify soft foods (nut paste).");
  expect(filter("Avoid milk and soy.")).toBe("Avoid milk and soy.");
  expect(compatibleRuleFoodExamples("Phosphorus: Include dairy products, pulses, eggs, nuts and whole grains, as clinically appropriate.", "Vegetarian", ["milk"]))
    .toBe("Phosphorus: Include pulses, nuts and whole grains, as clinically appropriate.");
  expect(compatibleRuleFoodExamples("Recommend small, frequent meals with low-fibre, easily digestible foods such as rice, banana, toast and boiled potatoes.", "Vegetarian", ["gluten"]))
    .toBe("Recommend small, frequent meals with low-fibre, easily digestible foods such as rice, banana and boiled potatoes.");
  expect(compatibleRuleFoodExamples("Try a milk-based shake. Continue to monitor intake.", "Vegetarian", ["milk"]))
    .toBe("Continue to monitor intake.");
});

test("rule examples suit the recorded diet in At a Glance and the clinician reckoner", async () => {
  const action = "DIETITIAN: Use plastic cutlery for metallic taste; egg, paneer, curd, dals.\nONCOLOGIST: Review persistent symptoms.";
  const sources = [
    "• Vitamin B12 food sources: eggs, milk, curd.",
    "• Include iron-rich foods such as leafy greens, legumes and eggs to support dietary iron intake.",
    "• Use iron sources (eggs, meat/fish if eaten, dal, leafy greens) plus vitamin C.",
    "• Avoid these foods: raw fish and eggs. Try rice, fish, dal.",
    "• Include eggs, fish and dal as tolerated.",
    "• Include eggs and fish. Review intake at the next visit.",
    "• Include eggs.",
    "• Include fish as tolerated.",
  ].join("\n");
  const draw = async (diet?: string) => renderGeneratedReportHtml({
    ...report,
    clinicalFacts: diet ? [{ label: "Diet Preference", value: diet }] : [],
    reportEditorial: { priorities: [{ title: "Taste change", why: "Changes appetite.", action, evidenceIds: ["example"] }] },
    reportSections: { ...report.reportSections!, drugClassRows: [{ ...longRows[0]!, intervention: sources }] },
  }, brand);

  for (const diet of ["Vegetarian", "Jain"]) {
    const pdfHtml = await draw(diet);
    const glance = pdfHtml.split('data-report-title="At a Glance"')[1]!.split('data-report-title="Vital IQ"')[0]!;
    const reckoner = pdfHtml.split('<table class="ar-table ar-clinician-table"')[1]!.split("</table>")[0]!;
    expect(glance).toContain("Use plastic cutlery for metallic taste; paneer, curd, dals.");
    expect(glance).toContain("Review persistent symptoms.");
    expect(reckoner).toContain("Vitamin B12 food sources: milk, curd.");
    expect(reckoner).toContain("leafy greens, legumes to support dietary iron intake.");
    expect(reckoner).toContain("(dal, leafy greens) plus vitamin C.");
    expect(reckoner).toContain("Avoid these foods: raw fish and eggs.");
    expect(reckoner).toContain("Try rice, dal.");
    expect(reckoner).toContain("Include dal as tolerated.");
    expect(reckoner).toContain("Review intake at the next visit.");
    expect(reckoner).not.toMatch(/\bInclude (?:eggs?|fish)\b/iu);
    expect(reckoner).toContain(longRows[0]!.escalation);
  }
  const eggetarian = await draw("Eggetarian");
  expect(eggetarian).toContain("metallic taste; egg, paneer");
  expect(eggetarian).toContain("(eggs, dal, leafy greens) plus vitamin C.");
  expect(eggetarian).toContain("Include eggs and dal as tolerated.");
  expect(eggetarian).toContain("Include eggs.");
  expect(eggetarian).not.toContain("Include eggs and fish.");
  for (const diet of ["Non-vegetarian", undefined]) {
    const unrestricted = await draw(diet);
    expect(unrestricted).toContain("metallic taste; egg, paneer");
    expect(unrestricted).toContain("(eggs, meat/fish if eaten, dal, leafy greens)");
  }
});

test("Assess explains the missing six-month weight without using the one-month weight for GLIM or cachexia", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    metrics: report.metrics.filter(metric => metric.id !== "weight_six_months_kg"),
  }, brand);
  expect(html).toContain("Six-month weight was not recorded.");
  expect(html).toContain("The GLIM BMI check and cachexia staging require this weight.");
  expect(html).not.toContain("GLIM criteria check");
  expect(html).toContain("1 mo earlier: 62 kg");
  expect(html).not.toContain('aria-label="Cachexia continuum:');
  expect(html).not.toContain("BMI criterion not met");
});

test("the approved PDF displays individualised fluid guidance and a text-only pending supplement plan", async () => {
  const fluid = "Sodium and fluid advice is individualised and set with the oncologist or cardiologist.";
  const reason = "Cancer type is needed before a supplement plan can be suggested.";
  const pending = {
    ...report,
    reportSections: {
      ...report.reportSections!,
      nutritionTargets: { ...report.reportSections!.nutritionTargets!, notes: [fluid] },
    },
    productPlans: [],
    guidance: { sections: [{ id: "supplement-plan-withheld", kind: "product" as const, title: "Supplement plan pending", text: reason }] },
  };
  const html = await renderGeneratedReportHtml(pending, brand);
  const assess = html.split('data-report-title="A. Assess"')[1]!.split('data-report-title=')[0]!;
  expect(assess).toContain(fluid);
  expect(assess).not.toContain(">Fluid</");
  const supplements = html.split('data-report-title="Supplements"')[1]!.split('data-report-title=')[0]!;
  expect(supplements).toContain("Supplement plan pending");
  expect(supplements).toContain(reason);
  expect(supplements).not.toContain("EON Therapy phase map");
  expect(supplements).not.toContain("Daily quantity");
  expect(supplements).not.toContain("Other supplements");
  const pdf = await renderGeneratedReportPdf(pending, brand);
  expect(Buffer.from(pdf.subarray(0, 5)).toString()).toBe("%PDF-");
});

test("Assess prints the saved BMI result and marks the approved cachexia band when weight is recorded", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    reportSections: {
      ...report.reportSections!,
      glimBmi: { bmi: 26.7, ageYears: 56, band: "not_low_bmi" },
      cachexia: { band: "cachexia", lossPercent: 7.7 },
    },
  }, brand);
  expect(html).toContain("GLIM criteria check");
  expect(html).toContain("26.7 kg/m²");
  expect(html).toContain("BMI criterion not met");
  expect(html).toContain("7.7% weight loss over six months");
  expect(html).toContain("Only the BMI criterion is evaluated here.");
  expect(html).not.toContain("Six-month weight was not recorded.");
});

test("Assess prints matched December GLIM results and the saved cachexia cutoff captions", async () => {
  const complete: GeneratedReport = {
    ...report,
    metrics: [...report.metrics, { id: "appetite_status", label: "Appetite status", value: "Reduced", source: "assessment" }],
    clinicalFacts: [...(report.clinicalFacts ?? []), { label: "Disease stage", value: "Locally Advanced (stage 3)" }],
    reportSections: approvedReportSectionsSchema.parse({
      ...report.reportSections!,
      glimBmi: { bmi: 26.7, ageYears: 56, band: "not_low_bmi" },
      glimCriteria: { inflammation: "likely", muscleMass: "met", foodIntake: "met" },
      cachexia: { band: "cachexia", lossPercent: 7.7, cutoffs: { from: 4.5, through: 11 } },
    }),
  };
  const assessMarkup = async (candidate: GeneratedReport) => (await renderGeneratedReportHtml(candidate, brand))
    .split('data-report-title="A. Assess"')[1]!.split('data-report-title=')[0]!;
  const assess = await assessMarkup(complete);
  expect(assess).toContain('Muscle loss recorded</td><td><span class="ar-chip">Met');
  expect(assess).toContain('Reduced</td><td><span class="ar-chip">Met');
  expect(assess).toContain('Locally Advanced (stage 3)</td><td><span class="ar-chip">Likely');
  expect(assess).toContain("4.5–11% loss");
  expect(assess).toContain("&gt;11% loss");
  expect(assess).toContain("A full GLIM diagnosis requires clinical assessment.");
  expect(assess).not.toContain("Only the BMI criterion is evaluated here.");
  for (const [band, lossPercent, label] of [
    ["pre_cachexia", 5, "Less than 5%"],
    ["refractory", 10, "More than 10%"],
  ] as const) {
    const nearCutoff = await assessMarkup({ ...complete,
      reportSections: { ...complete.reportSections!, cachexia: { band, lossPercent, cutoffs: { from: 5, through: 10 } } },
    });
    expect(nearCutoff).toContain(`${label} weight loss over six months`);
  }

  const incomplete = await assessMarkup({
    ...complete,
    metrics: report.metrics.filter(metric => metric.id !== "weight_six_months_kg"),
    clinicalFacts: report.clinicalFacts,
    reportSections: { ...complete.reportSections!, glimBmi: undefined, cachexia: undefined,
      glimCriteria: { inflammation: "not_recorded", muscleMass: "not_recorded", foodIntake: "not_recorded" } },
  });
  expect(incomplete).not.toContain("GLIM criteria check");
  expect(incomplete).toContain("Six-month weight was not recorded.");
  expect(incomplete).not.toContain("4.5–11% loss");
  const pdf = await renderGeneratedReportPdf(complete, brand);
  expect(Buffer.from(pdf.subarray(0, 5)).toString()).toBe("%PDF-");
}, 20_000);

test("the weight projection chart starts at the assessment weight even with earlier dated measurements", async () => {
  const candidate: GeneratedReport = {
    ...report,
    metrics: report.metrics.filter(metric => !["current_weight_kg", "previous_weight_kg", "weight_six_months_kg"].includes(metric.id)),
    weightHistory: [{ date: "2026-10-20", kg: 70, assessmentId: "prior-assessment" }],
    reportSections: { ...report.reportSections!, weightProjection: {
      horizonDays: 14, baselineWeightKg: 60, projectedWeightKg: 58.8, lossPercent: 2,
    } },
  };
  const chartLabel = '20 Oct: 70 kg, Assessment: 60 kg, +14 days: 58.8 kg';
  expect(await renderGeneratedReportHtml(candidate, brand)).toContain(`aria-label="${chartLabel}"`);
  const withBaseline = { ...candidate, weightHistory: [...candidate.weightHistory,
    { date: "2026-11-27", kg: 60, assessmentId: candidate.assessment.id }] };
  expect(await renderGeneratedReportHtml(withBaseline, brand)).toContain(`aria-label="${chartLabel}"`);
});

test("a zero-flag projection shows maintained weight for an older rounded result", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    weightDisplayUnit: "lb",
    reportSections: { ...report.reportSections!, weightProjection: {
      horizonDays: 14, baselineWeightKg: 65.432, projectedWeightKg: 65.4, lossPercent: 0,
    } },
  }, brand);
  expect(html).toContain("Assessment: 144.3 lb, +14 days: 144.3 lb");
  expect(html).toContain("Weight projected to stay stable over 14 days.");
});

test("Assess fits the interpretation on the same page as the chart, criteria and targets", async () => {
  const interpretation = "The NIQ assessment indicates moderate nutritional risk, with the patient currently classified as moderately nourished. The patient reports normal appetite alongside reduced daily activity, acid reflux and mouth ulcers. If these symptoms persist, they may make eating less comfortable and limit food intake. The recorded treatment context and recent weight loss make regular review of food intake, symptom changes and body weight particularly useful. Reassessment during treatment can help the clinical team identify changes and adjust the nutrition support plan as needed.";
  const target = { perDay: { min: 1650, max: 1925 }, perKg: { min: 30, max: 35 } };
  const html = await renderGeneratedReportHtml({
    ...report, nutritionalStatus: "Moderately nourished",
    clinicalFacts: [
      { label: "Diagnosis", value: "Blood cancer / Leukaemia" },
      { label: "Disease stage", value: "Locally Advanced (stage 3)" },
      { label: "Reported symptoms", value: "Acidity / Reflux" },
      { label: "Other conditions", value: "Hypertension" },
    ],
    narrative: { ...report.narrative, keyFindings: interpretation },
    reportSections: {
      ...report.reportSections!,
      glimBmi: { bmi: 19, ageYears: 66, band: "moderate_low_bmi" },
      cachexia: { band: "cachexia", lossPercent: 9.8 },
      weightProjection: { horizonDays: 14, baselineWeightKg: 55, projectedWeightKg: 55, lossPercent: 0 },
      nutritionTargets: { weightKg: 55, weightBasis: "actual", energy: target, fluid: target,
        protein: { perDay: { min: 66, max: 82.5 }, perKg: { min: 1.2, max: 1.5 } },
        notes: ["This is not applicable for fluid restriction patients."] },
    },
  }, brand);
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(html);
    await page.emulateMedia({ media: "print" });
    await page.evaluate(waitForApprovedReportMedia, undefined);
    await page.evaluate(paginateApprovedReport, undefined);
    const assess = page.locator('[data-report-title="A. Assess"]');
    expect(await assess.count()).toBe(1);
    expect(await assess.locator(".ar-callout p").textContent()).toBe(interpretation);
    expect(await assess.locator(".ar-assessment-table tbody tr").count()).toBe(5);
    expect(await assess.getByRole("row").filter({ hasText: "Reduced intake / assimilation" }).locator("td").allTextContents())
      .toEqual(["Reduced intake / assimilation", "Acidity / Reflux", ""]);
    expect(await assess.getByRole("row").filter({ hasText: "Inflammation / disease burden" }).locator("td").allTextContents())
      .toEqual(["Inflammation / disease burden", "Blood cancer / Leukaemia · Locally Advanced (stage 3)", ""]);
    expect(await assess.getByRole("row").filter({ hasText: "Reduced muscle mass" }).locator("td").last().textContent()).toBe("Not assessed");
    expect(await assess.getByText("This is not applicable for fluid restriction patients.").count()).toBe(1);
  } finally {
    await browser.close();
  }
});

test("the cycle map prints supplied actions with citations and retains the matching class detail", async () => {
  const checkpointTiming = "Immune-related effects of checkpoint inhibitors can occur at any time and are not determined by cycle length.";
  const cycle = approvedReportSectionsSchema.shape.cycle.parse({
    days: 21, overview: `Timing varies by regimen. ${checkpointTiming}`, referenceIds: ["drug:1"],
    phases: [{ label: "Hot zone", startDay: 1, endDay: 6 }, { label: "Nadir", startDay: 7, endDay: 14 },
      { label: "Pre-cycle", startDay: 15, endDay: 21 }],
    windows: [
      { label: "Steroid-premedication hyperglycaemia", startDay: 0, endDay: 2, classLabel: "Taxanes", phase: "Pre-cycle" },
      { label: "Nausea and vomiting", startDay: 1, endDay: 5, classLabel: "Platinum agents", phase: "Hot zone", qualifier: "peak" },
      { label: "Taste change", startDay: 2, endDay: 14, classLabel: "Taxanes", phase: "Nadir" },
      { label: "Mucositis and diarrhoea", startDay: 5, endDay: 12, classLabel: "Taxanes", phase: "Nadir" },
    ],
    phaseEffects: [{ phase: "Hot zone", label: "Myalgia", classLabel: "Taxanes" }],
    actions: [{ phase: "Hot zone", label: "If nausea occurs", text: "Small, frequent, bland meals.", referenceIds: ["drug:1"] }],
    sections: [{ id: "taxanes", title: "Taxanes", panels: [
      { heading: "Pre-cycle\nD-7 to D0 (D15–21 of previous cycle)", guidance: "Toxicities: Steroid-premedication hyperglycaemia (D0–2)" },
      { heading: "Hot zone D1–D6", guidance: "Toxicities: Nausea" },
      { heading: "Nadir\nD7–D14", guidance: "Toxicities: Neutropenia" },
      { heading: "Late / cumulative\nacross cycles", guidance: "Toxicities: Persistent neuropathy." },
    ] }, { id: "antimetabolites", title: "Antimetabolites", panels: [
      { heading: "Late / cumulative D15–D21 and across cycles", guidance: "Toxicities: Persistent diarrhoea and cumulative myelosuppression." },
    ] }, { id: "alkylating_agents", title: "Alkylating agents", panels: [
      { heading: "Late / cumulative across cycles", guidance: "TOXICITIES / WATCH\nCumulative myelosuppression, anorexia" },
      { heading: "Late / cumulative across cycles", guidance: "TOXICITIES / WATCH Cumulative fatigue" },
    ] }, { id: "platinum", title: "Platinum agents", panels: [
      { heading: "Hot zone D1–D6", guidance: "Toxicities may persist across cycles." },
      { heading: "Late / cumulative across cycles", guidance: "Toxicities: Neuropathy, magnesium and potassium loss, anaemia, renal effects" },
    ] }, { id: "checkpoint", title: "Checkpoint inhibitors", panels: [
      { heading: "Late / cumulative across cycles", guidance: "Toxicities: Immune-related colitis, thyroid dysfunction, hepatitis, diabetes, pneumonitis, myocarditis" },
    ] }],
  });
  const html = await renderGeneratedReportHtml({
    ...report, reportSections: { ...report.reportSections!, cycle },
  }, brand);
  const page = html.split('data-report-title="B. Anticipate"')[1]!.split('data-report-title=')[0]!;
  expect(page).toContain("Pre-cycle · Before dosing (D−7 to D0)");
  expect(page.indexOf("Pre-cycle · Before dosing")).toBeLessThan(page.indexOf("Hot zone (D1–D6)"));
  expect(page).toContain("Hot zone (D1–D6)");
  expect(page).toContain("Nadir (D7–D14)");
  expect(page).not.toContain("ar-cycle-cumulative");
  expect(page.indexOf("ar-phase-chart-across")).toBeLessThan(page.indexOf("ar-phase-chart-track"));
  expect(page.match(/data-report-icon="cycleCumulative"/g) ?? []).toHaveLength(4);
  expect(page).toContain("<span>Taxanes · across cycles</span>");
  expect(page).toContain("<span>Antimetabolites · D15–D21 and across cycles</span>");
  expect(page).toContain("<strong>Magnesium and potassium loss</strong>");
  expect(page).toContain("<strong>Immune-related adverse effects</strong>");
  expect(page).toContain("<span>Checkpoint inhibitors · any time</span>");
  expect(page).toContain('<p class="ar-lead">Timing varies by regimen.</p>');
  expect(page).toContain(`pneumonitis, myocarditis. ${checkpointTiming}</div>`);
  expect(page).toContain(">Persistent neuropathy.</div>");
  expect(page).toContain(">Myelosuppression, anorexia</div>");
  expect(page).toContain(">Fatigue</div>");
  expect(page).toContain("Toxicities may persist across cycles.");
  expect(page).toContain("Persistent diarrhoea and cumulative myelosuppression.");
  expect(page).not.toMatch(/Toxicities:|TOXICITIES \/ WATCH/iu);
  expect(page).not.toContain("Persistent neuropathy: D");
  expect(page).toContain("Nausea and vomiting: D1–D5 peak");
  expect(page).toContain("Taste change: D2–D14");
  expect(page).toContain("Mucositis and diarrhoea: D5–D12");
  expect(page).not.toContain("Myalgia: D1–D6");
  expect(page).toContain("<b>Watch for</b> · Myalgia");
  expect(page).toContain("<b>If nausea occurs</b> · Small, frequent, bland meals.");
  expect(page).toContain('href="#ar-ref-1"');
  expect(page).toContain(">Nausea</td>");
  expect(page).toContain("<b>Taxanes</b> · Neutropenia");
});

const cycleMetadata = {
  days: 21 as const, overview: "General timing varies by regimen.",
  phases: [{ label: "Pre-cycle", startDay: 15, endDay: 21 }, { label: "Nadir", startDay: 7, endDay: 14 }],
  sections: [], referenceIds: ["cycle:1"],
};

test("empty Anticipate pages are omitted and the remaining headings and footers follow the page order", async () => {
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    for (const cycle of [undefined, cycleMetadata]) {
      await page.setContent(await renderGeneratedReportHtml({
        ...report,
        reportSections: { ...report.reportSections!, cycle, drugClassRows: [], references: [{ id: "cycle:1", text: "Cycle source." },
          ...Array.from({ length: 60 }, (_, index) => ({ id: `reference:${index + 1}`,
            text: `Saved publication ${index + 1}. ${"Full bibliographic details for this approved reference. ".repeat(4)}` }))],
          monitoring: { ...monitoring, measurements: [{ id: "electrolytes", parameter: "Magnesium",
            followUp: "Pre-cycle magnesium (platinum guidance).", referenceIds: ["cycle:1"] }] } },
      }, brand));
      await page.emulateMedia({ media: "print" });
      await page.evaluate(waitForApprovedReportMedia, undefined);
      await page.evaluate(paginateApprovedReport, undefined);
      const expected = ["A. Assess", "B. Act", "C. Monitor", "D. Evidence"];
      const sections = await page.locator(".ar-page .ar-section-banner .ar-sr-only").allTextContents();
      expect(sections).toEqual(expected);
      const visibleTitles = await page.locator(".ar-page .ar-section-banner svg > text:first-of-type").allTextContents();
      expect(visibleTitles).toEqual(expected);
      for (const title of expected) expect(await page.locator(`[data-report-title="${title}"][aria-label="${title}"]`).count()).toBeGreaterThan(0);
      const footers = await page.locator(".ar-foot-number").allTextContents();
      expect(footers).toEqual(footers.map((_, index) => String(index + 2)));
      const act = page.locator('[data-report-title="B. Act"]');
      expect(await act.first().innerText()).toContain("Foods to focus on");
      const monitor = page.locator('[data-report-title="C. Monitor"]');
      expect(await monitor.first().innerText()).toContain("Pre-cycle magnesium (platinum guidance).");
      expect(await monitor.locator('a[href="#ar-cycle-pre-cycle"]').count()).toBe(0);
      const evidenceContinuations = await page.locator('[data-report-title="D. Evidence"] .ar-continued-title').allTextContents();
      expect(evidenceContinuations.length).toBeGreaterThan(0);
      expect(evidenceContinuations.every(title => title === "D. Evidence · continued")).toBe(true);
    }
  } finally { await browser.close(); }
}, 30_000);

test("Anticipate retains applicable effects even when a saved cycle only supplies metadata", async () => {
  const getAnticipate = (html: string) => html.split('data-report-title="B. Anticipate"')[1]!.split('data-report-title=')[0]!;
  const classOnly = getAnticipate(await renderGeneratedReportHtml({
    ...report, reportSections: { ...report.reportSections!, cycle: cycleMetadata, drugClassRows: [longRows[0]!] },
  }, brand));
  expect(classOnly).toContain("Supported effect 1");
  expect(classOnly).not.toContain("General timing varies by regimen.");
  const cycleOnly = getAnticipate(await renderGeneratedReportHtml({
    ...report, reportSections: { ...report.reportSections!, drugClassRows: [], cycle: { ...cycleMetadata,
      phaseEffects: [{ label: "Recorded effect", phase: "Nadir", classLabel: "Fixture drug class" }] } },
  }, brand));
  expect(cycleOnly).toContain("Recorded effect");
  expect(cycleOnly).not.toContain('id="ar-cycle-pre-cycle"');
});

test("Anticipate stays hidden when chemotherapy guidance applies without a selected drug class", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    clinicalFacts: [{ label: "Current treatment", value: "Chemotherapy (Cytotoxic)" }],
    reportSections: {
      ...report.reportSections!, cycle: cycleMetadata,
      drugClassRows: [{ ...longRows[0]!, classId: null, classLabel: "All cytotoxic classes" }],
    },
  }, brand);
  expect(html.includes('data-report-title="B. Anticipate"')).toBe(false);
  expect(html).toContain('data-report-title="Clinician ready reckoner"');
  expect(html).toContain('data-report-title="B. Act"');
  expect(html).toContain('data-report-title="C. Monitor"');
});

test("the report flags planned or current immunotherapy only when no guidance matches", async () => {
  const note = "No guidance matched. Confirm the drug class with the oncology team.";
  const clinicalFacts = [{ label: "Planned treatment", value: "Chemotherapy (Cytotoxic), Immunotherapy" }];
  const reportSections = { ...report.reportSections!, drugClassRows: [longRows[0]!] };
  const unmatched = await renderGeneratedReportHtml({ ...report, clinicalFacts, reportSections }, brand);
  const reckoner = unmatched.split('data-report-title="Clinician ready reckoner"')[1]!.split('data-report-title=')[0]!;
  expect(reckoner).toContain(note);
  const matched = await renderGeneratedReportHtml({ ...report, clinicalFacts, reportSections: {
    ...reportSections, drugClassRows: [{ ...longRows[0]!, treatmentTypeId: "current_cancer_treatment_immunotherapy" }],
  } }, brand);
  expect(matched).not.toContain(note);
  const noRows = await renderGeneratedReportHtml({ ...report, clinicalFacts: [{ label: "Current treatment", value: "Immunotherapy" }],
    reportSections: { ...reportSections, drugClassRows: [] },
  }, brand);
  expect(noRows.includes('data-report-title="B. Anticipate"')).toBe(false);
  expect(noRows).toContain('data-report-title="B. Act"');
  const selectedClassWithoutGuidance = await renderGeneratedReportHtml({ ...report, clinicalFacts: [
    { label: "Current treatment", value: "Immunotherapy" },
    { label: "Drug class", value: "Immune checkpoint inhibitors" },
  ], reportSections: { ...reportSections, drugClassRows: [] } }, brand);
  const anticipate = selectedClassWithoutGuidance.split('data-report-title="B. Anticipate"')[1]!.split('data-report-title=')[0]!;
  expect(anticipate).toContain(note);
});

test("a 21-day timeline and two drug-class guides fit on the same printed page", async () => {
  const phases = [
    { label: "Pre-cycle", startDay: 15, endDay: 21 },
    { label: "Hot zone", startDay: 1, endDay: 6 },
    { label: "Nadir", startDay: 7, endDay: 14 },
  ];
  const classes = ["Taxanes", "Platinum agents"];
  const guidance = "watch for symptoms during this phase and keep the recorded guidance with the relevant drug class.";
  const sourceGuidance = `Toxicities: ${guidance}`;
  const cycle = approvedReportSectionsSchema.shape.cycle.parse({
    days: 21, overview: "The pre-cycle column corresponds to the recovery window of the previous cycle. Certain effects can occur at any time and are not determined by cycle length.",
    referenceIds: ["drug:1"], phases,
    windows: classes.flatMap(classLabel => ["Steroid-premedication hyperglycaemia", "Nausea", "Taste change", "Diarrhoea"].map(label => ({
      ...phases[1], label, classLabel, phase: "Hot zone",
    }))),
    actions: phases.flatMap(({ label: phase }) => ["First action", "Second action", "Third action"].map(label => ({
      phase, label, text: "Follow the approved guidance for this phase and contact the treating team as directed.", referenceIds: ["drug:1"],
    }))),
    sections: classes.map(title => ({ id: title, title, panels: [...phases.map(phase => ({
      heading: `${phase.label}\nD${phase.startDay}–D${phase.endDay}`, guidance: sourceGuidance,
    })), { heading: "Late / cumulative across cycles", guidance: sourceGuidance }] })),
  });
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(await renderGeneratedReportHtml({ ...report, reportSections: { ...report.reportSections!, cycle } }, brand));
    await page.emulateMedia({ media: "print" });
    await page.evaluate(waitForApprovedReportMedia, undefined);
    await page.evaluate(paginateApprovedReport, undefined);
    const anticipate = page.locator('[data-report-title="B. Anticipate"]');
    expect(await anticipate.count()).toBe(1);
    expect(await anticipate.locator(".ar-phase-chart-row").count()).toBe(10);
    expect(await anticipate.locator(".ar-phase-chart-row:not(.ar-phase-chart-across)").count()).toBe(8);
    expect(await anticipate.locator(".ar-phase-actions li").count()).toBe(9);
    expect(await anticipate.locator(".ar-cycle-section h3").allTextContents()).toEqual(classes);
    expect(await anticipate.locator(".ar-phase-chart-across .ar-window-label > div > span").allTextContents())
      .toEqual(classes.map(classLabel => `${classLabel} · across cycles`));
    expect(await anticipate.locator(".ar-phase-chart-wide-bar").allTextContents()).toEqual([guidance, guidance]);
    expect(await anticipate.locator(".ar-phase-chart").first().locator(".ar-phase-chart-row").first().getAttribute("class"))
      .toContain("ar-phase-chart-across");
    expect(await anticipate.locator(".ar-cycle-section tbody td:nth-child(2)").allTextContents()).toEqual(Array(6).fill(guidance));
    expect(await anticipate.locator('a[href="#ar-ref-1"]').count()).toBe(10);
  } finally {
    await browser.close();
  }
});

test("Monitor prints the approved pathway, four-column schedule and clinician sign-off on one page", async () => {
  const intakeTrigger = "Intake below 50% of requirement for more than 1 week, or 50–75% for more than 2 weeks: medical nutrition indicated.";
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(await renderGeneratedReportHtml({
      ...report,
      narrative: { ...report.narrative, monitoringSummary: "Unconfirmed narrative scheduling." },
      reportSections: {
        ...report.reportSections!,
        references: [...report.reportSections!.references, { id: "drug:2", text: "Second approved source." }, { id: "cycle:1", text: "Approved cycle source." }],
        cycle: {
          days: 21, overview: "", phases: [{ label: "Pre-cycle", startDay: 15, endDay: 21 }],
          sections: [{ id: "platinum", title: "Platinum agents", panels: [{ heading: "Pre-cycle\nD-7 to D0", guidance: "Toxicities: Hydration status, baseline Mg" }] }],
          referenceIds: ["cycle:1"],
        },
        monitoring: {
          ...monitoring,
          steps: [...monitoring.steps].reverse().map(step => step.key === "oral" ? { ...step, trigger: intakeTrigger } : step),
          measurements: [
            { ...monitoring.measurements[1]!, baseline: "56 kg" },
            { id: "intake", parameter: "Dietary intake", baseline: "Reduced Intake / less than usual", trigger: intakeTrigger },
            { id: "electrolytes", parameter: "Magnesium", baseline: "Pre-cycle magnesium (platinum guidance).",
              followUp: "Use each-cycle lab results to guide magnesium and potassium replacement.", referenceIds: ["drug:2", "cycle:1", "drug:1"] },
          ],
          checklist: [
            { id: "patient_handout", label: "Review the patient handout." },
            { id: "fluid_sodium", label: "Confirm the fluid and sodium advice." },
            { id: "swallowing", label: "Confirm suitable food texture." },
            { id: "product_plan", label: "Confirm the recorded supplement phase." },
            { id: "regimen", label: "Confirm the treatment schedule." },
          ],
        },
      },
    }, brand));
    await page.emulateMedia({ media: "print" });
    await page.evaluate(waitForApprovedReportMedia, undefined);
    await page.evaluate(paginateApprovedReport, undefined);
    const monitor = page.locator('[data-report-title="D. Monitor"]');
    expect(await monitor.count()).toBe(1);
    expect(await monitor.locator(".ar-monitor-step b").allTextContents()).toEqual([
      "1 · Counselling", "2 · Medical nutrition", "3 · Enteral nutrition",
    ]);
    expect(await monitor.getByText("Oral supplements in plan").count()).toBe(1);
    const thresholds = ["below 50%", "more than 1 week", "50–75%", "more than 2 weeks"];
    const ladderTrigger = monitor.locator(".ar-monitor-step-oral .ar-monitor-trigger");
    expect(await ladderTrigger.locator(".ar-monitor-threshold").allTextContents()).toEqual(thresholds);
    expect(await ladderTrigger.locator(".ar-monitor-action").textContent()).toBe(" medical nutrition indicated.");
    expect(await ladderTrigger.textContent()).toBe(`Trigger${intakeTrigger}`);
    const counsellingBox = (await monitor.locator(".ar-monitor-step-counselling").boundingBox())!;
    const medicalBox = (await monitor.locator(".ar-monitor-step-oral").boundingBox())!;
    const enteralCard = monitor.locator(".ar-monitor-step-enteral");
    const enteralBox = (await enteralCard.boundingBox())!;
    const enteralTitle = (await enteralCard.locator(".ar-monitor-step-title").boundingBox())!;
    const enteralBody = (await enteralCard.locator(".ar-monitor-step-body").boundingBox())!;
    const enteralTrigger = (await enteralCard.locator(".ar-monitor-trigger").boundingBox())!;
    expect(counsellingBox.y).toBeGreaterThan(medicalBox.y);
    expect(medicalBox.y).toBeGreaterThan(enteralBox.y);
    const bottom = enteralBox.y + enteralBox.height;
    expect(counsellingBox.y + counsellingBox.height).toBeCloseTo(bottom, 0);
    expect(medicalBox.y + medicalBox.height).toBeCloseTo(bottom, 0);
    expect(enteralTitle.y - enteralBox.y).toBeCloseTo(7 * 4 / 3, 0);
    expect(enteralTrigger.y - enteralTitle.y - enteralTitle.height).toBeGreaterThan(8);
    expect(enteralTrigger.y + enteralTrigger.height / 2).toBeCloseTo(enteralBody.y + (enteralBody.height + 4 * 4 / 3) / 2, 0);
    expect(await monitor.getByText("Parenteral nutrition").count()).toBe(0);
    expect(await monitor.getByText("Unconfirmed narrative scheduling.").count()).toBe(0);
    expect(await monitor.getByRole("columnheader").allTextContents()).toEqual(["Parameter", "Baseline", "Follow-up / frequency", "Trigger to act"]);
    const rows = monitor.locator(".ar-monitor-table tbody tr");
    expect(await rows.nth(0).locator("th,td").allTextContents()).toEqual(["Body weight", "56 kg", "Each treatment cycle", "Saved weight trigger."]);
    expect(await rows.nth(1).locator("th,td").allTextContents()).toEqual(["Dietary intake", "Reduced Intake / less than usual", "", intakeTrigger]);
    expect(await rows.nth(1).locator(".ar-monitor-threshold").allTextContents()).toEqual(thresholds);
    expect(await rows.nth(1).locator(".ar-monitor-threshold").first().evaluate(element => getComputedStyle(element).display)).toBe("inline");
    expect(await rows.nth(2).locator("th,td").allTextContents()).toEqual(["Magnesium1, 2", "",
      "Pre-cycle magnesium (platinum guidance). Use each-cycle lab results to guide magnesium and potassium replacement.", ""]);
    expect(await rows.nth(2).getAttribute("class")).toBe("ar-monitor-lab-start");
    expect(await rows.nth(2).locator("td").nth(1).locator('a[href="#ar-cycle-pre-cycle"]').textContent())
      .toBe("Pre-cycle magnesium (platinum guidance).");
    expect(await page.locator('#ar-cycle-pre-cycle').innerText()).toContain("baseline Mg");
    expect(await monitor.locator('a[href="#ar-ref-1"]').count()).toBeGreaterThan(0);
    expect(await monitor.locator(".ar-followup-review li").allTextContents()).toEqual([
      "Confirm the treatment schedule.", "Confirm the recorded supplement phase.", "Confirm suitable food texture.",
      "Confirm the fluid and sodium advice.", "Review the patient handout.",
    ]);
    expect(await monitor.locator(".ar-followup-signoff p").allTextContents()).toEqual([
      "Reviewing dietitian · signature · date", "Treating oncologist · signature · date", "Next NIQ reassessment",
    ]);
    await page.setContent(await renderGeneratedReportHtml({
      ...report,
      reportSections: {
        ...report.reportSections!,
        monitoring: { ...monitoring, measurements: [{ id: "intake", parameter: "Dietary intake", trigger: intakeTrigger }] },
      },
    }, brand));
    expect(await monitor.getByRole("columnheader").allTextContents()).toEqual(["Parameter", "Trigger to act"]);
    const sparseRow = monitor.locator(".ar-monitor-table tbody tr");
    expect(await sparseRow.locator("th,td").allTextContents()).toEqual(["Dietary intake", intakeTrigger]);
    expect(await sparseRow.locator(".ar-monitor-threshold").allTextContents()).toEqual(thresholds);
    const triggerWidth = await sparseRow.locator("td").evaluate(element => element.getBoundingClientRect().width);
    const scheduleWidth = await monitor.locator(".ar-monitor-table").evaluate(element => element.getBoundingClientRect().width);
    expect(triggerWidth).toBeGreaterThan(scheduleWidth * 0.65);
    const { monitoring: _monitoring, ...savedSections } = report.reportSections!;
    await page.setContent(await renderGeneratedReportHtml({
      ...report,
      reportSections: savedSections,
      narrative: { ...report.narrative, monitoringSummary: "Review the **saved observation**.\nRecord weight as directed." },
    }, brand));
    const savedRows = monitor.locator(".ar-monitor-table tbody tr");
    expect(await savedRows.nth(0).locator("th,td").allTextContents()).toEqual(["Review the saved observation."]);
    expect(await savedRows.nth(1).locator("th,td").allTextContents()).toEqual(["Record weight as directed."]);
    expect(await monitor.locator(".ar-monitor-step").count()).toBe(0);
    expect(await monitor.locator(".ar-followup-review li").count()).toBe(0);
  } finally { await browser.close(); }
}, 30_000);

test("before treatment Monitor shows the selected supplement plan and recorded baselines", async () => {
  const reportBeforeTreatment = {
    ...report,
    narrative: { ...report.narrative, monitoringSummary: "Unmatched treatment instructions." },
  };
  const renderMonitor = async (measurements: NonNullable<ApprovedReportSections["monitoring"]>["measurements"]) => (await renderGeneratedReportHtml({
    ...reportBeforeTreatment,
    reportSections: approvedReportSectionsSchema.parse({
      ...report.reportSections!,
      monitoring: {
        ...monitoring,
        beforeTreatment: true,
        measurements,
        treatmentChecks: [{ id: "drug-1", treatmentLabel: "Taxanes", checks: ["Taxane-specific check."], escalations: [] }],
      },
    }),
  }, brand)).split('data-report-title="D. Monitor"')[1]!.split('data-report-title=')[0]!;
  const withBaseline = await renderMonitor([
    { id: "weight", parameter: "Body weight", baseline: "56 kg", followUp: "Follow up each cycle.", referenceIds: [] },
    ...monitoring.measurements.slice(0, 1),
  ]);
  expect(withBaseline).toContain(">Supplement plan<");
  expect(withBaseline).toContain("Oral supplements in plan");
  expect(withBaseline).toContain("56 kg");
  expect(withBaseline).not.toMatch(/Counselling|Enteral nutrition|Taxane-specific check|each cycle|Pre-cycle|Saved intake threshold/);
  const withoutBaseline = await renderMonitor([]);
  expect(withoutBaseline).not.toContain("Unmatched treatment instructions.");
  expect(withoutBaseline).not.toContain("Measurement schedule");
});

test("Monitor uses one measurement schedule with matched checks, escalation lines and citations", async () => {
  const treatmentChecks = Array.from({ length: 24 }, (_, index) => ({
    id: `monitor-${index}`,
    treatmentLabel: "Checkpoint inhibitors",
    effect: `Recorded guidance ${index + 1}`,
    checks: ["Monitor weight, appetite and bowel habit.", "Weekly weight and intake review.", "ONCOLOGIST: check thyroid, adrenal and glucose"],
    escalations: ["Any new diarrhoea (report the same day).", "Contact the treating team if the symptoms persist."],
    referenceIds: ["drug:1"],
  }));
  const html = await renderGeneratedReportHtml({
    ...report,
    reportSections: approvedReportSectionsSchema.parse({
      ...report.reportSections!, monitoring: { ...monitoring, treatmentChecks },
    }),
  }, brand);
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(html);
    const tables = page.getByRole("table", { name: "Measurement schedule" });
    const columns = ["Parameter", "Baseline", "Follow-up / frequency", "Trigger to act"];
    expect(await tables.count()).toBe(1);
    expect(await tables.getByRole("columnheader").allTextContents()).toEqual(columns);
    expect(await page.getByRole("heading", { name: "Treatment monitoring and escalation" }).count()).toBe(0);
    await page.emulateMedia({ media: "print" });
    await page.evaluate(waitForApprovedReportMedia, undefined);
    await page.evaluate(paginateApprovedReport, undefined);
    expect(await tables.count()).toBeGreaterThan(1);
    for (const table of await tables.all()) {
      expect(await table.getByRole("columnheader").allTextContents()).toEqual(columns);
    }
    const rows = tables.locator("tbody tr");
    expect(await rows.count()).toBe(monitoring.measurements.length + treatmentChecks.length);
    expect(await rows.first().getByRole("rowheader").textContent()).toContain("Magnesium");
    const firstTreatment = rows.nth(monitoring.measurements.length);
    const parameter = firstTreatment.getByRole("rowheader");
    expect(await parameter.textContent()).toContain("Recorded guidance 1");
    expect(await parameter.locator("li").count()).toBe(0);
    expect(await firstTreatment.locator("td").nth(0).textContent()).toBe("");
    const followUp = firstTreatment.locator("td").nth(1);
    expect(await followUp.locator("li").allTextContents()).toEqual(treatmentChecks[0]!.checks);
    expect(await followUp.locator("strong").textContent()).toBe("ONCOLOGIST:");
    expect(await followUp.locator("strong").evaluate(element => getComputedStyle(element).display)).toBe("inline");
    expect(await firstTreatment.locator("td").nth(2).locator("li").allTextContents()).toEqual(treatmentChecks[0]!.escalations);
    expect(await rows.last().getByRole("rowheader").textContent()).toContain("Recorded guidance 24");
    expect(await rows.last().locator('a[href="#ar-ref-1"]').count()).toBe(1);

    await page.setContent(await renderGeneratedReportHtml({
      ...report,
      reportSections: {
        ...report.reportSections!,
        monitoring: { ...monitoring, measurements: [], treatmentChecks: [{
          ...treatmentChecks[0]!, checks: [],
        }] },
      },
    }, brand));
    expect(await tables.getByRole("columnheader").allTextContents()).toEqual(columns);
    expect(await tables.locator("tbody td").allTextContents()).toEqual(["", "", treatmentChecks[0]!.escalations.join("")]);
  } finally {
    await browser.close();
  }
}, 20_000);

test("an empty treatment match suppresses narrative follow-up instructions", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    narrative: { ...report.narrative, monitoringSummary: "Unmatched treatment instructions." },
    reportSections: {
      ...report.reportSections!, monitoring: { steps: [], measurements: [], treatmentChecks: [], checklist: [] },
    },
  }, brand);
  const monitor = html.split('data-report-title="D. Monitor"')[1]!.split('data-report-title=')[0]!;
  expect(monitor).not.toMatch(/Unmatched treatment instructions|Measurement schedule|Treatment monitoring and escalation/);
});

test("the clinician table uses verified exact highlights and preserves escalation instructions", async () => {
  const { reportSections } = report;
  const first = reportSections!.drugClassRows[0]!;
  const summary = "A complete approved instruction.";
  const remainder = "Additional detail in the approved rule.";
  const html = await renderGeneratedReportHtml({
    ...report,
    reportSections: { ...reportSections!, drugClassRows: [{ ...first, intervention: `• ${summary.replace(".", " .")}\n• ${remainder}` }] },
    reportEditorial: { priorities: [], clinicianManagement: [{ rowId: first.id, lines: [summary] }] },
  }, brand);
  const table = html.slice(html.indexOf('<table class="ar-table ar-clinician-table"'), html.indexOf('data-report-title="C. Act"'));
  expect(table).toContain(summary);
  expect(table).not.toContain(remainder);
  expect(table).not.toContain("Action owner");
  expect(table).toContain(first.escalation);
  expect(table).toContain('href="#ar-ref-1"');
});

test("reduced intake links to the Assess targets and preserves the other approved guidance", async () => {
  const { reportSections } = report;
  const escalation = "• Intake below 50% of requirement for more than 1 week: medical nutrition indicated.";
  const actions = "• Stepwise: dietary counselling and an enriched diet.\n• In moderately malnourished: Dietitian review each cycle.";
  const row = { ...reportSections!.drugClassRows[0]!, id: "workbook_98", classId: null, classLabel: "All cytotoxic classes",
    effect: "Reduced intake · weight loss", escalation,
    intervention: `• Energy about 25–30 kcal/kg/day and protein above 1 up to 1.5 g/kg/day, with a protein source at each meal (eggs, dal, paneer, curd, sprouts, milk).\n${actions}`,
  };
  const targets = { ...reportSections!.nutritionTargets!, protein: { perKg: { min: 1.2, max: 1.5 }, perDay: { min: 72, max: 90 } } };
  const cases = [
    { diet: "Vegetarian", nutritionTargets: targets, examples: "dal, paneer, curd, sprouts, milk", row },
    { diet: "Eggetarian", nutritionTargets: undefined, examples: "eggs, dal, paneer, curd, sprouts, milk", row },
    { diet: "Vegetarian", nutritionTargets: reportSections!.nutritionTargets, examples: "dal, paneer, curd, sprouts, milk", row },
    { diet: "Vegetarian", nutritionTargets: targets, examples: "dal, paneer, curd, sprouts, milk",
      row: { ...row, intervention: `• Maintain energy intake of approximately 25–30 kcal/kg/day and protein intake of 1–1.5 g/kg/day, with a protein source at each meal (eggs, dal, paneer, curd, sprouts, milk).\n${actions}` } },
  ];
  for (const { diet, nutritionTargets, examples, row } of cases) {
    const html = await renderGeneratedReportHtml({ ...report,
      clinicalFacts: [{ label: "Diet Preference", value: diet }],
      reportSections: { ...reportSections!, nutritionTargets, drugClassRows: [row] },
      reportEditorial: { priorities: [], clinicianManagement: [{ rowId: row.id, lines: ["Stepwise: dietary counselling and an enriched diet."] }] },
    }, brand);
    const table = html.slice(html.indexOf('<table class="ar-table ar-clinician-table"'), html.indexOf('data-report-title="C. Act"'));
    if (nutritionTargets?.protein) {
      expect(html).toContain('id="ar-assess-nutrition-targets"');
      expect(table).toContain('href="#ar-assess-nutrition-targets">Nutrition by risk targets in Assess</a>');
    } else {
      expect(table).toContain("Confirm energy and protein targets with the care team.");
      expect(table).not.toContain('href="#ar-assess-nutrition-targets"');
    }
    expect(table).toContain(`Include a protein source at each meal (${examples}).`);
    expect(table).toContain(actions);
    expect(table).toContain(escalation);
    expect(table).toContain('href="#ar-ref-1"');
    expect(table).not.toContain("25–30");
    expect(table).not.toContain("above 1 up to 1.5");
    expect(table).not.toContain("1–1.5 g/kg/day");
  }
});

test("the reckoner groups a full mucositis and diarrhoea rule without dropping its approved conditions", async () => {
  const first = report.reportSections!.drugClassRows[0]!;
  const intervention = [
    "• Mucositis: use a soft toothbrush.",
    "• Mucositis: avoid acidic food when the mouth is sore.",
    "• Diarrhoea: oral rehydration solution.",
    "• Diarrhoea: limit fried and high-fat foods.",
    "• In moderately malnourished: Fortify soft foods.",
    "• Dietitian review within the cycle.",
  ].join("\n");
  const html = await renderGeneratedReportHtml({
    ...report,
    reportSections: { ...report.reportSections!, drugClassRows: [{ ...first, effect: "Mucositis · diarrhoea", intervention }] },
  }, brand);
  const table = html.slice(html.indexOf('<table class="ar-table ar-clinician-table"'), html.indexOf('data-report-title="C. Act"'));
  expect(table).toContain("Mucositis: use a soft toothbrush. Avoid acidic food when the mouth is sore.");
  expect(table).toContain("Diarrhoea: oral rehydration solution. Limit fried and high-fat foods.");
  expect(table).toContain("In moderately malnourished: Fortify soft foods.\nDietitian review within the cycle.");
  expect(table).toContain(first.escalation);
  expect(table).toContain('href="#ar-ref-1"');
});

test("the reckoner aligns food examples with the recorded diet and texture guidance", async () => {
  const base = report.reportSections!.drugClassRows[0]!;
  const taste = "If meat or fish is disliked, use alternative protein sources (eggs, dairy, dal, paneer).";
  const rows = [
    { ...base, id: "mucositis", effect: "Mucositis · diarrhoea", intervention: "Fortify soft foods (milk, curd, ghee, nut paste, egg) to keep energy and protein on target." },
    { ...base, id: "taste", effect: "Taste change", intervention: `• ${taste}\n• Oral hygiene before meals.` },
    { ...base, id: "nausea", effect: "Nausea · vomiting", intervention: "• Dry foods (toast, khichdi, murmura)." },
  ];
  const render = async (diet: string, symptoms: string) => {
    const html = await renderGeneratedReportHtml({ ...report,
      clinicalFacts: [{ label: "Diet Preference", value: diet }, { label: "Reported symptoms", value: symptoms }],
      reportSections: { ...report.reportSections!, drugClassRows: rows },
      reportEditorial: { priorities: [], clinicianManagement: [{ rowId: "taste", lines: [taste] }] },
    }, brand);
    return html.split('<table class="ar-table ar-clinician-table"')[1]!.split('</table>')[0]!;
  };
  const table = await render("Vegetarian", "Bloating, Dysphagia");
  expect(table).toContain("Fortify soft foods (milk, curd, ghee, nut paste) to keep energy and protein on target.");
  expect(table).toContain("use alternative protein sources (dairy, dal, paneer).");
  expect(table).not.toMatch(/\beggs?\b/iu);
  expect(table).toContain("Check with your care team before eating dry, crunchy or crumbly foods, such as crackers, whole nuts or seeds.");
  expect(table).toContain("Dry foods (toast, khichdi, murmura).");
  expect(table).toContain(base.escalation);
  expect(table).toContain('href="#ar-ref-1"');
  const eggetarian = await render("Eggetarian", "Nausea");
  expect(eggetarian).toContain(taste);
  expect(eggetarian).not.toContain("Check with your care team before eating dry, crunchy or crumbly foods");
});

test("the clinician table sorts risk within each drug class and prints shared reporting instructions once", async () => {
  const first = report.reportSections!.drugClassRows[0]!;
  const shared = "Report this to the oncologists team for appropriate treatment";
  const fever = "• RED FLAG: Fever of 100°F or above: consult the oncologist immediately for treatment.";
  const ownerDetails = "DIETITIAN: Saved clinician-only owner details.";
  const common = { ...first, actionOwner: ownerDetails, escalation: `${fever}\n${shared}` };
  const rows = [
    { ...common, id: "taxanes-low", effect: "Taxanes low risk", riskDots: 1 as const },
    { ...common, id: "taxanes-unrated", effect: "Taxanes unrated", riskDots: null },
    { ...common, id: "platinum-low", classId: "platinum", classLabel: "Platinum agents", effect: "Platinum low risk", riskDots: 1 as const },
    { ...common, id: "taxanes-high", effect: "Taxanes high risk", riskDots: 3 as const },
    { ...common, id: "platinum-high", classId: "platinum", classLabel: "Platinum agents", effect: "Platinum high risk", riskDots: 3 as const },
  ];
  const render = async (drugClassRows: typeof rows) => {
    const html = await renderGeneratedReportHtml({
      ...report, reportSections: { ...report.reportSections!, drugClassRows },
    }, brand);
    return html.slice(html.indexOf('<table class="ar-table ar-clinician-table"'), html.indexOf('data-report-title="C. Act"'));
  };
  const table = await render(rows);
  expect(table).not.toContain("Action owner");
  expect(table).not.toContain(ownerDetails);
  expect(table.match(/(?:Taxanes|Platinum) (?:high risk|low risk|unrated)/gu)).toEqual([
    "Taxanes high risk", "Taxanes low risk", "Taxanes unrated", "Platinum high risk", "Platinum low risk",
  ]);
  expect(table.split(shared)).toHaveLength(2);
  expect(table.split(fever)).toHaveLength(rows.length + 1);
  const mixed = "Notify at the next visit.";
  const withDistinctNote = await render(rows.map((row, index) => index === 0 ? { ...row, escalation: `${fever}\n${mixed}` } : row));
  expect(withDistinctNote.split(shared)).toHaveLength(rows.length);
  expect(withDistinctNote).toContain(mixed);
});

test("approved browser and print paginate the same A4 pages without losing clinician rows", async () => {
  const careLines = Array.from({ length: 44 }, (_, index) =>
    `Example symptom guidance ${index + 1}. Review the matching guidance with the care team.`);
  const reportWithLongHandout = {
    ...report,
    narrative: { ...report.narrative, actionSummary: "Example daily habit.", effectsAdvice: careLines.join("\n") },
  };
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const html = await renderGeneratedReportHtml(reportWithLongHandout, brand);
    const measure = async (medium: "print" | "screen") => {
      const page = await browser.newPage({ viewport: { width: medium === "print" ? 794 : 580, height: 1123 } });
      try {
        await page.route("**/*", route => route.abort());
        await page.setContent(html);
        await page.emulateMedia({ media: medium });
        if (medium === "screen") await page.locator(".niq-approved-report").evaluate(root => root.classList.add("ar-paper-preview"));
        await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
        await page.evaluate(paginateApprovedReport, undefined);
        return await page.evaluate(() => ({
          titles: [...document.querySelectorAll(".ar-page")].map(sheet => sheet.getAttribute("aria-label")),
          overflow: [...document.querySelectorAll(".ar-page-body")].map(body => body.scrollHeight - body.clientHeight).filter(height => height > 1),
          tableRowCounts: [...document.querySelectorAll(".ar-clinician-table")].map(table => table.querySelectorAll("tbody tr:not(.ar-table-group)").length),
          vitalDetailRows: document.querySelectorAll('[data-report-title="Vital IQ"] .ar-table tbody tr').length,
          vitalGroups: [...document.querySelectorAll(".ar-vital-column")].map(column =>
            [...column.querySelectorAll("h3")].map(heading => heading.textContent)),
          vitalScoreIcons: [...document.querySelectorAll('[data-report-title="Vital IQ"] .ar-vital-icon svg')]
            .map(svg => svg.getAttribute("class")),
          groupHeadings: document.querySelectorAll(".ar-clinician-table .ar-table-group").length,
          partnerLogos: document.querySelectorAll('img[alt^="EIOMS"]').length,
          handoutPages: document.querySelectorAll('[data-report-title="Your plan in plain words"]').length,
          handoutHabits: document.querySelectorAll('[data-ar-columns] .ar-habit').length,
          handoutSymptoms: [...document.querySelectorAll('[data-ar-columns] .ar-symptom p')].map(item => item.textContent),
        }));
      } finally { await page.close(); }
    };
    const [layout, screen] = await Promise.all([measure("print"), measure("screen")]);
    expect(layout.titles.slice(0, 4)).toEqual(["Report cover", "At a Glance", "Vital IQ", "A. Assess"]);
    expect(layout.vitalDetailRows).toBe(vitalDetails.length);
    expect(layout.vitalGroups).toEqual([
      ["Recorded measurements", "Heart & circulation", "NIQ scoring breakdown"],
      ["Body & fitness", "Other scores", "Capture inputs"],
    ]);
    expect(layout.vitalScoreIcons).toEqual([
      "lucide lucide-scan-face", "lucide lucide-heart-pulse", "lucide lucide-shield",
    ]);
    expect(layout.tableRowCounts.length).toBeGreaterThan(1);
    expect(layout.tableRowCounts.reduce((a, b) => a + b, 0)).toBe(30);
    expect(layout.groupHeadings).toBe(layout.tableRowCounts.length);
    expect(layout.partnerLogos).toBe(1);
    expect(layout.handoutPages).toBeGreaterThan(1);
    expect(layout.handoutHabits).toBe(1);
    expect(layout.handoutSymptoms).toEqual(careLines);
    expect(layout.overflow).toEqual([]);
    expect(screen).toEqual(layout);
  } finally { await browser.close(); }
}, 30_000);

test("a dense twelve-rule reckoner fits two pages and retains every row", async () => {
  const guidance = "Keep each complete instruction and any qualification supplied by the approved treatment guidance.";
  const trigger = "Keep the complete escalation trigger and its action as written.";
  const rows = [4, 4, 7, 4, 4, 4, 5, 4, 5, 4, 5, 2].map((count, index) => {
    const classId = index < 6 ? "first-class" : index < 10 ? "second-class" : null;
    return { ...longRows[index]!, classId, classLabel: classId ?? "All cytotoxic classes",
      intervention: Array.from({ length: count }, () => `• ${guidance}`).join("\n"),
      escalation: `• ${trigger}\nReport this to the oncologists team for appropriate treatment`,
    };
  });
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(await renderGeneratedReportHtml({ ...report,
      clinicalFacts: [{ label: "Planned treatment", value: "Chemotherapy (Cytotoxic), Immunotherapy" }, { label: "Reported symptoms", value: "Dysphagia" }],
      reportSections: { ...report.reportSections!, drugClassRows: rows },
    }, brand));
    await page.emulateMedia({ media: "print" });
    await page.evaluate(waitForApprovedReportMedia, undefined);
    await page.evaluate(paginateApprovedReport, undefined);
    const reckoner = page.locator('[data-report-title="Clinician ready reckoner"]');
    expect(await reckoner.count()).toBe(2);
    expect(await reckoner.getByText("Food texture", { exact: true }).count()).toBe(2);
    expect(await reckoner.locator("tbody tr:not(.ar-table-group) td:first-child").allTextContents()).toEqual(rows.map(row => row.effect));
    expect(await reckoner.locator("tbody tr:not(.ar-table-group) td:nth-child(3)").allTextContents()).toEqual(rows.map(row => row.intervention));
    expect(await reckoner.locator("tbody tr:not(.ar-table-group) td:nth-child(4)").allTextContents()).toEqual(rows.map(() => `• ${trigger}`));
    expect(await reckoner.locator('tbody a[href="#ar-ref-1"]').count()).toBe(rows.length);
  } finally { await browser.close(); }
}, 30_000);

test("the reviewed patient handout keeps practical notes and every urgent warning on one page", async () => {
  const supplementHabit = "Follow the supplement plan in the Supplements section.";
  const warnings = [
    "If you have a fever, call the care team immediately.",
    "If you cannot keep fluids down, contact the oncology team the same day.",
    "Report the recorded warning at your next contact.",
  ];
  const handout = {
    ...report,
    reportSections: { version: 1 as const, drugClassRows: [], references: [] },
    reportEditorial: { priorities: [], patientPlan: {
      habits: [supplementHabit, ...Array.from({ length: 4 }, (_, index) => `Reviewed daily habit ${index + 1}.`)]
        .map(text => ({ text, evidenceIds: ["example"] })),
      symptoms: Array.from({ length: 6 }, (_, index) => ({ title: `Symptom ${index + 1}`, text: "Reviewed symptom advice.", evidenceIds: ["example"] })),
    } },
    narrative: { ...report.narrative, effectsAdvice: "Full clinical narrative for the care team.", redFlagsAdvice: warnings.join("\n") },
  };
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(await renderGeneratedReportHtml(handout, brand));
    await page.emulateMedia({ media: "print" });
    await page.evaluate(waitForApprovedReportMedia, undefined);
    await page.evaluate(paginateApprovedReport, undefined);
    const pages = page.locator('[data-report-title="Your plan in plain words"]');
    expect(await pages.count()).toBe(1);
    const text = await pages.innerText();
    expect(text).toContain("Five daily habits");
    expect(await pages.locator(".ar-red-grid p").allTextContents()).toEqual(warnings);
    expect(await pages.locator(".ar-habit svg > g > circle").first().getAttribute("fill")).toBe("#5b4a8a");
    for (const value of ["Symptom 6", "My care team", "Write down daily", "Use this summary alongside the advice from your care team."])
      expect(text).toContain(value);
    expect(text).not.toContain("Full clinical narrative");
  } finally { await browser.close(); }
}, 30_000);

test("approved food layout keeps the reviewed food advice and available nutrition targets together", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    narrative: { ...report.narrative, nutritionAdvice: "Reviewed meal guidance.", foodSafetyAdvice: "Reviewed food safety guidance." },
  }, brand);
  const act = html.slice(html.indexOf('data-report-title="C. Act"'), html.indexOf('data-report-title="Your plan in plain words"'));
  expect(act).toContain("Planning your meals");
  expect(act).toContain("Reviewed meal guidance.");
  expect(act).toContain("Reviewed food safety guidance.");
  expect(act).toContain("Daily nutrition targets");
  expect(act).toContain("1,800–2,100");
  expect(act).not.toContain("Protein target");
}, 30_000);

test("the food guide shows verified servings and a plate illustration without source labels", async () => {
  const guide: ApprovedFoodGuide = {
    allergyStatus: "unknown",
    plateGroups: [
      { id: "protein", label: "Protein foods", foods: ["Cooked pulse example, no salt", "Cooked bean example"] },
      { id: "starch", label: "Starchy foods", foods: ["Cooked grain example"] },
      { id: "vegetables", label: "Vegetables", foods: ["Cooked vegetable example"] },
    ],
    proteinLadder: [
      { foodId: "pulse", label: "Cooked pulse example", servingGrams: 80, proteinGrams: 7.25, sourceId: "food-source" },
      { foodId: "grain", label: "Cooked grain example", servingGrams: 90, servingLabel: "½ cup", proteinGrams: 2.25, sourceId: "food-source" },
    ],
    eatMore: [{ text: "Example approved food guidance.", sourceId: "food-source" }],
    limit: [{ text: "Example recorded restriction.", sourceId: "restriction" }],
    sources: [
      { id: "food-source", title: "Fixture food composition reference", url: "https://example.com/food-source" },
      { id: "restriction", title: "Fixture assessment restriction" },
    ],
  };
  const editorial = { priorities: [], foodGuide: guide };
  expect(approvedReportEditorialSchema.safeParse(editorial).success).toBe(true);
  expect(approvedReportEditorialSchema.safeParse({
    ...editorial, foodGuide: { ...guide, sources: [] },
  }).success).toBe(false);
  const actSection = (html: string) => html.slice(html.indexOf('data-report-title="C. Act"'), html.indexOf('data-report-title="Your plan in plain words"'));
  const foodReport = {
    ...report,
    reportEditorial: editorial,
    narrative: {
      ...report.narrative,
      nutritionAdvice: "Fixture legacy advice that does not check food restrictions.",
      treatmentAdvice: "Reviewed treatment guidance.",
      conditionAdvice: "Reviewed co-morbidity guidance.",
      foodSafetyAdvice: "Reviewed food safety guidance.",
    },
  };
  const act = actSection(await renderGeneratedReportHtml(foodReport, brand));
  for (const text of ["Your plate at main meals", "Protein ladder", "80 g serving", "7.25 g", "½ cup (90 g)",
    "ar-act-plate-dish", "ar-act-plate-surface", 'data-group-count="3"', "ar-act-plate-segment", "Follow portion guidance from your care team.",
    "pulse example · bean example", "ar-act-protein-bar",
    "Cooked pulse example, no salt · Cooked bean example",
    "ar-act-protein-track", "Eat more of", "Limit or avoid", "Food allergy information is missing."]) {
    expect(act).toContain(text);
  }
  for (const text of ["Food sources", "ar-act-food-source", "Fixture food composition reference",
    "https://example.com/food-source", "Daily nutrition targets", "Sample day", "Fixture legacy advice", "ar-act-plate-callout",
    "Treatment guidance", "Reviewed treatment guidance.", "Co-morbidity guidance", "Reviewed co-morbidity guidance.",
    "Food safety", "Reviewed food safety guidance."]) {
    expect(act).not.toContain(text);
  }
  const unresolvedAct = actSection(await renderGeneratedReportHtml({
    ...foodReport,
    reportEditorial: { ...editorial, foodGuide: { ...guide, allergyStatus: "unresolved", exclusions: ["milk"],
      limit: [{ text: "Avoid foods containing milk, as recorded in your food restrictions.", sourceId: "assessment_food_restrictions" }],
      sources: [...guide.sources, { id: "assessment_food_restrictions", title: "Recorded food restrictions" }] } },
  }, brand));
  expect(unresolvedAct).toContain("Food choices need review.");
  expect(unresolvedAct).not.toContain("Daily nutrition targets");
  expect(unresolvedAct).not.toContain("Cooked pulse example");
  expect(unresolvedAct).toContain("Avoid foods containing milk");
  expect(unresolvedAct).not.toContain("Fixture legacy advice");

  const renalSource = {
    id: "renal_food_niddk_haemodialysis", title: "NIDDK, Eating & Nutrition for Hemodialysis",
    url: "https://www.niddk.nih.gov/health-information/kidney-disease/kidney-failure/hemodialysis/eating-nutrition",
  };
  const renalNote = "Discuss fresh fish as a protein option with your renal dietitian.";
  const renalHtml = await renderGeneratedReportHtml({
    ...foodReport,
    reportEditorial: { ...editorial, foodGuide: {
      allergyStatus: "none_reported",
      plateGroups: [
        { id: "protein", label: "Protein foods", foods: ["Baked Atlantic cod"] },
        { id: "starch", label: "Grains and starches", foods: ["Cooked white rice, unsalted"] },
        { id: "vegetables", label: "Vegetables", foods: ["Boiled carrots, unsalted"] },
      ],
      proteinLadder: [{ foodId: "cod", label: "Baked Atlantic cod", servingGrams: 85, proteinGrams: 19.41, sourceId: renalSource.id }],
      eatMore: [{ text: "Discuss baked Atlantic cod with your renal dietitian.", sourceId: renalSource.id }],
      limit: [{ text: "Ask about fresh, lower-sodium alternatives to processed meats.", sourceId: renalSource.id }],
      careNotes: [{ text: renalNote, sourceId: renalSource.id }], sources: [renalSource],
    } },
  }, brand);
  const renalAct = actSection(renalHtml);
  for (const text of [renalNote, "Your plate at main meals", 'data-group-count="3"', "Protein ladder",
    "19.41 g", "Eat more of", "Limit or avoid", "lower-sodium alternatives"]) {
    expect(renalAct).toContain(text);
  }
  expect(renalHtml.slice(renalHtml.indexOf('data-report-title="E. Evidence"'))).toContain(renalSource.url);
}, 30_000);

test("the standard food card uses practical suggestions based on recorded appetite and nausea", async () => {
  const source = { id: "food-source", title: "Fixture food reference" };
  const nausea = { id: "food_safety_nci_nausea", title: "Fixture nausea guidance" };
  const foods = ["Boiled lentils, unsalted", "Cooked white rice, unsalted", "Boiled carrots, unsalted"];
  const guide: ApprovedFoodGuide = {
    allergyStatus: "unknown",
    plateGroups: [
      { id: "protein", label: "Protein", foods: [foods[0]!] },
      { id: "starch", label: "Starch", foods: [foods[1]!] },
      { id: "vegetables", label: "Vegetables", foods: [foods[2]!] },
    ],
    proteinLadder: [{ foodId: "lentils", label: foods[0]!, servingGrams: 80, proteinGrams: 7, sourceId: source.id }],
    eatMore: foods.map(food => ({ text: `You could include ${food.toLowerCase()} in a meal.`, sourceId: source.id })),
    limit: [{ text: "Limit fried foods if they make you feel sick.", sourceId: nausea.id }],
    sources: [source, nausea],
  };
  const metrics: GeneratedReport["metrics"] = [{ id: "appetite_status", label: "Appetite", value: "Reduced", source: "assessment" }];
  const makeHtml = (foodGuide: ApprovedFoodGuide, observations = metrics) => renderGeneratedReportHtml({
    ...report, metrics: observations, reportEditorial: { priorities: [], foodGuide },
  }, brand);
  const html = await makeHtml(guide);
  for (const text of [
    "Start with a few bites of boiled lentils (unsalted) when your appetite is low.",
    "Try cooked white rice (unsalted) as a plain side on days you feel sick.",
    "Add boiled carrots (unsalted) to a meal you already enjoy.",
    "Limit fried foods if they make you feel sick.",
    "Your plate at main meals", "Protein ladder", "Food allergy information is missing.",
  ]) expect(html).toContain(text);
  expect(html).not.toContain("You could include");

  const withoutSymptoms = await makeHtml({ ...guide, limit: [] }, []);
  expect(withoutSymptoms).not.toContain("when your appetite is low");
  expect(withoutSymptoms).not.toContain("on days you feel sick");

  for (const [id, expected] of [
    ["assessment_kidney_condition", "<li>Boiled lentils, unsalted</li>"],
    ["assessment_swallowing", guide.eatMore[0]!.text],
  ] as const) {
    const clinicalGuide = {
      ...guide, careNotes: [{ text: "Confirm food choices with your care team.", sourceId: id }],
      sources: [...guide.sources, { id, title: "Fixture care team guidance" }],
    };
    const clinicalHtml = await makeHtml(clinicalGuide);
    expect(clinicalHtml).toContain(expected);
    expect(clinicalHtml).toContain("Confirm food choices with your care team.");
  }
}, 30_000);

test("Act lists the selected kidney foods under Eat more of and keeps the kidney note", async () => {
  const source = { id: "kidney_food", title: "Fixture renal food examples", url: "https://example.com/renal-food" };
  const assessmentSource = { id: "assessment_kidney_condition", title: "Recorded kidney condition" };
  const limitSource = { id: "kidney_limit", title: "Fixture kidney food guidance", url: "https://example.com/renal-guidance" };
  const kidneyNote = "Ask your care team to confirm food choices and protein portions for the recorded kidney condition.";
  const foodGuide = {
    allergyStatus: "unknown" as const,
    plateGroups: [
      { id: "protein" as const, label: "Protein foods", foods: ["Stewed chicken breast"] },
      { id: "starch" as const, label: "Grains and starches", foods: ["Cooked white rice, unsalted"] },
    ],
    proteinLadder: [{ foodId: "chicken", label: "Stewed chicken breast", servingGrams: 95, proteinGrams: 27.5, sourceId: source.id }],
    eatMore: [],
    discussionExamples: [
      { text: "Would stewed chicken breast fit my protein plan?", sourceId: source.id },
      { text: "Ask your dietitian whether cooked white rice, unsalted, might suit you.", sourceId: "discussion_rice" },
    ],
    limit: [{ text: "Ask about fresh, lower-sodium alternatives to processed meats.", sourceId: limitSource.id }],
    careNotes: [{ text: kidneyNote, sourceId: assessmentSource.id }],
    sources: [source, assessmentSource, limitSource,
      { id: "discussion_rice", title: "Fixture rice reference", url: "https://example.com/renal-rice" }],
  };
  const editorial = { priorities: [], foodGuide };
  expect(approvedReportEditorialSchema.safeParse(editorial).success).toBe(true);
  expect(approvedReportEditorialSchema.safeParse({ ...editorial, foodGuide: {
    ...foodGuide, discussionExamples: [{ text: "Example without a source", sourceId: "missing" }],
  } }).success).toBe(false);
  const html = await renderGeneratedReportHtml({ ...report, reportEditorial: editorial }, brand);
  const act = html.slice(html.indexOf('data-report-title="C. Act"'), html.indexOf('data-report-title="Your plan in plain words"'));
  for (const text of [kidneyNote, "Food allergy information is missing.", "Eat more of",
    "<li>Stewed chicken breast</li>", "<li>Cooked white rice, unsalted</li>", "Limit or avoid",
    "Your plate at main meals", "Protein ladder", "Reference values for comparison."]) expect(act).toContain(text);
  for (const text of ["Food suggestions to discuss", "Would stewed chicken breast", "Ask your dietitian whether"]) expect(act).not.toContain(text);
  expect(html.slice(html.indexOf('data-report-title="E. Evidence"'))).toContain("https://example.com/renal-rice");
}, 30_000);

test("the patient handout with a swallowing restriction omits dry-food advice", async () => {
  const html = await renderGeneratedReportHtml({
    ...report,
    reportEditorial: {
      priorities: [],
      patientPlan: { habits: [], symptoms: [
        { title: "Nausea", text: "Try dry foods in small amounts.", evidenceIds: ["example"] },
        { title: "Swallowing", text: "Use the texture agreed with your care team.", evidenceIds: ["example"] },
      ] },
      foodGuide: {
        allergyStatus: "unknown", plateGroups: [], proteinLadder: [], eatMore: [], limit: [],
        careNotes: [{ text: "Confirm safe textures with your care team.", sourceId: "assessment_swallowing" }],
        sources: [{ id: "assessment_swallowing", title: "Recorded swallowing difficulty" }],
      },
    },
    narrative: { ...report.narrative, redFlagsAdvice: "Contact the treating team when symptoms worsen." },
  }, brand);
  const handout = html.slice(html.indexOf('data-report-title="Your plan in plain words"'), html.indexOf('data-report-title="D. Monitor"'));
  expect(handout).not.toContain("Try dry foods in small amounts.");
  expect(handout).toContain("Use the texture agreed with your care team.");
  expect(handout).toContain("Contact the treating team when symptoms worsen.");
}, 30_000);

test("drug, cycle and supplement citations share one list while practice markers and saved supplement text are preserved", async () => {
  const glim = "Cederholm T, et al. GLIM criteria for the diagnosis of malnutrition. Clin Nutr 2019;38:1–9.";
  const samePublication = "Cederholm T, et al. GLIM criteria for the diagnosis of malnutrition: a consensus report from the global clinical nutrition community. Clin Nutr 2019;38:1–9.";
  const reportSections = approvedReportSectionsSchema.parse({
    version: 1,
    drugClassRows: [{ ...longRows[0], referenceIds: ["drug:6", "drug:P"] }],
    references: [
      { id: "drug:13", text: "Unrelated drug reference." },
      { id: "drug:6", text: glim },
      { id: "cycle:6", text: samePublication },
      { id: "drug:P", text: "Workbook instructions. [P] marks standard dietetic practice." },
      { id: "cycle:P", text: "Standard dietetic practice, not graded by a guideline." },
    ],
    cycle: {
      days: 21, overview: "", phases: [{ label: "Pre-cycle", startDay: 15, endDay: 21 }],
      sections: [{ id: "fixture-class", title: "Fixture drug class", panels: [{ heading: "Pre-cycle", guidance: "Saved pre-cycle guidance." }] }],
      referenceIds: ["cycle:6", "cycle:P"],
    },
    otherSupplements: {
      entries: [
        { id: "b12", nutrient: "Vitamin B12", reason: "Saved reason.", action: "Saved action.", referenceIds: ["source_13", "source_1"] },
        { id: "calcium", nutrient: "Calcium", reason: " ", referenceIds: ["calcium_source"] },
        { id: "vitd", nutrient: "Vitamin D", action: "Saved action only.", referenceIds: [] },
      ],
      references: [{ id: "source_13", number: "13", text: "Saved micronutrient reference." }, { id: "source_1", number: "1", text: glim },
        { id: "calcium_source", number: "99", text: "Reference for a hidden row." }],
    },
  });
  const html = await renderGeneratedReportHtml({ ...report, reportSections, productPlans: [] }, brand);
  expect(html).toContain('data-report-title="Supplements"');
  expect(html.match(/href="#ar-ref-2">2<\/a>/g)).toHaveLength(3);
  expect(html.match(/href="#ar-practice-note">\[P\]<\/a>/g)).toHaveLength(2);
  expect(html.match(/id="ar-ref-\d+"/g)).toHaveLength(3);
  expect(html.match(/Cederholm T, et al\./g)).toHaveLength(1);
  expect(html).toContain('href="#ar-ref-3">3</a>');
  expect(html).toContain('id="ar-ref-3"><b>3.</b>Saved micronutrient reference.');
  expect(html).toContain('id="ar-practice-note"');
  expect(html).not.toContain("Workbook instructions.");
  expect(html).not.toContain("Other supplements references");
  expect(html).toContain('Vitamin B12</td><td class="ar-table-lines">Saved reason.</td><td class="ar-table-lines">Saved action.');
  expect(html).toContain('Vitamin D</td><td class="ar-table-lines">—</td><td class="ar-table-lines">Saved action only.');
  expect(html).not.toContain("Calcium</td>");
  expect(html).not.toContain("Reference for a hidden row.");
}, 30_000);

test("approved supplement table displays matched catalog images before the patient handout", async () => {
  const image = await sharp({ create: { width: 24, height: 32, channels: 4, background: "#138f94" } }).png().toBuffer();
  const reportWithProducts: GeneratedReport = {
    ...report,
    reportSections: { version: 1, drugClassRows: [], references: [] },
    productPlans: [{ id: "fixture-plan", stage: "pre_conditioning", duration: "You can start these supplements 15 days before your treatment.", durationAmount: 15, items: [
      { productName: "Product with image", quantityPerDay: 1, unit: "sachet" },
      { productName: "Product with damaged image", quantityPerDay: 2, unit: "sachet" },
    ] }],
    productCatalog: [
      { id: "alias-match", name: "Catalog name", aliases: ["Product with image"], description: "", imageDataUrl: `data:image/png;base64,${image.toString("base64")}` },
      { id: "damaged", name: "Product with damaged image", description: "", imageDataUrl: "data:image/png;base64,AAAA" },
      { id: "not-selected", name: "Unselected product", description: "", imageDataUrl: `data:image/png;base64,${image.toString("base64")}` },
    ],
  };
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(await renderGeneratedReportHtml(reportWithProducts, brand));
    await page.emulateMedia({ media: "print" });
    await page.evaluate(waitForApprovedReportMedia, undefined);
    await page.evaluate(paginateApprovedReport, undefined);
    const contents = await page.evaluate(() => {
      const activePhase = document.querySelector(".ar-product-stage[aria-current=step]");
      const productBox = activePhase?.querySelector("b");
      const box = productBox?.getBoundingClientRect();
      const arrow = activePhase?.querySelector(".ar-product-current-arrow")?.getBoundingClientRect();
      return {
        titles: [...document.querySelectorAll(".ar-page")].map(sheet => sheet.getAttribute("aria-label")),
        images: [...document.querySelectorAll<HTMLImageElement>(".ar-products-table img")].map(element => ({ alt: element.alt, width: element.naturalWidth })),
        phase: productBox?.textContent,
        phaseLabel: activePhase?.querySelector(".ar-product-current")?.textContent,
        phaseArrow: box && arrow ? { height: arrow.height, offset: arrow.x + arrow.width / 2 - (box.x + box.width / 2) } : null,
        schedule: document.querySelector(".ar-product-schedule")?.textContent,
        products: document.querySelector(".ar-products-table")?.textContent,
      };
    });
    expect(contents.images).toEqual([{ alt: "Product with image", width: 24 }]);
    expect(contents.phase).toBe("Before treatment");
    expect(contents.phaseLabel).toBe("Current phase · Before treatment");
    expect(contents.phaseArrow).not.toBeNull();
    expect(contents.phaseArrow?.height).toBeGreaterThan(0);
    expect(contents.phaseArrow?.offset).toBeCloseTo(0, 1);
    expect(contents.schedule).toContain("When to start");
    expect(contents.schedule).toContain("You can start these supplements 15 days before your treatment.");
    expect(contents.products).not.toContain("15 days before");
    expect(contents.products).toContain("Product with damaged image");
    expect(contents.products).not.toContain("Unselected product");
    const handout = contents.titles.indexOf("Your plan in plain words");
    expect(contents.titles[handout - 1]).toBe("Supplements");
    expect(contents.titles[handout + 1]).toBe("C. Monitor");
  } finally { await browser.close(); }
  const pdf = await renderGeneratedReportPdf(reportWithProducts, brand);
  expect(Buffer.from(pdf.subarray(0, 5)).toString()).toBe("%PDF-");
  const duringTreatment = reportWithProducts.productPlans![0]!;
  const durationHtml = await renderGeneratedReportHtml({
    ...reportWithProducts,
    productPlans: [{ ...duringTreatment, stage: "during_treatment", duration: "At least 90 days during treatment" }],
  }, brand);
  expect(durationHtml).toContain("<b>Course duration</b><span>At least 90 days during treatment</span>");

  const productPhaseMap = {
    commonProducts: ["Product with image"],
    phases: [
      { stage: "pre_conditioning", products: ["Product with damaged image"], duration: "15 days before treatment" },
      { stage: "during_treatment", products: ["Future phase product"], duration: "At least 90 days during treatment" },
      { stage: "post_treatment", products: ["Recovery phase product"], duration: "365 days or more after treatment" },
    ],
  } as const;
  const reportSections = approvedReportSectionsSchema.parse({ ...reportWithProducts.reportSections, productPhaseMap });
  const reportWithPhaseMap = {
    ...reportWithProducts, reportSections,
    productCatalog: reportWithProducts.productCatalog!.map(entry => entry.id === "alias-match"
      ? { ...entry, benefits: ["Approved product benefit."] } : entry),
  };
  const namedPhasesHtml = await renderGeneratedReportHtml(reportWithPhaseMap, brand);
  const productTable = namedPhasesHtml.match(/<table[^>]*ar-products-table[^>]*>[\s\S]*?<\/table>/)?.[0];
  expect(namedPhasesHtml).toContain("Future phase product");
  expect(namedPhasesHtml).toContain("Recovery phase product");
  expect(namedPhasesHtml).toContain("After treatment · Course duration: 365 days or more");
  expect(namedPhasesHtml).toContain("At least 90 days during treatment");
  expect(productTable).toContain("Approved product benefit.");
  expect(productTable).toContain("2 sachets");
  expect(productTable).not.toContain("Future phase product");
  expect(productTable).not.toContain("Recovery phase product");
}, 30_000);

test("EON phase-map exceptions hide only the affected marker and keep display names out of prescriptions", async () => {
  const phases = [
    { stage: "pre_conditioning", products: ["Es Fortitude Nourish"] },
    { stage: "during_treatment", products: ["Es Fortitude Protect"] },
    { stage: "post_treatment", products: ["Es Fortitude Recover"] },
  ] as const;
  const cases = [
    { stage: "pre_conditioning", label: "Es Fortitude Nourish", exception: "pre_conditioning" },
    { stage: "during_treatment", label: "Es Fortitude Protect", exception: "during_treatment" },
    { stage: "during_treatment", label: "Es Fortitude Protect", exception: "pre_conditioning" },
  ] as const;
  for (const { stage, label, exception } of cases) {
    const productPhaseMap = { commonProducts: ["Es-Invigour"], phases: phases.map(phase => ({
      ...phase, ...(phase.stage === exception ? { hideCurrentMarker: true } : {}),
    })) };
    const reportWithException: GeneratedReport = {
      ...report,
      reportSections: approvedReportSectionsSchema.parse({ ...report.reportSections, productPhaseMap }),
      productPlans: [{ id: "test-plan", stage, duration: "Scheduled course", items: [
        { productName: "Es-Invigour", quantityPerDay: 2, unit: "sachet", timesPerDay: 2 },
        ...(stage !== exception ? [{ productName: label, quantityPerDay: 1, unit: "sachet" }] : []),
      ] }],
    };
    const html = await renderGeneratedReportHtml(reportWithException, brand);
    const map = html.match(/<div[^>]*ar-product-phase[^>]*>[\s\S]*?<\/div>/)?.[0];
    const table = html.match(/<table[^>]*ar-products-table[^>]*>[\s\S]*?<\/table>/)?.[0];
    expect(map).toContain(`<b>${label}</b>`);
    expect(map).toContain("</ol>");
    expect(map).not.toContain("Scheduled course");
    expect(html).toContain('<b>Plan notes</b><span>Scheduled course</span>');
    expect(table).toContain("Es-Invigour");
    expect(table).toContain("2 sachets");
    expect(table).toContain("2 times per day");
    if (stage === exception) {
      expect(map).not.toContain("ar-product-current");
      expect(map).not.toContain('aria-current="step"');
      expect(table).not.toContain(label);
    } else {
      expect(map).toContain('aria-current="step"');
      expect(map).toContain("Current phase · During treatment");
      expect(table).toContain(label);
      expect(table).not.toContain("Es Fortitude Nourish");
    }
    const pdf = await renderGeneratedReportPdf(reportWithException, brand);
    expect(Buffer.from(pdf.subarray(0, 5)).toString()).toBe("%PDF-");
  }
}, 30_000);

test("surgery maps render supplement names and the current-phase arrow independently", async () => {
  const phases = [
    { stage: "pre_conditioning", products: ["Es Fortitude Nourish"] },
    { stage: "during_treatment", products: ["Es Fortitude Protect"] },
    { stage: "post_treatment", products: ["Es Fortitude Recover"] },
  ];
  const cases = [
    { display: {}, tile: "", arrow: false, productName: "Es-Invigour", unit: "sachet" },
    { display: { surgicalProduct: "Liss WH" }, tile: "Liss WH", arrow: true, productName: "Liss WH", unit: "level scoop" },
    { display: { surgicalProducts: ["Liss WH", "Display-only supplement"], showSurgicalMarker: false },
      tile: "Liss WH · Display-only supplement", arrow: false, productName: "Liss WH", unit: "level scoop" },
    { display: { surgicalProducts: [], showSurgicalMarker: false },
      tile: "", arrow: false, productName: "Es-Invigour", unit: "sachet" },
    { display: { surgicalProducts: [], showSurgicalMarker: true },
      tile: "Surgery and recovery", arrow: true, productName: "Liss WH", unit: "level scoop" },
  ];
  for (const { display, tile, arrow, productName, unit } of cases) {
    const surgeryReport: GeneratedReport = {
      ...report,
      reportSections: approvedReportSectionsSchema.parse({ ...report.reportSections, productPhaseMap: {
        commonProducts: ["Es-Invigour"], phases, ...display,
      } }),
      productPlans: [{ id: "surgical-plan", stage: "surgical", duration: "30 days after surgery (through 2026-12-31)", items: [
        { productName, quantityPerDay: 2, unit },
      ] }],
    };
    const html = await renderGeneratedReportHtml(surgeryReport, brand);
    const map = html.match(/<div[^>]*ar-product-phase[^>]*>[\s\S]*?<\/div>/)?.[0];
    const table = html.match(/<table[^>]*ar-products-table[^>]*>[\s\S]*?<\/table>/)?.[0];
    expect(map?.match(/<li[^>]*><b>([^<]+)<\/b>/g)?.map(item => item.match(/<b>([^<]+)<\/b>/)?.[1])).toEqual([
      "Es Fortitude Nourish", "Es Fortitude Protect", "Es Fortitude Recover", ...(tile ? [tile] : []),
    ]);
    if (arrow) {
      expect(map).toContain(`ar-product-stage-surgical" aria-current="step"><b>${tile}</b>`);
      expect(map).toContain("Current phase · Surgery and recovery");
    } else {
      expect(map).not.toContain('aria-current="step"');
      expect(map).not.toContain("ar-product-current-arrow");
    }
    expect(html).toContain('<b>Course dates</b><span>30 days after surgery (through 2026-12-31)</span>');
    expect(table).toContain(productName);
    expect(table).toContain(`2 ${unit}s`);
    expect(table).not.toContain("Es Fortitude Recover");
    expect(table).not.toContain("Display-only supplement");
    if (productName === "Es-Invigour") expect(table).not.toContain("Liss WH");
  }
});

test("At a Glance continues a priority taller than one page without losing its rationale, actions or owner", async () => {
  const why = "Complete reason with attached qualifiers. ".repeat(180).trim();
  const firstAction = "Review this care action and its original conditions. ".repeat(204).trim();
  const secondAction = "Keep this distinct instruction under the oncologist.";
  const priority = { title: "Long matched priority", why, action: `DIETITIAN: ${firstAction}\nONCOLOGIST: ${secondAction}`, evidenceIds: ["possible:toxicity:fixture"] };
  const other = { title: "Ordinary matched priority", why: "Ordinary reason.", action: "DIETITIAN: Ordinary action.", evidenceIds: ["possible:toxicity:other"] };
  const browser = await chromium.launch({ executablePath: process.env.REPORT_CHROMIUM_PATH || "/usr/bin/chromium", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    for (const priorities of [[priority], [other, priority, other]]) {
      const reportEditorial = approvedReportEditorialSchema.parse({ priorities });
      const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
      try {
        await page.emulateMedia({ media: "print" });
        await page.setContent(await renderGeneratedReportHtml({ ...report,
          reportSections: { ...report.reportSections!, drugClassRows: [] }, reportEditorial }, brand));
        await page.evaluate(waitForApprovedReportMedia, undefined);
        await page.evaluate(paginateApprovedReport, undefined);
        const glance = page.locator('[data-report-title="At a Glance"]');
        const details = glance.locator(".ar-priority-detail");
        expect(await details.count()).toBeGreaterThan(1);
        expect(await details.locator("h3").allTextContents()).toEqual(Array(await details.count()).fill(
          `${priorities.length === 1 ? 1 : 2} · Long matched priority`));
        const parts = await details.locator(".ar-priority-detail-part").evaluateAll(elements =>
          elements.map(element => ({ owner: element.querySelector(".ar-chip")?.textContent ?? null,
            content: element.querySelector(".ar-priority-detail-text")!.textContent })));
        expect(parts.filter(part => part.owner === null).map(part => part.content).join("")).toBe(why);
        expect(parts.filter(part => part.owner === "Dietitian").map(part => part.content).join("").trim()).toBe(firstAction);
        expect(parts.filter(part => part.owner === "Oncologist").map(part => part.content).join("").trim()).toBe(secondAction);
        expect(await glance.getByText("Ordinary action.", { exact: false }).count()).toBe(priorities.length - 1);
        expect(await glance.locator(".ar-page-body").evaluateAll(bodies =>
          bodies.every(body => body.scrollHeight <= body.clientHeight + 1))).toBe(true);
        expect(Buffer.from((await page.pdf({ preferCSSPageSize: true })).subarray(0, 5)).toString()).toBe("%PDF-");
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
}, 30_000);
