import { Fragment, type ReactNode } from "react";
import { reportFaceScanAdditionalMetricGroups, type ApprovedReportSections, type GeneratedReport } from "@niq/application-contracts";
import { Activity, BicepsFlexed, ChartNoAxesCombined, HeartPulse, ScanFace, Shield, type LucideIcon } from "lucide-react";
import { ApprovedReportFoodGuide } from "./ApprovedReportFoodGuide";
import { ApprovedReportTreatmentCheckRows } from "./ApprovedReportTreatmentChecks";
import { ReportIcon, sectionArt, type ApprovedIllustration } from "./approved-report-art";
import { CachexiaContinuum, PhaseTimeline, ScoreGauge, WeightTrajectory, type CycleChartRow } from "./approved-report-charts";
import { approvedReportBibliography, supplementCitationId, type ReportBibliography } from "./approved-report-references";
import { compatibleRuleFoodExamples } from "./approved-report-diet";
import { metricText, productBenefits, reportAge, reportDate, reportProductCatalogEntry, weightChange } from "./generated-report-format";
import { formatGenderAnswer } from "./formatGenderAnswer";
import { kgToPounds } from "./measurement-units";
import "./approved-report.css";

type ReportMetric = GeneratedReport["metrics"][number];
type SectionArt = keyof typeof sectionArt;
type Target = NonNullable<ApprovedReportSections["nutritionTargets"]>;
type OtherSupplements = NonNullable<ApprovedReportSections["otherSupplements"]>;

const artworkRoot = "/approved-report-images";
const numberText = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const numberRange = ({ min, max }: { min: number; max: number }) => min === max
  ? numberText.format(min)
  : `${numberText.format(min)}–${numberText.format(max)}`;

const sectionNames: Record<SectionArt, string> = {
  assess: "Assess",
  anticipate: "Anticipate",
  act: "Act",
  monitor: "Monitor",
  evidence: "Evidence",
};

function assessedMetric(report: GeneratedReport, id: string) {
  return report.metrics.find(item => item.source === "assessment" && item.id === id);
}

function clinicalFact(report: GeneratedReport, label: string) {
  return report.clinicalFacts?.find(fact => fact.label.toLowerCase() === label.toLowerCase())?.value;
}

function reportFoodExamples(report: GeneratedReport) {
  const diet = clinicalFact(report, "Diet Preference");
  const guide = report.reportEditorial?.foodGuide;
  return (text: string) => compatibleRuleFoodExamples(text, diet, guide?.exclusions, guide?.allergyStatus === "unresolved");
}

function sentenceList(value: string | undefined) {
  return (value ?? "").split(/\r?\n/).map(line => line.trim().replace(/^[-*•]\s+/, "")).filter(Boolean);
}

function Narrative({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith("**") && part.endsWith("**")
    ? <strong key={index}>{part.slice(2, -2)}</strong> : <Fragment key={index}>{part}</Fragment>)}</>;
}

function Panel({ title, text, icon, tone }: { title: string; text: string | undefined; icon: ApprovedIllustration; tone?: "food" | "caution" }) {
  const lines = sentenceList(text);
  if (!lines.length) return null;
  return <section className={`ar-card ar-panel ar-flow-block${tone ? ` ar-panel-${tone}` : ""}`}>
    <h3 className="ar-card-head"><ReportIcon name={icon}/>{title}</h3>
    <ul>{lines.map((line, i) => <li key={i}><Narrative text={line}/></li>)}</ul>
  </section>;
}

function Cover({ report, organizationName }: { report: GeneratedReport; organizationName: string }) {
  const assessedOn = report.assessment.completedAt;
  const hospital = organizationName.trim();
  const facility = report.assessment.facilityName?.trim();
  const source = [hospital, facility?.toLowerCase() === hospital.toLowerCase() ? undefined : facility]
    .filter(Boolean).join(", ");
  return <section className="ar-page ar-cover" aria-label="Report cover">
    <div className="ar-cover-marks">
      <img className="ar-cover-primary-logo" src="/nutra-iq-logo.png" alt="Nutra-IQ, the assessment protocol"/>
      <span className="ar-cover-mark-divider" aria-hidden="true"/>
      <div className="ar-cover-partner">
        <img src="/eioms-logo.png" alt="EIOMS, Esperer Institute of Oncology and Metabolic Sciences"/>
        <span>Knowledge Partner</span>
      </div>
    </div>
    <div className="ar-cover-title">
      <h1>Nutritional<br/><span>Assessment Report</span></h1>
      <p>Nutra-IQ is a proprietary nutrition protocol that helps prevent malnutrition in people with cancer.</p>
    </div>
    <img className="ar-cover-dna" src={`${artworkRoot}/dna.svg`} alt=""/>
    <div className="ar-cover-details">
      <p><strong>{report.patient.displayName}</strong> · {report.assessment.reference} · {report.patient.reference}</p>
      {(source || assessedOn) && <p>{[source && `Issued by ${source}`, assessedOn && `Assessed on ${reportDate(assessedOn, report.assessment.facilityTimezone)}`].filter(Boolean).join(" · ")}</p>}
    </div>
  </section>;
}

function ReportPage({ title, index, report, children }: {
  title: string; index: number; report: GeneratedReport; children: ReactNode;
}) {
  return <section className={title === "A. Assess" ? "ar-page ar-assess-page" : "ar-page"} aria-label={title} data-report-title={title}>
    <div className="ar-page-body">{children}</div>
    <footer className="ar-foot"><span>{report.patient.displayName} · {report.assessment.reference}</span><span className="ar-foot-number">{index}</span></footer>
  </section>;
}

function SectionBanner({ section, title, subtitle, compact }: { section: SectionArt; title: string; subtitle?: string; compact?: boolean }) {
  return <div className="ar-section-banner">
    <h2 className="ar-sr-only">{title}</h2>
    <svg aria-hidden="true" className="ar-chart" viewBox={`0 0 515 ${compact ? 62 : 112}`}>
      {compact ? <>
        <svg x="408" width="107" height="62" viewBox="330 0 195 112">{sectionArt[section]}</svg>
        <rect y="38" width="38" height="4.5" rx="2" fill="#d79a2b"/>
      </> : sectionArt[section]}
      <text x="0" y={compact ? 33 : 52} fontSize={compact ? 31 : 36} fontWeight="800" fill="#0f2a33">{title}</text>
      {subtitle && <text x="0" y={compact ? 57 : 84} fontSize="9.4" fill="#46606a">{subtitle}</text>}
    </svg>
  </div>;
}

function Fact({ label, value, icon, children }: { label: string; value: string | undefined; icon: ApprovedIllustration; children?: ReactNode }) {
  if (!value) return null;
  return <div className="ar-fact">
    <ReportIcon name={icon}/>
    <div><span className="ar-fact-label">{label}</span><span className="ar-fact-value">{value}</span>{children}</div>
  </div>;
}

function Tile({ label, value, note, icon: Icon, tone }: { label: string; value: string; note?: string; icon: ApprovedIllustration | LucideIcon; tone?: string }) {
  return <div className="ar-tile">
    <div className="ar-tile-top">{typeof Icon === "string" ? <ReportIcon name={Icon}/> :
      <span className="ar-vital-icon" aria-hidden="true"><Icon size="11pt"/></span>}
      <span className="ar-tile-label">{label}</span></div>
    <div className={`ar-tile-value${value.length > 13 ? " ar-tile-value-wide" : value.length > 10 ? " ar-tile-value-range" : ""}`}>{value}</div>
    {note && <div className={`ar-tile-note${tone ? ` ${tone}` : ""}`}>{note}</div>}
  </div>;
}

const unitsByTarget = { energy: "kcal", protein: "g", fluid: "mL" } as const;
function TargetTile({ targets, name, summarize }: { targets: Target; name: keyof typeof unitsByTarget; summarize?: boolean }) {
  const value = targets[name];
  if (!value) return null;
  const unit = unitsByTarget[name];
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  const note = summarize && name === "energy"
    ? `kcal · ${numberRange(value.perKg)} per kg`
    : `${numberRange(value.perKg)} ${unit}/kg/day`;
  return <Tile label={summarize ? `${label} target / day` : label} icon={name}
    value={summarize && name === "energy" ? numberRange(value.perDay) : `${numberRange(value.perDay)} ${unit}`}
    note={note}/>;
}

function weightTile(report: GeneratedReport) {
  const weight = assessedMetric(report, "current_weight_kg");
  if (!weight) return null;
  const latest = weightChange(report);
  const unit = report.weightDisplayUnit === "lb" ? "lb" : "kg";
  const mass = (kg: number) => unit === "lb" ? kgToPounds(kg) : kg;
  const change = latest ? mass(latest.last.kg - latest.first.kg) : null;
  const delta = latest ? Math.abs(latest.percentage) : null;
  const direction = change === null || change === 0 ? "" : change < 0 ? "−" : "+";
  const note = change !== null && delta !== null
    ? `${direction}${numberText.format(Math.abs(change))} ${unit} · ${direction}${numberText.format(delta)}%${latest?.first.date ? "" : " / 1 mo"}`
    : undefined;
  const numeric = Number(weight.value);
  const value = Number.isFinite(numeric) ? `${numberText.format(mass(numeric))} ${unit}` : metricText(weight);
  return <Tile label={latest?.first.date === null ? "Weight · 1-month change" : "Weight"} icon="weight" value={value} note={note}
    tone={change === null || change === 0 ? undefined : change < 0 ? "ar-negative" : "ar-positive"}/>;
}

