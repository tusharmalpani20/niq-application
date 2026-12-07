import type { ReactNode } from "react";
import type { ApprovedReportSections } from "@niq/application-contracts";

type TreatmentChecks = NonNullable<NonNullable<ApprovedReportSections["monitoring"]>["treatmentChecks"]>;

function Instructions({ lines }: { lines: string[] }) {
  return lines.length > 0 ? <ul className="ar-monitor-instructions">
    {lines.map((line, index) => <li key={index}>{line}</li>)}
  </ul> : null;
}

export function ApprovedReportTreatmentChecks({ entries, citations }: {
  entries: TreatmentChecks;
  citations: (ids: string[]) => ReactNode;
}) {
  if (!entries.length) return null;
  const hasChecks = entries.some(entry => entry.checks.length > 0);
  const hasEscalations = entries.some(entry => entry.escalations.length > 0);
  return <section className="ar-flow-block">
    <h3 className="ar-h2">Treatment monitoring and escalation</h3>
    <table className="ar-table ar-monitor-table" aria-label="Treatment monitoring and escalation">
      <colgroup><col/>{hasChecks && <col/>}{hasEscalations && <col/>}</colgroup>
      <thead><tr>
        <th scope="col">Treatment / effect</th>
        {hasChecks && <th scope="col">Monitoring checks</th>}
        {hasEscalations && <th scope="col">Escalate when</th>}
      </tr></thead>
      <tbody>{entries.map(({ id, treatmentLabel, effect, checks, escalations, referenceIds }) => <tr key={id}>
        <th scope="row">
          {treatmentLabel}
          {effect && <span className="ar-cell-detail">{effect}</span>}
          {referenceIds?.length ? citations(referenceIds) : null}
        </th>
        {hasChecks && <td><Instructions lines={checks}/></td>}
        {hasEscalations && <td><Instructions lines={escalations}/></td>}
      </tr>)}</tbody>
    </table>
  </section>;
}
