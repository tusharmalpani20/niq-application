import { riskColorHex, type ApprovedReportSections, type GeneratedReport } from "@niq/application-contracts";
import { cleanWeights, reportDate } from "./generated-report-format";
import { kgToPounds } from "./measurement-units";
import { ReportIcon, type ApprovedIllustration } from "./approved-report-art";

const riskPalette: Record<string, string> = { green: "#5fb389", amber: "#e8ae4f", red: "#e5736a" };
const numberText = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

export function ScoreGauge({ report }: { report: GeneratedReport }) {
  const score = report.classification.score;
  const categories = [...(report.riskCategories ?? [])].sort((a, b) => (a.min ?? 0) - (b.min ?? 0));
  const maximum = Math.max(35, score, ...categories.map(category => category.max ?? category.min ?? 0));
  const pointAt = (value: number, radius: number) => {
    const angle = Math.PI * (1 - Math.max(0, Math.min(maximum, value)) / maximum);
    return [120 + radius * Math.cos(angle), 94 - radius * Math.sin(angle)];
  };
  const wedge = (start: number, end: number) => {
    const [x1, y1] = pointAt(start, 86);
    const [x2, y2] = pointAt(end, 86);
    return `M120 94 L${x1} ${y1} A86 86 0 0 1 ${x2} ${y2} Z`;
  };
  const [needleX, needleY] = pointAt(score, 77.4);
  const openEnd = categories.length ? categories.at(-1)?.max === null : true;
  const color = (value: string | undefined) => value ? riskPalette[value] ?? riskColorHex(value) : "#9fd6d6";
  return <svg className="ar-chart" viewBox="0 0 240 198" role="img" aria-label={`NIQ score ${score}, ${report.classification.label}`}>
    <rect width="240" height="198" rx="10" fill="#155d61"/>
    <path d={wedge(0, maximum)} fill="#7caeae"/>
    {categories.map((category, index) => {
      const start = category.min === null ? 0 : category.min - (category.minInclusive ? .5 : 0);
      const next = categories[index + 1];
      const end = next ? (next.min ?? 0) - (next.minInclusive ? .5 : 0) : maximum;
      return <path key={category.id} d={wedge(start, end)} fill={color(category.color)} stroke="#155d61" strokeWidth="1.7"/>;
    })}
    <circle cx="120" cy="94" r="60" fill="#155d61"/>
    <line x1="120" y1="94" x2={needleX} y2={needleY} stroke="#fff" strokeWidth="5.16" strokeLinecap="round"/>
    <circle cx="120" cy="94" r="6.45" fill="#fff"/>
    <g fontSize="7.5" fill="#9fd6d6" textAnchor="middle">
      <text x="47" y="108">0</text>
      <text x="193" y="108">{maximum}{openEnd ? "+" : ""}</text>
    </g>
    <text x="120" y="154" textAnchor="middle" fontSize="50" fontWeight="800" fill="#fff">{score}</text>
    <text x="120" y="176" textAnchor="middle" fontSize="8.4" fontWeight="600" fill="#cfeaea">NIQ score · {report.classification.label.toLowerCase()}</text>
    {categories.length <= 4 && categories.map((category, index) => {
      const x = 35 + index * (170 / Math.max(3, categories.length));
      return <g key={category.id}>
        <circle cx={x} cy="189" r="2.6" fill={color(category.color)}/>
        <text x={x + 5} y="191" fontSize="6.6" fill="#cfeaea">{category.label.replace(/\s+risk$/i, "")}</text>
      </g>;
    })}
  </svg>;
}

const cachexiaBands = [
  { id: "at_risk", name: "At risk", fill: "#e5f3ea", ink: "#2f8a57" },
  { id: "pre_cachexia", name: "Pre-cachexia", fill: "#fbf1de", ink: "#8a5a0c" },
  { id: "cachexia", name: "Cachexia", fill: "#f8e5e3", ink: "#b8433b" },
  { id: "refractory", name: "Refractory", fill: "#f2d3cf", ink: "#96443e" },
] as const;