function priorityIcon(title: string): ApprovedIllustration {
  if (/\b(?:fever|temperature|chills)\b/i.test(title)) return "warning";
  if (/\bswallow|dysphagia/i.test(title)) return "swallow";
  if (/\b(?:cardia\w*|heart|palpitations?|fluid and sodium)\b/i.test(title)) return "priorityHeart";
  if (/\b(?:fluid\w*|hydrat\w*|urine)\b/i.test(title)) return "fluid";
  if (/\b(?:muscle|cachexia)\b/i.test(title)) return "muscle";
  if (/\bweight\b/i.test(title)) return "weight";
  if (/\b(?:nausea|vomit\w*)\b/i.test(title)) return "careNausea";
  if (/\b(?:sore mouth|mouth soreness|mucositis)\b/i.test(title)) return "careMouth";
  if (/\b(?:diarrh\w*|stools?|bowel)\b/i.test(title)) return "careDigestion";
  if (/\btaste\b/i.test(title)) return "careTaste";
  if (/\bbloat\w*\b/i.test(title)) return "careBloat";
  if (/\bdiet|vegetarian/i.test(title)) return "diet";
  return "diagnosis";
}

function OwnerChip({ owner }: { owner: string }) {
  const tone = /patient|caregiver/i.test(owner) ? " ar-chip-violet" : /dietitian/i.test(owner) ? " ar-chip-green" : "";
  return <span className={`ar-chip${tone}`}>{owner}</span>;
}

const ruleOwnerLine = /^(oncologist|dietitian|clinician|nurse|cardiologist|nephrologist|patient(?: or caregiver)?|caregiver)\s*:\s*(\S.*)$/iu;

function RulePriorityActions({ action }: { action: string }) {
  return <div className="ar-rule-owner ar-rule-priority-text">
    {action.split(/\r?\n/u).map((line, index) => {
      const matched = ruleOwnerLine.exec(line.trimStart());
      if (!matched) return <div key={index}>{line.trim() ? line : null}</div>;
      const [, role, text] = matched;
      const owner = role!.charAt(0).toUpperCase() + role!.slice(1).toLowerCase();
      return <div key={index}><OwnerChip owner={owner}/>{" "}{text}</div>;
    })}
  </div>;
}

function AtAGlance({ report, completion }: { report: GeneratedReport; completion: number | null }) {
  const age = reportAge(report.patient.dateOfBirth, report.assessment.completedAt);
  const diet = clinicalFact(report, "Diet Preference");
  const bmi = assessedMetric(report, "bmi");
  const bodyFat = report.metrics.find(item => item.source === "face_scan" && item.id === "body_fat");
  const planned = clinicalFact(report, "Planned treatment");
  const treatment = planned || clinicalFact(report, "Current treatment");
  const currentCycle = !planned && clinicalFact(report, "Current cycle");
  const diagnosis = [clinicalFact(report, "Diagnosis"), clinicalFact(report, "Disease stage")].filter(Boolean).join(" · ");
  const metastasisSite = clinicalFact(report, "Metastasis site");
  const conditions = clinicalFact(report, "Other conditions");
  const targets = report.reportSections?.nutritionTargets;
  const filterFood = reportFoodExamples(report);
  const priorities = (report.reportEditorial?.priorities ?? []).flatMap(priority => {
    const action = filterFood(priority.action);
    return action.trim() ? [{ ...priority, action }] : [];
  });
  const priorityHeading = report.reportSections?.cycle && !planned ? [
    "What matters this cycle",
    "The one thing that matters this cycle",
    "The two things that matter this cycle",
    "The three things that matter this cycle",
    "The four things that matter this cycle",
    "The five things that matter this cycle",
  ][priorities.length] ?? "What matters this cycle" : "Priorities for this assessment";
  const rulePriorities = priorities.length > 0 && priorities.every(row => !row.owner);
  return <>
    <h2 className="ar-h1">{report.reportEditorial?.headline || report.classification.label}</h2>
    <div className="ar-two ar-glance-main">
      <div>
        <div className="ar-patient-name">{report.patient.displayName}</div>
        <div className="ar-patient-label">{[age !== null ? `${age} y` : "", formatGenderAnswer(report.patient.gender), diet].filter(Boolean).join(" · ")}</div>
        <Fact label="Diagnosis" value={diagnosis} icon="diagnosis">
          {metastasisSite && <span className="ar-fact-value">Metastasis site: {metastasisSite}</span>}
        </Fact>
        <Fact label={planned ? "Planned treatment" : "Treatment"} value={treatment} icon="therapy">
          {currentCycle && <span className="ar-fact-value">Current cycle: {currentCycle}</span>}
        </Fact>
        <Fact label="Co-morbidity" value={conditions} icon="comorbidity"/>
      </div>
      <ScoreGauge report={report}/>
    </div>
    <div className="ar-tiles ar-glance-tiles">
      {weightTile(report)}
      {bmi && <Tile label={bodyFat ? "BMI · body fat" : "BMI"} icon="bmi" value={bmi.value}
        note={bodyFat ? `Body fat estimate ${metricText(bodyFat)}` : undefined} tone="ar-amber"/>}
      {targets && <><TargetTile targets={targets} name="energy" summarize/><TargetTile targets={targets} name="protein" summarize/></>}
    </div>
    {!!priorities.length && <div className="ar-flow-block">
      <h3 className="ar-h2">{priorityHeading}</h3>
      <table className={`ar-table ar-priority-table ar-first-col${rulePriorities ? " ar-rule-priority-table" : ""}`}>
        <colgroup><col style={{ width: "6.2%" }}/><col style={{ width: rulePriorities ? "20%" : "21.7%" }}/><col style={{ width: rulePriorities ? "30%" : "47.8%" }}/><col/></colgroup>
        <thead><tr><th aria-hidden="true"/><th>{rulePriorities ? "Possible effect" : "Priority"}</th><th>Why it matters for this patient</th><th>Action owner</th></tr></thead>
        <tbody>{priorities.map(({ title, why, action, owner }, index) => <tr key={index}>
          <td><ReportIcon name={priorityIcon(title)}/></td>
          <td><b className="ar-value">{index + 1} · {title}</b></td>
          <td>{owner ? <Narrative text={why}/> : <span className="ar-rule-priority-text">{why}</span>}</td>
          <td className="ar-owner">{owner ? <>
            <OwnerChip owner={owner}/>
            <p><Narrative text={action}/></p>
          </> : <RulePriorityActions action={action}/>}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    <div className="ar-glance-bottom">
      {completion !== null && <p className="ar-small">Based on an assessment {completion}% complete.</p>}
      {!!report.missingReportInputs?.length && <p className="ar-small"><b>Missing inputs</b> · {report.missingReportInputs.join(", ")}.</p>}
    </div>
  </>;
}

const vitalScoreIcons = [
  { id: "vital_iq_points", icon: ScanFace },
  { id: "wellness_score", icon: HeartPulse },
  { id: "health_risk_score", icon: Shield },
];
const vitalGroupIcons = { circulation: HeartPulse, fitness: BicepsFlexed, other: ChartNoAxesCombined };

function VitalIq({ report }: { report: GeneratedReport }) {
  const faceMetrics = report.metrics.filter(metric => metric.source === "face_scan" && metric.id !== "hba1c");
  const get = (id: string) => faceMetrics.find(metric => metric.id === id);
  const scores = vitalScoreIcons.flatMap(({ id, icon }) => {
    const metric = get(id);
    return metric ? [{ metric, icon }] : [];
  });
  const measurements = faceMetrics.filter(item => !vitalScoreIcons.some(score => score.id === item.id));
  const groups = [
    { id: "scoring", title: "NIQ scoring breakdown", icon: ScanFace, ids: ["wellness_points", "stress_points"] },
    { id: "capture", title: "Capture inputs", icon: ScanFace, ids: ["scan_age_years", "scan_gender", "scan_height_cm", "scan_weight_kg", "scan_posture"] },
    ...reportFaceScanAdditionalMetricGroups.map(group => ({
      id: group.id,
      title: group.title,
      icon: vitalGroupIcons[group.id],
      ids: [
        ...group.metrics.map(metric => metric.id),
        ...(group.id === "other" ? ["physiological_score", "mental_wellbeing_score", "stress_band"] : []),
      ],
    })),
  ].map(group => ({ ...group, rows: group.ids.map(get).filter((metric): metric is ReportMetric => Boolean(metric)) }))
    .filter(group => group.rows.length > 0);
  const additionalIds = new Set(groups.flatMap(group => group.rows.map(metric => metric.id)));
  const primary = measurements.filter(metric => !additionalIds.has(metric.id));
  const groupsById = new Map(groups.map(group => [group.id, group]));
  if (primary.length) groupsById.set("primary", { id: "primary", title: "Recorded measurements", icon: Activity, ids: [], rows: primary });
  const columns = [
    ["primary", "circulation", "scoring"],
    ["fitness", "other", "capture"],
  ].map(ids => ids.flatMap(id => {
    const group = groupsById.get(id);
    return group ? [group] : [];
  })).filter(column => column.length);
  const recordedDate = faceMetrics.find(metric => metric.measuredAt)?.measuredAt;
  return <>
    <h2 className="ar-h1">Vital IQ</h2>
    {faceMetrics.length ? <>
      {recordedDate && <p className="ar-lead">Measurements recorded {reportDate(recordedDate, report.assessment.facilityTimezone)}.</p>}
      {!!scores.length && <div className="ar-tiles ar-flow-block">{scores.map(({ metric, icon }) => <Tile key={metric.id}
        label={metric.label} value={metricText(metric)} icon={icon}/>)}</div>}
      {!!columns.length && <div className="ar-vital-details" data-ar-grid>
        {columns.map(column => <div className="ar-vital-column" key={column[0]!.id} data-ar-grid>
          {column.map(({ id, title, rows, icon: Icon }) => <section key={id} className="ar-vital-group">
            <h3 className="ar-h2"><Icon size="10pt" aria-hidden="true"/>{title}</h3>
            <table className="ar-table" aria-label={title}><thead><tr><th>Measure</th><th>Recorded value</th></tr></thead><tbody>
              {rows.map(metric => <tr key={metric.id}>
                <td className="ar-value">{metric.label}</td>
                <td><b className={metric.outsideReferenceRange ? "ar-negative" : undefined}>{metricText(metric)}</b>
                  {metric.outsideReferenceRange && metric.referenceRange && <span className="ar-cell-detail">Reference {metric.referenceRange}</span>}</td>
              </tr>)}
            </tbody></table>
          </section>)}
        </div>)}
      </div>}
    </> : <p className="ar-vital-unavailable">No Vital IQ measurements were recorded for this assessment.</p>}
  </>;
}

const glimLabels = { not_low_bmi: "BMI criterion not met", moderate_low_bmi: "Moderately low BMI", severe_low_bmi: "Severely low BMI" } as const;
const glimCriterionLabels = { met: "Met", likely: "Likely", normal: "Normal", not_recorded: "Not Recorded" } as const;
function glimCriterionResult(status: keyof typeof glimCriterionLabels) {
  return { result: glimCriterionLabels[status], tone: status === "not_recorded" ? " ar-chip-violet" : status === "normal" ? " ar-chip-green" : "" };
}
const assessNutritionTargetsAnchor = "ar-assess-nutrition-targets";
function AssessmentSection({ report, title }: { report: GeneratedReport; title: string }) {
  const { cachexia, glimBmi, glimCriteria, nutritionTargets } = report.reportSections ?? {};
  const interpretation = report.narrative.keyFindings;
  const sixMonthWeight = assessedMetric(report, "weight_six_months_kg");
  const hasSixMonthWeight = Boolean(sixMonthWeight || cachexia || glimBmi);
  const bmi = glimBmi ? numberText.format(glimBmi.bmi) : assessedMetric(report, "bmi")?.value;
  const symptoms = clinicalFact(report, "Reported symptoms");
  const disease = [clinicalFact(report, "Diagnosis"), clinicalFact(report, "Disease stage")].filter(Boolean).join(" · ");
  const glimRows = [
    { label: "Six-month weight", finding: sixMonthWeight ? metricText(sixMonthWeight) : "—",
      result: hasSixMonthWeight ? "Recorded" : "Not Recorded", tone: hasSixMonthWeight ? "" : " ar-chip-violet" },
    { label: "Low BMI", finding: bmi ? `${bmi} kg/m²` : "—", result: glimBmi ? glimLabels[glimBmi.band] : "Not assessed",
      tone: glimBmi?.band === "not_low_bmi" ? " ar-chip-green" : glimBmi ? "" : " ar-chip-violet" },
    ...glimCriteria ? [
      { label: "Reduced muscle mass", finding: glimCriteria.muscleMass === "met" ? "Muscle loss recorded" : "—",
        ...glimCriterionResult(glimCriteria.muscleMass) },
      { label: "Reduced intake / assimilation", finding: assessedMetric(report, "appetite_status")?.value || "—",
        ...glimCriterionResult(glimCriteria.foodIntake) },
      { label: "Inflammation / disease burden", finding: disease || "—", ...glimCriterionResult(glimCriteria.inflammation) },
    ] : [
      { label: "Reduced muscle mass", finding: "—", result: "Not assessed", tone: " ar-chip-violet" },
      { label: "Reduced intake / assimilation", finding: symptoms || "—", result: symptoms ? null : "Not assessed", tone: " ar-chip-violet" },
      { label: "Inflammation / disease burden", finding: disease || "—", result: disease ? null : "Not assessed", tone: " ar-chip-violet" },
    ],
  ];
  const observations = [
    { label: "Nutritional status", value: report.nutritionalStatus },
    { label: "Co-morbidities", value: clinicalFact(report, "Other conditions") },
  ].filter(observation => observation.value);
  return <>
    <SectionBanner section="assess" title={title} subtitle="Nutrition screening · weight and nutrition targets" compact/>
    <h2 className="ar-h1">Nutrition diagnosis &amp; cachexia staging</h2>
    <div>
      <h3 className="ar-h2">Cachexia continuum</h3>
      {cachexia ? <CachexiaContinuum scale={cachexia}/> : <p className="ar-assessment-gap">
        {hasSixMonthWeight
          ? "A cachexia result is unavailable for this assessment."
          : <><b>Six-month weight was not recorded.</b> The GLIM BMI check and cachexia staging require this weight.</>}
      </p>}
    </div>
    <div className="ar-two ar-flow-block">
      <div>
        {hasSixMonthWeight && <>
          <h3 className="ar-h2">GLIM criteria check</h3>
          <table className="ar-table ar-assessment-table" aria-label="GLIM criteria check">
            <thead><tr><th scope="col">Criterion</th><th scope="col">Recorded finding</th><th scope="col">Result</th></tr></thead>
            <tbody>
              {glimRows.map(({ label, finding, result, tone }) => <tr key={label}>
                <td className="ar-value">{label}</td><td>{finding}</td><td>{result && <span className={`ar-chip${tone}`}>{result}</span>}</td>
              </tr>)}
            </tbody>
          </table>
          <p className="ar-small ar-assessment-note">{glimBmi && !glimCriteria ? "Only the BMI criterion is evaluated here. " : ""}A full GLIM diagnosis requires clinical assessment.</p>
        </>}
        {observations.map(({ label, value }) => <p className="ar-small ar-assessment-note" key={label}><b>{label}</b> · {value}</p>)}
      </div>
      {(report.reportSections?.weightProjection || report.weightHistory.length >= 2 || assessedMetric(report, "previous_weight_kg") || assessedMetric(report, "weight_six_months_kg")) && <div>
        <h3 className="ar-h2">{report.reportSections?.weightProjection ? "Weight trajectory & projection" : "Weight trajectory"}</h3>
        <WeightTrajectory report={report}/>
      </div>}
    </div>
    {nutritionTargets && <div className="ar-flow-block" id={nutritionTargets.energy ? assessNutritionTargetsAnchor : undefined}>
      {(nutritionTargets.energy || nutritionTargets.protein || nutritionTargets.fluid) && <>
        <div className="ar-tiles"><TargetTile targets={nutritionTargets} name="energy"/><TargetTile targets={nutritionTargets} name="protein"/><TargetTile targets={nutritionTargets} name="fluid"/></div>
        <p className="ar-small ar-cycle-note">Calculation uses {numberText.format(nutritionTargets.weightKg)} kg {nutritionTargets.weightBasis} body weight.</p>
      </>}
      {nutritionTargets.notes.map((note, index) => <p className="ar-small ar-cycle-note" key={index}>{note}</p>)}
    </div>}
    {(interpretation || report.nutritionalStatus) && <div className="ar-callout ar-flow-block">
      <ReportIcon name="interpretation"/>
      <div><h3 className="ar-callout-title">Nutritional interpretation</h3><p><Narrative text={interpretation || report.nutritionalStatus || ""}/></p></div>
    </div>}
  </>;
}

function Citations({ ids, refs, empty = null }: { ids: string[]; refs: ReportBibliography; empty?: string | null }) {
  const found = new Set(ids.map(id => refs.citationsBySource.get(id)));
  const markers: Array<number | "P"> = [...found].filter((marker): marker is number => typeof marker === "number")
    .sort((left, right) => left - right);
  if (found.has("P")) markers.push("P");
  return markers.length ? <span className="ar-cite">{markers.map((marker, index) => <Fragment key={marker}>
    {index > 0 && ", "}<a href={marker === "P" ? "#ar-practice-note" : `#ar-ref-${marker}`}>{marker === "P" ? "[P]" : marker}</a>
  </Fragment>)}</span> : empty;
}

const preCycleGuideAnchor = "ar-cycle-pre-cycle";
const rowsPerCycleChart = 8;
const phaseIcons: Partial<Record<string, ApprovedIllustration>> = {
  "Pre-cycle": "cyclePreparation",
  "Hot zone": "cycleHotZone",
  Nadir: "cycleNadir",
};
function ImmunotherapyCoverageNote() {
  return <p className="ar-small ar-reckoner-coverage"><b>Immunotherapy</b> · No guidance matched. Confirm the drug class with the oncology team.</p>;
}

function preCycleCardHeading(panels: readonly { heading: string }[]) {
  const days = panels.map(panel => /\bD[-−–](\d{1,2})\s+to\s+D0\b/iu.exec(panel.heading)?.[1]);
  const [firstDay] = days;
  return firstDay && days.every(day => day === firstDay)
    ? `Pre-cycle · Before dosing (D−${firstDay} to D0)`
    : "Pre-cycle · Before dosing";
}

function cycleGuidanceText(guidance: string, cumulative = false) {
  const watchLabel = /^\s*toxicities[ \t]*\/[ \t]*watch(?:[ \t]*(?::|\r?\n|$)|[ \t]+(?=cumulative\b))\s*/iu.exec(guidance);
  const label = watchLabel ?? /^\s*toxicities[ \t]*(?::|\r?\n|$)\s*/iu.exec(guidance);
  if (!label) return guidance;
  const wording = guidance.slice(label[0].length);
  // The cumulative row already carries the across-cycle context of this source label.
  return cumulative && watchLabel
    ? wording.replace(/^cumulative\s+(\p{L})/iu, (_, first: string) => first.toUpperCase())
    : wording;
}

function anticipateCycleContent(report: GeneratedReport) {
  const cycle = report.reportSections?.cycle;
  if (!cycle) return undefined;
  const filterFood = reportFoodExamples(report);
  const cumulativeHeading = /^Late \/ cumulative\b/iu;
  const isCumulative = (heading: string) => cumulativeHeading.test(heading);
  const checkpointTimingSentence = /Immune-related effects (?:of checkpoint inhibitors )?can occur at any time[^.]*\.?/iu;
  const checkpointTiming = cycle.overview.match(checkpointTimingSentence)?.[0];
  const overview = cycle.overview.replace(checkpointTimingSentence, "").trim();
  const sections = cycle.sections.map(section => ({
    ...section, panels: section.panels.flatMap(panel => {
      const guidance = cycleGuidanceText(filterFood(panel.guidance), isCumulative(panel.heading)).trim();
      return guidance ? [{ ...panel, guidance }] : [];
    }),
  }));
  const cumulativeEffects = sections.flatMap(section => section.panels
    .filter(panel => isCumulative(panel.heading))
    .map(({ heading, guidance: wording }) => {
      const immuneRelated = /immune-related/iu.test(wording);
      return {
        label: immuneRelated ? "Immune-related adverse effects"
          : /magnesium and potassium loss/iu.test(wording) ? "Magnesium and potassium loss"
            : /fluid retention/iu.test(wording) ? "Fluid retention" : "Late and cumulative effects",
        classLabel: section.title,
        period: immuneRelated && checkpointTiming ? "any time" : heading.replace(cumulativeHeading, "").trim() || heading,
        guidance: immuneRelated && checkpointTiming ? `${wording.replace(/[.!?]?$/u, ".")} ${checkpointTiming}` : wording,
      };
    }));
  const chartRows: CycleChartRow[] = [...cumulativeEffects, ...(cycle.windows ?? [])];
  const phaseOf = (heading: string) => cycle.phases.find(({ label }) => heading === label ||
    heading.startsWith(`${label}\n`) || heading.startsWith(`${label} `))?.label;
  const phaseCards = [...cycle.phases].sort((a, b) => Number(b.label === "Pre-cycle") - Number(a.label === "Pre-cycle")).flatMap(phase => {
    const items = sections.flatMap(section => section.panels
      .filter(panel => phaseOf(panel.heading) === phase.label && !isCumulative(panel.heading))
      .map(panel => ({ classLabel: section.title, id: section.id, ...panel })));
    const actions = (cycle.actions ?? []).flatMap(action => {
      if (action.phase !== phase.label) return [];
      const text = filterFood(action.text).trim();
      return text ? [{ ...action, text }] : [];
    });
    const watch = [...new Set(cycle.phaseEffects?.filter(effect => effect.phase === phase.label).map(effect => effect.label))];
    return items.length || actions.length || watch.length ? [{ phase, items, actions, watch }] : [];
  });
  const actionPhases = new Set(phaseCards.filter(card => card.actions.length).map(card => card.phase.label));
  const extraSections = sections.flatMap(section => {
    const panels = section.panels.filter(panel => {
      const phase = phaseOf(panel.heading);
      return !isCumulative(panel.heading) && (!phase || actionPhases.has(phase));
    });
    return panels.length || section.note?.trim() ? [{ ...section, panels }] : [];
  });
  // The cycle duration, overview and citations can be present without any applicable guidance.
  if (!chartRows.length && !phaseCards.length && !extraSections.length) return undefined;
  return { days: cycle.days, referenceIds: cycle.referenceIds, overview, chartRows, phaseCards, extraSections };
}

function AnticipateSection({ report, title, refs, cycle, immunotherapyGuidanceMissing }: {
  report: GeneratedReport; title: string; refs: ReportBibliography; cycle: ReturnType<typeof anticipateCycleContent>;
  immunotherapyGuidanceMissing: boolean;
}) {
  const firstChartDay = cycle?.chartRows.some(row => "startDay" in row && row.startDay === 0) ? 0 : 1;
  const byClass = new Map<string, NonNullable<typeof report.reportSections>["drugClassRows"]>();
  for (const row of report.reportSections?.drugClassRows ?? []) {
    const group = byClass.get(row.classLabel);
    if (group) group.push(row);
    else byClass.set(row.classLabel, [row]);
  }
  return <>
    <SectionBanner section="anticipate" title={title} compact={Boolean(cycle)} subtitle={cycle ? `${cycle.days}-day cycle · align to the prescribed regimen` : "Treatment-related nutrition guidance"}/>
    <h2 className="ar-h1">{cycle ? "Cycle-day toxicity map: when to act" : "Treatment effects to watch"}</h2>
    {immunotherapyGuidanceMissing && <ImmunotherapyCoverageNote/>}
    {cycle ? <>
      {cycle.overview && <p className="ar-lead">{cycle.overview}</p>}
      {cycle.chartRows.length > 0 && !cycle.overview && <p className="ar-small ar-cycle-note">The bars show when effects may occur for the recorded drug classes.</p>}
      {Array.from({ length: Math.ceil(cycle.chartRows.length / rowsPerCycleChart) }, (_, index) =>
        <PhaseTimeline key={index} days={cycle.days} firstDay={firstChartDay}
          rows={cycle.chartRows.slice(index * rowsPerCycleChart, (index + 1) * rowsPerCycleChart)}/>)}
      {cycle.phaseCards.length > 0 && <div className="ar-card-grid ar-card-grid-3 ar-cycle-phase-cards" data-ar-grid>
        {cycle.phaseCards.map(({ phase, items, actions, watch }) => {
          const isPreCycle = phase.label === "Pre-cycle";
          return <section className="ar-card ar-phase-card" key={phase.label} data-phase={phase.label}
            id={isPreCycle ? preCycleGuideAnchor : undefined}>
          <h3 className="ar-card-head"><ReportIcon name={phaseIcons[phase.label] ?? "cyclePreparation"}/>
            {isPreCycle ? preCycleCardHeading(items) : `${phase.label} (D${phase.startDay}–D${phase.endDay})`}
          </h3>
          <ul className={actions.length || !items.length ? "ar-phase-actions" : undefined}>
            {watch.length > 0 && (actions.length > 0 || !items.length) && <li className="ar-phase-watch"><b>Watch for</b> · {watch.join(", ")}</li>}
            {actions.length > 0 ? actions.map(action => <li key={action.label}>
              <b>{action.label}</b> · {action.text} <Citations ids={action.referenceIds} refs={refs}/>
            </li>) : items.map(item => <li key={`${item.id}-${item.heading}`}><b>{item.classLabel}</b> · {item.guidance}</li>)}
          </ul>
          </section>;
        })}
      </div>}
      {cycle.extraSections.length > 0 && <div className="ar-two ar-cycle-details" data-ar-grid>
        {cycle.extraSections.map(section => <section className="ar-cycle-section" key={section.id}>
          <h3 className="ar-h2">{section.title}</h3>
          {section.note && <p className="ar-small ar-cycle-note">{section.note}</p>}
          {section.panels.length > 0 && <table className="ar-table" aria-label={section.title}>
            <thead><tr><th style={{ width: "34%" }}>Phase</th><th>Guidance</th></tr></thead>
            <tbody>{section.panels.map((panel, index) => <tr key={index}>
              <td className="ar-table-lines ar-value">{panel.heading}</td><td className="ar-table-lines">{panel.guidance}</td>
            </tr>)}</tbody>
          </table>}
        </section>)}
      </div>}
      {!!cycle.referenceIds.length && <p className="ar-small ar-cycle-note">Cycle guide references <Citations ids={cycle.referenceIds} refs={refs}/></p>}
    </> : <>
      <p className="ar-lead">A cycle-day timeline is available when the applicable treatment and cycle length are recorded.</p>
      {byClass.size > 0 && <div className="ar-card-grid ar-flow-block" data-ar-grid>
        {Array.from(byClass, ([classLabel, rows]) => <section key={classLabel} className="ar-card">
          <h3 className="ar-card-head"><ReportIcon name="therapy"/>{classLabel}</h3>
          <ul>{rows.sort((a, b) => (b.riskDots ?? 0) - (a.riskDots ?? 0)).slice(0, 3).map(row =>
            <li key={row.id}><span className="ar-anticipate-effect"><b>{row.effect}</b><RiskDots count={row.riskDots}/></span></li>)}</ul>
        </section>)}
      </div>}
      {byClass.size > 0 && <p className="ar-small ar-cycle-note">See the clinician ready reckoner for what to watch for, nutrition actions and when to escalate.</p>}
    </>}
  </>;
}

function RiskDots({ count }: { count: 1 | 2 | 3 | null }) {
  if (!count) return null;
  const color = count === 3 ? "#b8433b" : count === 2 ? "#d79a2b" : "#2f8a57";
  return <svg className="ar-risk-dots" viewBox="0 0 30 8" role="img" aria-label={`Risk ${count} of 3`}>
    {[4, 15, 26].map((i, index) => <circle key={i} cx={i} cy="4" r="2.9" fill={index < count ? color : "#fff"} stroke={index < count ? color : "#a6bfc4"}/>)}
  </svg>;
}

const reckonerGroups = new Map<string, { background: string; color: string; icon: ApprovedIllustration }>([
  ["taxanes", { background: "#fbf1de", color: "#8a5a0c", icon: "groupAmber" }],
  ["platinum_agents", { background: "#e3f1f1", color: "#155d61", icon: "groupTeal" }],
  ["immune_checkpoint_inhibitors", { background: "#ece8f5", color: "#5b4a8a", icon: "groupViolet" }],
]);
const generalReckonerGroup = { background: "#eef3f4", color: "#46606a", icon: "diagnosis" } as const;

function reckonerManagementText(effect: string, text: string) {
  if (!/^mucositis\s*·\s*diarrhoea$/iu.test(effect)) return text;
  const lines = sentenceList(text);
  if (!lines.every(line => /[.!?]$/u.test(line))) return text;

  // Group complete instructions under their existing symptom labels.
  // Keep all restrictions, examples and follow-up wording in the long rule.
  return lines.reduce<string[]>((groups, line) => {
    const label = /^(Mucositis|Diarrhoea):\s*/iu.exec(line)?.[0];
    const previous = groups.at(-1);
    if (label && previous?.startsWith(label)) {
      const guidance = line.slice(label.length);
      groups[groups.length - 1] = `${previous} ${guidance.charAt(0).toUpperCase()}${guidance.slice(1)}`;
    }
    else groups.push(line);
    return groups;
  }, []).join("\n");
}

function reckonerManagement(row: ApprovedReportSections["drugClassRows"][number], chosen: string[] | undefined, hasNutritionTargets: boolean, filterFood: (text: string) => string) {
  const intervention = filterFood(row.intervention);
  const targetLine = row.classId === null && /^Reduced intake\s*·\s*weight loss$/iu.test(row.effect)
    ? /^([ \t]*•[ \t]*)?(?:Energy about|Maintain energy intake of approximately) [^\r\n]+? kcal\/kg\/day and protein (?:intake of )?[^\r\n]+? g\/kg\/day, with (a protein source at each meal[^\r\n]*)$/imu.exec(intervention)
    : null;
  if (!targetLine) {
    if (!chosen) return reckonerManagementText(row.effect, intervention);
    return reckonerManagementText(row.effect, filterFood(chosen.join("\n")));
  }

  // Keep this rule's full instructions and use Assess as the single source for numeric targets.
  const [originalLine, bullet = "", mealAdvice] = targetLine;
  return <>{intervention.slice(0, targetLine.index)}{bullet}{hasNutritionTargets
    ? <>See <a className="ar-cite" href={`#${assessNutritionTargetsAnchor}`}>Nutrition by risk targets in Assess</a>.</>
    : "Confirm energy and protein targets with the care team."}
    {" Include "}{mealAdvice}{intervention.slice(targetLine.index + originalLine.length)}</>;
}

function ClinicianReckoner({ report, refs, immunotherapyGuidanceMissing }: {
  report: GeneratedReport; refs: ReportBibliography; immunotherapyGuidanceMissing: boolean;
}) {
  const rows = report.reportSections?.drugClassRows ?? [];
  const targets = report.reportSections?.nutritionTargets;
  const hasNutritionTargets = Boolean(targets?.energy && targets.protein);
  const filterFood = reportFoodExamples(report);
  const needsTextureReview = report.reportEditorial?.foodGuide?.careNotes?.some(note => note.sourceId === "assessment_swallowing") ||
    /\b(?:dysphagia|difficulty swallowing|swallowing difficulty)\b/iu.test(clinicalFact(report, "Reported symptoms") ?? "");
  const concise = new Map(report.reportEditorial?.clinicianManagement?.map(entry => [entry.rowId, entry.lines]));
  const groups = new Map<string, typeof rows>();
  const escalationByRow = new Map(rows.map(row => [row.id, row.escalation.trimEnd().split(/\r?\n/u)]));
  const reportingNote = rows[0] && escalationByRow.get(rows[0].id)?.at(-1)?.trim();
  const sharedReportingNote = rows.length > 1 && reportingNote && /^Report this to the oncologists team for appropriate treatment\.?$/iu.test(reportingNote)
    && rows.every(row => escalationByRow.get(row.id)?.at(-1)?.trim() === reportingNote) ? reportingNote : undefined;
  for (const row of rows) {
    const key = row.classId ?? row.treatmentTypeId;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return <>
    <h2 className="ar-h1 ar-reckoner-title">Clinician ready reckoner: toxicity → nutrition prophylaxis</h2>
    <p className="ar-lead">For oncologist, dietitian and nurse. Risk dots indicate the relative nutrition risk for the applicable guidance, from one dot (low) to three (high).</p>
    {concise.size > 0 && <p className="ar-small ar-cycle-note">See the approved drug-class rules for full management guidance.</p>}
    {immunotherapyGuidanceMissing && <ImmunotherapyCoverageNote/>}
    <div className="ar-reckoner-table-wrap"><table className="ar-table ar-clinician-table">
      <colgroup><col style={{ width: "15%" }}/><col style={{ width: "5.5%" }}/><col style={{ width: "43.5%" }}/><col style={{ width: "30.5%" }}/><col style={{ width: "5.5%" }}/></colgroup>
      <thead>
        {(sharedReportingNote || needsTextureReview) && <tr className="ar-reckoner-reporting-note"><td colSpan={5}>
          {sharedReportingNote && <div><b>Reporting instruction for all rows</b> · {sharedReportingNote}</div>}
          {needsTextureReview && <div><b>Food texture</b> · Check with your care team before eating dry, crunchy or crumbly foods, such as crackers, whole nuts or seeds.</div>}
        </td></tr>}
        <tr><th scope="col">Toxicity</th><th scope="col">Risk</th><th scope="col">Nutrition prophylaxis &amp; management</th><th scope="col">Escalate when</th><th scope="col">Ref</th></tr>
      </thead>
      <tbody>{Array.from(groups.entries()).map(([key, group]) => {
        const art = reckonerGroups.get(key) ?? generalReckonerGroup;
        return <Fragment key={key}>
          <tr className="ar-table-group"><td colSpan={5}><div className="ar-group" style={{ background: art.background, color: art.color }}>
            <ReportIcon name={art.icon}/>{group[0]?.classLabel}
          </div></td></tr>
          {group.sort((left, right) => (right.riskDots ?? 0) - (left.riskDots ?? 0)).map(row => {
            const chosen = concise.get(row.id);
            const source = sentenceList(row.intervention).map(line => line.replace(/\s+([.!?])$/u, "$1"));
            const lines = chosen?.every(line => source.includes(line.replace(/\s+([.!?])$/u, "$1"))) ? chosen : undefined;
            // const owners = [...new Set(Array.from(row.actionOwner.matchAll(/^\s*([\p{L}][\p{L} /-]{0,40}):/gmu), match => match[1]!.trim()))];
            const escalation = escalationByRow.get(row.id) ?? [];
            const triggers = sharedReportingNote ? escalation.slice(0, -1) : escalation;
            return <tr key={row.id}>
            <td><b className="ar-value">{row.effect}</b></td>
            <td><RiskDots count={row.riskDots}/></td>
            <td className="ar-table-lines">
              {reckonerManagement(row, lines, hasNutritionTargets, filterFood)}
              {/* The reference reckoner omits this block. The saved rules still carry the owner details.
              {row.actionOwner && <span className="ar-cell-detail ar-table-lines"><b>Action owner</b>{lines && owners.length ? ` · ${owners.join(" · ")}` : <><br/>{row.actionOwner}</>}</span>}
              */}
            </td>
            <td className="ar-table-lines">{triggers.map((line, index) => <Fragment key={index}>
              {index > 0 && "\n"}{/^\s*•?\s*RED FLAG:/iu.test(line) ? <strong className="ar-negative">{line}</strong> : line}
            </Fragment>)}</td>
            <td><Citations ids={row.referenceIds} refs={refs}/></td>
            </tr>;
          })}
        </Fragment>;
      })}</tbody>
    </table></div>
  </>;
}

function Foods({ report, title }: { report: GeneratedReport; title: string }) {
  const diet = clinicalFact(report, "Diet Preference");
  const foodGuide = report.reportEditorial?.foodGuide;
  const heading = <>
    <SectionBanner section="act" title={title} subtitle={diet || "Nutrition and treatment guidance"}/>
    <h2 className="ar-h1">Foods to focus on</h2>
  </>;
  // Keep the verified food guide clear of older food examples that did not
  // undergo its restriction and swallowing checks.
  if (foodGuide) return <>{heading}<ApprovedReportFoodGuide guide={foodGuide} metrics={report.metrics}/></>;

  const nutrition = sentenceList(report.narrative.nutritionAdvice);
  const targets = report.reportSections?.nutritionTargets;
  const hasFoodTargets = Boolean(targets?.energy || targets?.protein);
  const treatment = report.narrative.treatmentAdvice;
  const conditions = report.narrative.conditionAdvice;
  const foodSafety = report.narrative.foodSafetyAdvice;
  const mealLanguage = /\b(food|foods|meal|meals|eating|texture|intake|flavou?rs|cutlery)\b/i;
  const handout = report.reportEditorial?.patientPlan;
  const mealActions = handout?.symptoms.filter(item => mealLanguage.test(item.text)) ?? [];
  // Older reports lack the separately reviewed patient handout. Preserve
  // their complete passage rather than extracting context-free fragments.
  const eatingWithSymptoms = !handout && !nutrition.length && mealLanguage.test(report.narrative.effectsAdvice ?? "")
    ? report.narrative.effectsAdvice : undefined;
  return <>
    {heading}
    {(nutrition.length > 0 || hasFoodTargets) && <div className="ar-two ar-act-plan ar-flow-block" data-ar-grid>
      {!!nutrition.length && <section className="ar-act-meals">
        <h3 className="ar-h2"><ReportIcon name="habitFood"/> Planning your meals</h3>
        <ul>{nutrition.map((line, index) => <li key={index}><Narrative text={line}/></li>)}</ul>
      </section>}
      {hasFoodTargets && targets && <section className="ar-act-targets">
        <h3 className="ar-h2">Daily nutrition targets</h3>
        <div className="ar-tiles"><TargetTile targets={targets} name="energy" summarize/><TargetTile targets={targets} name="protein" summarize/></div>
      </section>}
    </div>}
    {(treatment || conditions || foodSafety || eatingWithSymptoms || mealActions.length > 0) && <div className="ar-card-grid" data-ar-grid>
      {mealActions.map(({ title, text }) => <section key={title} className="ar-card ar-panel ar-panel-food ar-flow-block">
        <h3 className="ar-card-head"><ReportIcon name={careIcon(title)}/>{title}</h3>
        <ul><li><Narrative text={text}/></li></ul>
      </section>)}
      <Panel title="Eating with reported symptoms" text={eatingWithSymptoms} icon="foodAllowed" tone="food"/>
      <Panel title="Treatment guidance" text={treatment} icon="cyclePreparation"/>
      <Panel title="Co-morbidity guidance" text={conditions?.replace(/^#{2,3}\s+/gm, "")} icon="foodAllowed"/>
      <Panel title="Food safety" text={foodSafety} icon="foodLimited" tone="caution"/>
    </div>}
    {!nutrition.length && !hasFoodTargets && !treatment && !conditions && !foodSafety && !eatingWithSymptoms && !mealActions.length &&
      <p className="ar-lead">Discuss your food plan with your care team.</p>}
  </>;
}

const phasesByStage = {
  pre_conditioning: "Before treatment",
  during_treatment: "During treatment",
  post_treatment: "After treatment",
  surgical: "Surgery and recovery",
} as const;
const treatmentPhases = ["pre_conditioning", "during_treatment", "post_treatment"] as const;
type SupplementPlan = NonNullable<GeneratedReport["productPlans"]>[number];

function supplementScheduleLabel(plan: SupplementPlan) {
  if (/\b\d{4}-\d{2}-\d{2}\b/.test(plan.duration)) return "Course dates";
  if (/\b(?:can start|start taking)\b/i.test(plan.duration) ||
      plan.stage === "pre_conditioning" && /^\d+ days? before\b/i.test(plan.duration)) return "When to start";
  if (/\b\d+ (?:days?|weeks?|months?)\b/i.test(plan.duration)) return "Course duration";
  return "Plan notes";
}

function postTreatmentCourseLength(duration: string | undefined) {
  return /^(\d+ days? or more) after treatment$/iu.exec(duration ?? "")?.[1];
}

function supplementQuantity({ quantityPerDay, unit }: SupplementPlan["items"][number]) {
  const label = quantityPerDay !== undefined && quantityPerDay !== 1 && /^(?:sachet|level scoop)$/i.test(unit ?? "")
    ? `${unit}s` : unit;
  return [quantityPerDay, label].filter(value => value != null).join(" ");
}

function SupplementPhaseMap({ report, plan }: { report: GeneratedReport; plan: SupplementPlan }) {
  const savedMap = report.reportSections?.productPhaseMap;
  const surgical = plan.stage === "surgical";
  const phaseMap = surgical || savedMap?.phases.some(phase => phase.stage === plan.stage) ? savedMap : undefined;
  const stages = surgical ? ["surgical"] as const : treatmentPhases;
  const phases = phaseMap?.phases.length ? phaseMap.phases
    : stages.map(stage => ({ stage, products: [], duration: undefined, hideCurrentMarker: undefined }));
  const surgicalProducts = phaseMap?.surgicalProducts ?? (phaseMap?.surgicalProduct ? [phaseMap.surgicalProduct] : []);
  const showSurgicalMarker = phaseMap?.showSurgicalMarker ?? surgicalProducts.length > 0;
  const displayedPhases = surgical && (surgicalProducts.length > 0 || showSurgicalMarker)
    ? [...phases, { stage: "surgical" as const, products: surgicalProducts, duration: undefined, hideCurrentMarker: !showSurgicalMarker }]
    : phases;
  return <div className="ar-product-phase" aria-label="EON Therapy phases">
    {!!phaseMap?.commonProducts.length && <p className="ar-product-base">
      <strong>{phaseMap.commonProducts.join(" · ")}</strong><span>Across treatment phases</span>
    </p>}
    <ol className="ar-product-stages">
      {displayedPhases.map(({ stage, products, duration, hideCurrentMarker }) => {
        const courseLength = stage === "post_treatment" ? postTreatmentCourseLength(duration) : undefined;
        const showCurrentMarker = stage === plan.stage && !hideCurrentMarker;
        return <li key={stage}
          className={`ar-product-stage ar-product-stage-${stage}`} aria-current={showCurrentMarker ? "step" : undefined}>
          <b>{products.length ? products.join(" · ") : phasesByStage[stage]}</b>
          {(products.length > 0 || duration) && <p className="ar-product-stage-caption">
            {[products.length > 0 && phasesByStage[stage], courseLength ? `Course duration: ${courseLength}` : duration].filter(Boolean).join(" · ")}
          </p>}
          {showCurrentMarker && <span className="ar-product-current">
            <span className="ar-product-current-arrow" aria-hidden="true"/>
            Current phase · {phasesByStage[stage]}
          </span>}
        </li>;
      })}
    </ol>
  </div>;
}

function SupplementProduct({ report, name }: { report: GeneratedReport; name: string }) {
  const image = reportProductCatalogEntry(report, name)?.imageDataUrl;
  const safeImage = image && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(image);
  return <div className="ar-product-name">
    {safeImage && <img src={image} alt={name} className="ar-product-image" data-ar-product-image/>}
    <span>{name}</span>
  </div>;
}

function OtherSupplementsTable({ entries, refs }: Pick<OtherSupplements, "entries"> & { refs: ReportBibliography }) {
  return <section className="ar-flow-block">
    <h3 className="ar-h2">Other supplements: test-guided only</h3>
    <p className="ar-small ar-supplement-context">Review these checks with your care team using available test results.</p>
    <table className="ar-table ar-supplement-table" aria-label="Other supplements">
      <colgroup><col style={{ width: "24%" }}/><col style={{ width: "34%" }}/><col style={{ width: "34%" }}/><col style={{ width: "8%" }}/></colgroup>
      <thead><tr><th scope="col">Nutrient</th><th scope="col">Reason to check</th><th scope="col">Action</th><th scope="col">Ref</th></tr></thead>
      <tbody>{entries.map(entry => <tr key={entry.id}>
          <td className="ar-value">{entry.nutrient}</td>
          <td className="ar-table-lines">{entry.reason?.trim() ? entry.reason : "—"}</td>
          <td className="ar-table-lines">{entry.action?.trim() ? entry.action : "—"}</td>
          <td><Citations ids={entry.referenceIds.map(supplementCitationId)} refs={refs} empty="—"/></td>
        </tr>)}</tbody>
    </table>
  </section>;
}

function Supplements({ report, refs, productNotes, entries }: Pick<OtherSupplements, "entries"> & {
  report: GeneratedReport; refs: ReportBibliography; productNotes: GeneratedReport["guidance"]["sections"];
}) {
  const plans = report.productPlans?.filter(plan => plan.items.length) ?? [];
  const swallowingNote = plans.length > 0 ? report.reportEditorial?.foodGuide?.careNotes?.find(note => note.sourceId === "assessment_swallowing") : undefined;
  return <>
    <h2 className="ar-h1">Supplements: EON Therapy and micronutrients</h2>
    {plans.map(plan => <section className="ar-flow-block" key={plan.id}>
      <h3 className="ar-h2">EON Therapy phase map</h3>
      {plan.stage && <SupplementPhaseMap report={report} plan={plan}/>}
      {plan.duration && !report.reportSections?.productPhaseMap?.phases.some(phase => phase.stage === plan.stage && phase.duration === plan.duration)
        && <p className="ar-product-schedule"><b>{supplementScheduleLabel(plan)}</b>
          <span>{(plan.stage === "post_treatment" && postTreatmentCourseLength(plan.duration)) || plan.duration}</span>
        </p>}
      <table className="ar-table ar-products-table">
        <colgroup><col style={{ width: "23%" }}/><col style={{ width: "13%" }}/><col style={{ width: "17%" }}/><col style={{ width: "21%" }}/><col style={{ width: "26%" }}/></colgroup>
        <thead><tr><th>Product</th><th>Daily quantity</th><th>When</th><th>How</th><th>Notes</th></tr></thead>
        <tbody>{plan.items.map((item, index) => <tr key={index}>
          <td className="ar-value"><SupplementProduct report={report} name={item.productName}/></td>
          <td>{supplementQuantity(item)}</td>
          <td>{item.mealTiming || (item.timesPerDay ? `${item.timesPerDay} times per day` : "")}</td>
          <td>{item.preparation}</td>
          <td>{productBenefits(report, item.productName).slice(0, 2).map((note, index) => <p key={index}>{note}</p>)}</td>
        </tr>)}</tbody>
      </table>
    </section>)}
    {swallowingNote && <p className="ar-small ar-product-texture">{swallowingNote.text}</p>}
    {productNotes.map(row => <div className="ar-callout ar-flow-block" key={row.id}>
      <ReportIcon name="habitSachet"/><div><h3 className="ar-callout-title">{row.title}</h3><p>{row.text}</p></div>
    </div>)}
    {entries.length > 0 && <OtherSupplementsTable entries={entries} refs={refs}/>}
  </>;
}

function habitIcon(text: string): ApprovedIllustration {
  if (/\b(?:supplements?|sachets?)\b/i.test(text)) return "habitSachet";
  if (/\b(?:texture|soft|moist)\b/i.test(text)) return "habitTexture";
  if (/\b(?:walk\w*|movement|exercise|physical activity)\b/i.test(text)) return "habitMovement";
  if (/\bprotein\b/i.test(text)) return "habitFood";
  if (/\b(?:regular meals|small,? frequent|every \d|by the clock|meal times?)\b/i.test(text)) return "habitClock";
  return "habitFood";
}

function careIcon(title: string): ApprovedIllustration {
  if (/swallow/i.test(title)) return "careSwallow";
  if (/sore mouth|mouth sore|mucositis/i.test(title)) return "careMouth";
  if (/taste/i.test(title)) return "careTaste";
  if (/bloat|fullness/i.test(title)) return "careBloat";
  if (/bowel|stool|diarrh|constip|loose motion/i.test(title)) return "careDigestion";
  return "careNausea";
}

function warningIcon(text: string): ApprovedIllustration {
  if (/\b(?:fever|temperature|chills|shivering)\b/i.test(text)) return "warning";
  if (/\b(?:breathless\w*|chest pain|palpitations?|racing heartbeat)\b/i.test(text)) return "priorityHeart";
  if (/\b(?:swallow\w*|chok\w*|food sticking)\b/i.test(text)) return "swallow";
  if (/\b(?:sore mouth|mouth soreness|mucositis)\b/i.test(text)) return "careMouth";
  if (/\burine\b/i.test(text)) return "fluid";
  if (/\b(?:weight gain|weight up|swelling|swollen)\b/i.test(text)) return "weight";
  if (/\b(?:bowel|stools?|diarrh\w*|loose motions?)\b/i.test(text)) return "careBloat";
  if (/\b(?:nausea|vomit\w*)\b/i.test(text)) return "careNausea";
  if (/\b(?:fluids?|dehydrat\w*|dizz\w*)\b/i.test(text)) return "fluid";
  return "cycleHotZone";
}

function PatientPlan({ report }: { report: GeneratedReport }) {
  const plan = report.reportEditorial?.patientPlan;
  const filterFood = reportFoodExamples(report);
  const symptomAdvice = (plan?.symptoms ?? sentenceList(report.narrative.effectsAdvice).map(text => ({ title: "", text })))
    .map(item => ({ ...item, text: filterFood(item.text) })).filter(item => item.text.trim());
  const needsTextureReview = report.reportEditorial?.foodGuide?.careNotes?.some(note => note.sourceId === "assessment_swallowing");
  const careLines = needsTextureReview ? symptomAdvice.filter(({ text }) => !/\bdry foods?\b/i.test(text)) : symptomAdvice;
  const instructions = (plan?.habits.map(habit => habit.text) ?? sentenceList(report.narrative.actionSummary || report.narrative.nutritionAdvice))
    .map(filterFood).filter(text => text.trim());
  if (!instructions.length && report.productPlans?.some(plan => plan.items.length))
    instructions.push("Follow the supplement plan in the Supplements section.");
  const warnings = sentenceList(report.narrative.redFlagsAdvice);
  const warningsFirst = careLines.length > 8 || warnings.length > 10;
  const warningBox = warnings.length > 0 && <section className="ar-red-box ar-flow-block">
    <h3 className="ar-red-title">When to contact your care team</h3>
    <div className="ar-red-grid">{warnings.map((line, index) => <div className="ar-symptom" key={index}>
      <ReportIcon name={warningIcon(line)}/><p><Narrative text={line}/></p>
    </div>)}</div>
  </section>;
  return <>
    <h2 className="ar-h1">Your plan in plain words</h2>
    <p className="ar-lead">Keep this page on the fridge. It is for {report.patient.displayName} and family.</p>
    {warningsFirst && warningBox}
    {(instructions.length > 0 || careLines.length > 0) && <div className="ar-two ar-flow-block ar-handout-columns" data-ar-columns>
      {!!instructions.length && <section>
        <h3 className="ar-h2">{instructions.length === 5 ? "Five daily habits" : "Daily habits"}</h3>
        {instructions.map((line, index) => <div className="ar-habit" key={index}>
          <ReportIcon name={habitIcon(line)}/><p><Narrative text={line}/></p>
        </div>)}
      </section>}
      {!!careLines.length && <section>
        <h3 className="ar-h2">If this happens, try this</h3>
        {careLines.map(({ title, text }, index) => <div className="ar-symptom" key={index}>
          <ReportIcon name={careIcon(title || text)}/><p>{title && <><strong>{title}</strong><br/></>}<Narrative text={text}/></p>
        </div>)}
      </section>}
    </div>}
    {!warningsFirst && warningBox}
    <div className="ar-two ar-flow-block ar-practical-notes">
      <section><ReportIcon name="team"/><div>
        <h3 className="ar-h2">My care team</h3>
        {["Oncologist", "Dietitian", "24-hour helpline"].map(role => <p className="ar-write-in" key={role}><span>{role}</span><span aria-hidden="true"/></p>)}
      </div></section>
      <section><ReportIcon name="log"/><div>
        <h3 className="ar-h2">Write down daily</h3>
        <p>Record your weight, meals eaten, {report.productPlans?.some(plan => plan.items.length) ? "sachets taken, " : ""}and any symptoms. Bring your notes to each visit.</p>
      </div></section>
    </div>
    <p className="ar-small ar-flow-block ar-handout-note">Use this summary alongside the advice from your care team.</p>
  </>;
}

const supportSteps = {
  counselling: { number: 1, title: "Counselling", icon: "habitFood" },
  oral: { number: 2, title: "Medical nutrition", icon: "habitSachet" },
  enteral: { number: 3, title: "Enteral nutrition", icon: "therapy" },
  parenteral: { number: 4, title: "Parenteral nutrition", icon: "therapy" },
} as const satisfies Record<string, { number: number; title: string; icon: ApprovedIllustration }>;

const clinicianCheckOrder = new Map(
  ["regimen", "product_plan", "swallowing", "fluid_sodium", "patient_handout"].map((id, index) => [id, index]),
);
const labMeasurementIds = new Set(["renal", "electrolytes", "glucose", "micronutrients"]);
const monitorThreshold = /(\b(?:(?:below|above|more than|within)\s+)?\d+(?:\.\d+)?(?:[–-]\d+(?:\.\d+)?)?(?:\s*%|\s+(?:mg\/dL|hours?|weeks?|months?))(?:\s+or more\b)?)(?=[\s,.;:)]|$)/iu;

function MonitorTrigger({ text }: { text: string }) {
  // The saved intake rule separates the condition and action with a colon.
  // Keep its punctuation and spacing when placing the action on a new line.
  const intake = /^(.+:)(\s+medical nutrition indicated\.)$/iu.exec(text);
  const condition = intake?.[1] ?? text;
  return <>
    {condition.split(monitorThreshold).map((part, index) => index % 2
      ? <strong className="ar-monitor-threshold" key={index}>{part}</strong> : part)}
    {intake && <span className="ar-monitor-action">{intake[2]}</span>}
  </>;
}

const preCycleMagnesiumGuidance = "Pre-cycle magnesium (platinum guidance).";

function Monitor({ report, refs, title, hasPreCycleGuide }: {
  report: GeneratedReport; refs: ReportBibliography; title: string; hasPreCycleGuide: boolean;
}) {
  const { beforeTreatment, steps = [], measurements = [], treatmentChecks, checklist = [] } = report.reportSections?.monitoring ?? {};
  const displayedSteps = beforeTreatment
    ? steps.filter(step => step.key === "oral" && step.included)
      .map(step => ({ ...step, guidance: "See Supplements for the selected plan.", trigger: undefined }))
    : steps;
  const orderedSteps = [...displayedSteps].sort((left, right) => supportSteps[left.key].number - supportSteps[right.key].number);
  const checkPosition = (id: string) => clinicianCheckOrder.get(id) ?? clinicianCheckOrder.size;
  const orderedChecks = [...checklist].sort((left, right) => checkPosition(left.id) - checkPosition(right.id));
  // Move the instruction for previously issued reports while preserving any actual baseline values.
  let schedule: NonNullable<ApprovedReportSections["monitoring"]>["measurements"];
  if (beforeTreatment) {
    schedule = measurements.flatMap(({ id, parameter, baseline }) =>
      (id === "weight" || id === "intake") && baseline ? [{ id, parameter, baseline }] : []);
  } else if (measurements.length) {
    schedule = measurements.map(row => row.id === "electrolytes" && row.baseline === preCycleMagnesiumGuidance
      ? { ...row, baseline: undefined, followUp: [row.baseline, row.followUp].filter(Boolean).join(" ") }
      : row);
  } else {
    schedule = treatmentChecks ? [] : sentenceList(report.narrative.monitoringSummary)
      .map((parameter, index) => ({ id: `saved-${index}`, parameter }));
  }
  const treatmentSchedule = beforeTreatment ? [] : (treatmentChecks ?? [])
    .filter(({ checks, escalations }) => checks.length || escalations.length);
  const hasTreatmentSchedule = treatmentSchedule.length > 0;
  const hasBaseline = hasTreatmentSchedule || schedule.some(({ baseline }) => baseline?.trim());
  const hasFollowUp = hasTreatmentSchedule || schedule.some(({ followUp }) => followUp?.trim());
  const hasTrigger = hasTreatmentSchedule || schedule.some(({ trigger }) => trigger?.trim());
  const firstLabRow = schedule.findIndex(({ id }) => labMeasurementIds.has(id));
  const cycleReferences = new Set(report.reportSections?.cycle?.referenceIds);
  return <>
    <SectionBanner section="monitor" title={title} subtitle="Follow-up observations and care-team actions" compact={hasTreatmentSchedule}/>
    <h2 className="ar-h1">Monitoring &amp; escalation pathway</h2>
    {orderedSteps.length > 0 && <section className="ar-flow-block">
      <h3 className="ar-h2 ar-monitor-ladder-heading">{beforeTreatment ? "Supplement plan" : "Nutrition support escalation ladder"}
        <Citations ids={orderedSteps.flatMap(step => step.referenceIds ?? [])} refs={refs}/></h3>
      <ol className="ar-monitor-pathway">
        {orderedSteps.map(({ key, guidance, trigger, included }) => {
          const { number, title, icon } = supportSteps[key];
          return <li key={key} className={`ar-monitor-step ar-monitor-step-${key}`}>
            <div className="ar-monitor-step-title"><ReportIcon name={icon}/><b>{number} · {title}</b></div>
            {key === "oral" && included && <span className="ar-monitor-included">Oral supplements in plan</span>}
            {(guidance || trigger) && <div className="ar-monitor-step-body">
              {guidance && <p>{guidance}</p>}
              {trigger && <p className="ar-monitor-trigger"><strong>Trigger</strong><br/><MonitorTrigger text={trigger}/></p>}
            </div>}
          </li>;
        })}
      </ol>
    </section>}
    {(schedule.length > 0 || hasTreatmentSchedule) && <section className="ar-flow-block">
      <h3 className="ar-h2">Measurement schedule</h3>
      <table className={`ar-table ar-monitor-table${hasTreatmentSchedule ? " ar-monitor-with-treatment" : ""}`} aria-label="Measurement schedule">
        <colgroup>
          <col/>
          {hasBaseline && <col className="ar-monitor-baseline"/>}
          {hasFollowUp && <col className="ar-monitor-followup"/>}
          {hasTrigger && <col className="ar-monitor-trigger-column"/>}
        </colgroup>
        <thead><tr>
          <th scope="col">Parameter</th>
          {hasBaseline && <th scope="col">Baseline</th>}
          {hasFollowUp && <th scope="col">Follow-up / frequency</th>}
          {hasTrigger && <th scope="col">Trigger to act</th>}
        </tr></thead>
        <tbody>
          {schedule.map(({ id, parameter, baseline, followUp, trigger, referenceIds }, index) => {
            const rowReferences = referenceIds ?? [];
            const linkFollowUp = id === "electrolytes" && followUp?.startsWith(preCycleMagnesiumGuidance) && hasPreCycleGuide &&
              rowReferences.some(ref => cycleReferences.has(ref));
            const citations = linkFollowUp ? rowReferences.filter(ref => !cycleReferences.has(ref)) : rowReferences;
            return <tr key={id} className={index === firstLabRow && index > 0 ? "ar-monitor-lab-start" : undefined}>
              <th scope="row"><Narrative text={parameter}/><Citations ids={citations} refs={refs}/></th>
              {hasBaseline && <td>{baseline}</td>}
              {hasFollowUp && <td>{linkFollowUp ? <>
                <a className="ar-monitor-cycle-link" href={`#${preCycleGuideAnchor}`}>{preCycleMagnesiumGuidance}</a>
                {followUp?.slice(preCycleMagnesiumGuidance.length)}
              </> : followUp}</td>}
              {hasTrigger && <td>{trigger && <MonitorTrigger text={trigger}/>}</td>}
            </tr>;
          })}
          <ApprovedReportTreatmentCheckRows entries={treatmentSchedule}
            citations={ids => <Citations ids={ids} refs={refs}/>}/>
        </tbody>
      </table>
    </section>}
    <div className={`ar-flow-block${hasTreatmentSchedule ? " ar-monitor-signoff" : ""}`}>
      {checklist.length > 0 && <section className="ar-followup-review">
        <h3 className="ar-h2">Clinician verification before release</h3>
        <ul>{orderedChecks.map(({ id, label }) => <li key={id}><span aria-hidden="true"/>{label}</li>)}</ul>
      </section>}
      <div className="ar-followup-signoff">
        {["Reviewing dietitian · signature · date", "Treating oncologist · signature · date", "Next NIQ reassessment"].map(label => <p key={label}>{label}</p>)}
      </div>
    </div>
  </>;
}

function Evidence({ refs, completion, title }: { refs: ReportBibliography; completion: number | null; title: string }) {
  const hasPracticeNote = [...refs.citationsBySource.values()].includes("P");
  return <>
    <SectionBanner section="evidence" title={title} subtitle="References and clinical use"/>
    <h2 className="ar-h1">References &amp; medico-legal statement</h2>
    {refs.entries.length > 0 && <div className="ar-reference-list ar-flow-block" data-ar-list>
      {refs.entries.map(reference => <p className="ar-reference" id={`ar-ref-${reference.number}`} key={reference.id}>
        <b>{reference.number}.</b>{reference.url && /^https?:\/\//i.test(reference.url)
          ? <a href={reference.url} target="_blank" rel="noopener noreferrer">{reference.text}</a>
          : reference.text}
      </p>)}
    </div>}
    {hasPracticeNote && <p className="ar-reference ar-practice-note" id="ar-practice-note">
      <b>[P]</b>Standard dietetic practice, not graded by a guideline.
    </p>}
    <div className="ar-disclaimer ar-flow-block">
      <h3 className="ar-disclaimer-head"><ReportIcon name="disclaimer"/><b>Medico-legal disclaimer</b></h3>
      <p><b>Indicative decision-support only.</b> This report is generated by the Nutra-IQ assessment protocol from data entered at the time of assessment{completion === null ? "" : ` (${completion}% complete)`}. It supports, and does not replace, the clinical judgement of the treating oncologist, physician and registered dietitian, who remain responsible for diagnosis, prescription and all treatment decisions.</p>
      <p><b>Not a prescription.</b> Food, supplement and fluid recommendations become active only after review and signature by a qualified clinician. Doses, regimens and toxicity windows are general and must be checked against the patient’s actual protocol, laboratory results and co-morbidities.</p>
      <p><b>Nutritional products.</b> EON Therapy products are nutritional supplements; they are not medicines and are not intended to diagnose, treat, cure or prevent cancer. Use according to product label and prescriber advice.</p>
      <p><b>Measurement limits.</b> Vital IQ values are contactless estimates and are not validated for diagnosis. BMI is a screening measure and may misclassify muscle status.</p>
      <p><b>Conflict of interest.</b> The Nutra-IQ protocol and EON Therapy products are both developed by Esperer Onco Nutrition Pvt Ltd. Clinicians should weigh supplement recommendations with this in mind; equivalent ONS may be substituted at clinical discretion.</p>
      <p><b>Privacy.</b> Contains personal health data, processed under India’s Digital Personal Data Protection Act, 2023. Share only with the patient’s care team.</p>
      <p><b>Emergency.</b> This report is not an emergency service. For urgent symptoms, contact the treating team or the nearest emergency department.</p>
    </div>
  </>;
}

/** One layout for the browser preview and Chromium PDF. All content slots are
 *  escaped React nodes. Only the approved static art and typefaces are bundled. */
export function ApprovedNiqReportLayout({ report, organizationName }: { report: GeneratedReport; organizationName: string }) {
  const sections = report.reportSections;
  const supplementEntries = sections?.otherSupplements?.entries.filter(entry => entry.reason?.trim() || entry.action?.trim()) ?? [];
  const refs = approvedReportBibliography(sections, supplementEntries, report.reportEditorial?.foodGuide);
  const treatment = clinicalFact(report, "Planned treatment") ?? clinicalFact(report, "Current treatment");
  const immunotherapyGuidanceMissing = /(?:^|,)\s*immunotherapy\s*(?:,|$)/iu.test(treatment ?? "") &&
    !sections?.drugClassRows.some(row => row.treatmentTypeId === "current_cancer_treatment_immunotherapy");
  const hasReckoner = Boolean(sections?.drugClassRows.length);
  const anticipateCycle = anticipateCycleContent(report);
  const immunotherapyNoticeInAnticipate = !hasReckoner && immunotherapyGuidanceMissing;
  // Older reports may omit the drug-class fact even when they contain class-matched guidance.
  const hasDrugClass = Boolean(clinicalFact(report, "Drug class")?.trim() || anticipateCycle ||
    sections?.drugClassRows.some(row => row.classId !== null));
  const hasPreCycleGuide = anticipateCycle?.phaseCards.some(({ phase }) => phase.label === "Pre-cycle") ?? false;
  const coverage = report.assessmentAnswerCoverage;
  const completion = coverage && coverage.total > 0
    ? Math.floor(100 * Math.min(coverage.answered, coverage.total) / coverage.total) : null;
  const productNotes = report.guidance.sections.filter(row => row.kind === "product" && !/^product plan$/i.test(row.title));
  const hasSupplements = supplementEntries.length > 0 || report.productPlans?.some(plan => plan.items.length)
    || productNotes.length > 0;
  const pages: Array<{ title: string; content: ReactNode }> = [
    { title: "At a Glance", content: <AtAGlance report={report} completion={completion}/> },
    { title: "Vital IQ", content: <VitalIq report={report}/> },
  ];
  let sectionIndex = 0;
  const addSection = (section: SectionArt, content: (title: string) => ReactNode) => {
    const title = `${String.fromCharCode(65 + sectionIndex++)}. ${sectionNames[section]}`;
    pages.push({ title, content: content(title) });
  };
  addSection("assess", title => <AssessmentSection title={title} report={report}/>);
  if (hasDrugClass && (anticipateCycle || hasReckoner || immunotherapyNoticeInAnticipate))
    addSection("anticipate", title => <AnticipateSection title={title} report={report} refs={refs} cycle={anticipateCycle}
      immunotherapyGuidanceMissing={immunotherapyNoticeInAnticipate}/>);
  if (hasReckoner) pages.push({ title: "Clinician ready reckoner", content: <ClinicianReckoner report={report} refs={refs} immunotherapyGuidanceMissing={immunotherapyGuidanceMissing}/> });
  addSection("act", title => <Foods title={title} report={report}/>);
  if (hasSupplements) pages.push({ title: "Supplements", content: <Supplements report={report} refs={refs} productNotes={productNotes} entries={supplementEntries}/> });
  pages.push({ title: "Your plan in plain words", content: <PatientPlan report={report}/> });
  addSection("monitor", title => <Monitor title={title} report={report} refs={refs} hasPreCycleGuide={hasPreCycleGuide}/>);
  addSection("evidence", title => <Evidence title={title} refs={refs} completion={completion}/>);
  return <article className="niq-approved-report" aria-label="Nutritional Assessment Report">
    <Cover report={report} organizationName={organizationName}/>
    {pages.map((page, index) => <ReportPage key={page.title} title={page.title} index={index + 2} report={report}>{page.content}</ReportPage>)}
  </article>;
}