export function CachexiaContinuum({ scale }: { scale: NonNullable<ApprovedReportSections["cachexia"]> }) {
  const band = cachexiaBands.find(item => item.id === scale.band);
  const roundedLoss = Number(scale.lossPercent.toFixed(1));
  let displayLoss = numberText.format(scale.lossPercent);
  if (roundedLoss === 0) displayLoss = "Less than 0.1";
  // The band is evaluated before rounding. Keep the displayed value on the
  // correct side of the cutoff when a rounded value would disagree.
  if (scale.cutoffs && scale.band === "pre_cachexia" && roundedLoss >= scale.cutoffs.from)
    displayLoss = `Less than ${scale.cutoffs.from}`;
  if (scale.cutoffs && scale.band === "refractory" && roundedLoss <= scale.cutoffs.through)
    displayLoss = `More than ${scale.cutoffs.through}`;
  const recordedLoss = scale.band === "at_risk" ? "No weight loss" : `${displayLoss}% weight loss`;
  const captions = scale.cutoffs && {
    at_risk: "No weight loss",
    pre_cachexia: `>0% to <${scale.cutoffs.from}% loss`,
    cachexia: `${scale.cutoffs.from}–${scale.cutoffs.through}% loss`,
    refractory: `>${scale.cutoffs.through}% loss`,
  };
  return <svg className="ar-chart" viewBox={`0 0 515 ${captions ? 86 : 78}`} role="img"
    aria-label={`Cachexia continuum: ${band?.name ?? scale.band}, ${recordedLoss} over six months`}>
    {cachexiaBands.map(({ id, name, fill, ink }, index) => {
      const x = index * 130;
      const selected = id === scale.band;
      return <g key={id}>
        {selected && <>
          <text x={x + 62} y="12" textAnchor="middle" fontSize="8.1" fontWeight="700" fill={ink}>Weight-loss band</text>
          <path d={`M${x + 58} 16h8l-4 6z`} fill={ink}/>
        </>}
        <rect x={x} y="23" width="124" height="26" rx="5" fill={fill} stroke={selected ? ink : "none"}/>
        <text x={x + 62} y="39.5" textAnchor="middle" fontSize="11" fontWeight="700" fill={ink}>{name}</text>
        {captions && <text x={x + 62} y="61" textAnchor="middle" fontSize="8.1" fill="#46606a">{captions[id]}</text>}
      </g>;
    })}
    <text x="0" y={captions ? 77 : 66} fontSize="8.1" fill="#46606a">{recordedLoss} over six months</text>
  </svg>;
}

function assessedWeight(report: GeneratedReport, id: string) {
  const metric = report.metrics.find(item => item.source === "assessment" && item.id === id);
  const weight = Number(metric?.value);
  return Number.isFinite(weight) && weight > 0 ? weight : null;
}

export function WeightTrajectory({ report, historicalOnly = false }: { report: GeneratedReport; historicalOnly?: boolean }) {
  const series = cleanWeights(report).filter(item => item.date !== null).slice(-4);
  const dated = series.map(item => ({ weight: item.kg, label: reportDate(item.date).replace(/ \d{4}$/, "") }));
  const projection = historicalOnly ? undefined : report.reportSections?.weightProjection;
  let actual = dated;
  if (!historicalOnly) {
    const earlier = assessedWeight(report, "weight_six_months_kg");
    const previous = assessedWeight(report, "previous_weight_kg");
    const current = projection?.baselineWeightKg ?? assessedWeight(report, "current_weight_kg");
    if ((earlier !== null || previous !== null) && current !== null) {
      // A reported baseline belongs to this assessment. Longitudinal dated
      // measurements are shown separately in Monitor.
      actual = [
        ...(earlier === null ? [] : [{ weight: earlier, label: "6 mo earlier" }]),
        ...(previous === null ? [] : [{ weight: previous, label: "1 mo earlier" }]),
        { weight: current, label: "Assessment" },
      ];
    } else if (projection) {
      const recordedAt = report.metrics.find(item => item.source === "assessment" && item.id === "current_weight_kg")?.measuredAt
        ?? report.assessment.recordedAt ?? report.assessment.completedAt;
      const assessmentIndex = series.findIndex(item => item.assessmentId === report.assessment.id);
      const baselineIndex = assessmentIndex >= 0 ? assessmentIndex
        : series.findIndex(item => item.kg === projection.baselineWeightKg && item.date === recordedAt?.slice(0, 10));
      actual = [...dated.filter((_, index) => index !== baselineIndex).slice(-3),
        { weight: projection.baselineWeightKg, label: "Assessment" }];
    } else if (!actual.length && current !== null) {
      actual = [{ weight: current, label: "Assessment" }];
    }
  }
  const points = projection
    ? [...actual, { weight: projection.lossPercent === 0 ? projection.baselineWeightKg : projection.projectedWeightKg,
      label: `+${projection.horizonDays} days` }]
    : actual;
  if (points.length < 2) return null;
  const displayMass = (weight: number) => report.weightDisplayUnit === "lb" ? kgToPounds(weight) : weight;
  const masses = points.map(item => displayMass(item.weight));
  const min = Math.min(...masses);
  const max = Math.max(...masses);
  const spread = Math.max(max - min, 2);
  const bottom = min - spread * .16;
  const top = max + spread * .16 + (max - min < 1 ? 1 : 0);
  const toY = (weight: number) => 116 - (weight - bottom) / (top - bottom) * 89;
  const plotted = masses.map((value, i) => ({ x: 32 + i * 187 / (masses.length - 1), y: toY(value), value }));
  const projectedPoint = projection ? plotted.at(-1) : null;
  const baselinePoint = projection ? plotted.at(-2) : null;
  return <figure className="ar-weight-trajectory" style={{ margin: 0 }}>
    <svg className="ar-chart" viewBox="0 0 250 156" role="img" aria-label={points.map((point, i) => `${point.label}: ${numberText.format(masses[i]!)} ${report.weightDisplayUnit === "lb" ? "lb" : "kg"}`).join(", ")}>
      {[0, 1, 2, 3].map(i => {
        const value = bottom + (top - bottom) * i / 3;
        const y = toY(value);
        return <g key={i}>
          <line x1="27" x2="228" y1={y} y2={y} stroke="#d9e4e6" strokeWidth=".55"/>
          <text x="23" y={y + 2.3} textAnchor="end" fill="#46606a" fontSize="6.7">{numberText.format(value)}</text>
        </g>;
      })}
      <polyline points={plotted.slice(0, actual.length).map(({ x, y }) => `${x},${y}`).join(" ")} fill="none" stroke="#1f7f82" strokeWidth="2.2"/>
      {projectedPoint && baselinePoint && <line x1={baselinePoint.x} y1={baselinePoint.y} x2={projectedPoint.x} y2={projectedPoint.y} stroke="#b8433b" strokeWidth="1.7" strokeDasharray="4 3"/>}
      {plotted.map(({ x, y, value }, index) => <g key={index}>
        <circle cx={x} cy={y} r="3.2" fill={projectedPoint === plotted[index] ? "#fff" : "#1f7f82"} stroke={projectedPoint === plotted[index] ? "#b8433b" : "#1f7f82"}/>
        <text x={x} y={y - 6} textAnchor="middle" fontSize="8.1" fontWeight="700" fill={projectedPoint === plotted[index] ? "#b8433b" : "#155d61"}>{numberText.format(value)}</text>
        <text x={x} y="133" textAnchor="middle" fontSize="6.9" fill="#46606a">{points[index]?.label}</text>
      </g>)}
      <text x="27" y="148" fontSize="6.9" fill="#46606a">{report.weightDisplayUnit === "lb" ? "Weight (lb)" : "Weight (kg)"}</text>
    </svg>
    {projection && <figcaption className="ar-small">{projection.lossPercent === 0
      ? `Weight projected to stay stable over ${projection.horizonDays} days.`
      : `${numberText.format(projection.lossPercent)}% projected weight loss over ${projection.horizonDays} days.`}</figcaption>}
  </figure>;
}

const phaseColors: Partial<Record<string, string>> = {
  "Pre-cycle": "#1f7f82", "Hot zone": "#b8433b", Nadir: "#5b4a8a", Recovery: "#2f8a57",
};
const toxicityMarks: ReadonlyArray<{ match: RegExp; icon: ApprovedIllustration; color: string }> = [
  { match: /hyperglycaemia|hyperglycemia|glucose/i, icon: "energy", color: "#a46d17" },
  { match: /taste/i, icon: "careTaste", color: "#a46d17" },
  { match: /nausea|vomit/i, icon: "careNausea", color: "#b8433b" },
  { match: /mucositis|sore mouth/i, icon: "careMouth", color: "#b8433b" },
  { match: /diarrh/i, icon: "careDigestion", color: "#b8433b" },
  { match: /neuropath|cold/i, icon: "muscle", color: "#5b4a8a" },
  { match: /neutropenia|nadir/i, icon: "cycleNadir", color: "#5b4a8a" },
  { match: /fluid|oedema|edema/i, icon: "fluid", color: "#1f7f82" },
];
type Cycle = NonNullable<ApprovedReportSections["cycle"]>;
type CycleWindow = NonNullable<Cycle["windows"]>[number];

function timingLabel({ startDay, endDay, qualifier }: CycleWindow) {
  const days = startDay === endDay ? `D${startDay}` : `D${startDay}–D${endDay}`;
  if (qualifier === "peak") return `${days} peak`;
  return qualifier ? `${qualifier} ${days}` : days;
}

export type CycleChartRow = CycleWindow | { label: string; classLabel: string; period: string; guidance: string };

export function PhaseTimeline({ days, firstDay, rows }: { days: Cycle["days"]; firstDay: 0 | 1; rows: CycleChartRow[] }) {
  const step = 100 / (days - firstDay + 1);
  const position = (day: number) => (day - firstDay) * step;
  const ticks = [...new Set([firstDay, ...Array.from({ length: Math.floor(days / 3) }, (_, i) => 3 * (i + 1)), days])];
  const description = rows.map(row => "guidance" in row
    ? `${row.label}, ${row.classLabel}, ${row.period}: ${row.guidance}`
    : `${row.label}: ${timingLabel(row)}`).join(", ");
  return <div className="ar-phase-chart" data-ar-cycle-chart role="img" aria-label={description}>
    <div className="ar-phase-chart-axis">
      {ticks.map(day => <span key={day} style={{ left: `${position(day) + step / 2}%` }}>D{day}</span>)}
    </div>
    <div className="ar-phase-chart-grid" aria-hidden="true">
      {ticks.map(day => <span key={day} style={{ left: `${position(day) + step / 2}%` }}/>)}
    </div>
    {rows.map((row, index) => {
      const mark = toxicityMarks.find(item => item.match.test(row.label));
      if ("guidance" in row) {
        const immune = /immune-related/i.test(row.label);
        const fluid = /fluid|magnesium/i.test(row.label);
        const icon = immune ? "groupViolet" : fluid ? "fluid" : mark?.icon ?? "cycleCumulative";
        const ink = immune ? "#d8cfea" : fluid ? "#8abcbc" : "#d6e8e8";
        return <div key={index} className="ar-phase-chart-row ar-phase-chart-across">
          <div className="ar-window-label">
            <ReportIcon name={icon}/>
            <div><strong>{row.label}</strong><span>{row.classLabel} · {row.period}</span></div>
          </div>
          <div className="ar-phase-chart-wide-bar" style={{ backgroundColor: ink }}>{row.guidance}</div>
        </div>;
      }

      const { label, classLabel, phase, startDay, endDay } = row;
      const ink = mark?.color ?? phaseColors[phase] ?? "#1f7f82";
      const left = position(startDay);
      const width = (endDay - startDay + 1) * step;
      const windowLabel = timingLabel(row);
      const labelWidth = (windowLabel.length * 4 + 8) / 349 * 100;
      const fitsInside = width >= labelWidth;
      const labelToRight = !fitsInside && 100 - (left + width) >= labelWidth;
      const labelX = fitsInside ? left + 1.4 : labelToRight ? left + width + 1.2 : left - 1.2;
      return <div key={index} className="ar-phase-chart-row">
        <div className="ar-window-label">
          <ReportIcon name={mark?.icon ?? "cyclePreparation"}/>
          <div><strong>{label}</strong><span>{classLabel}</span></div>
        </div>
        <div className="ar-phase-chart-track">
          <span className="ar-phase-chart-bar" style={{ left: `${left}%`, width: `${width}%`, backgroundColor: ink }}/>
          <span className="ar-phase-chart-timing" style={{
            left: `${labelX}%`, color: fitsInside ? "#fff" : ink,
            transform: fitsInside || labelToRight ? undefined : "translateX(-100%)",
          }}>{windowLabel}</span>
        </div>
      </div>;
    })}
  </div>;
}
