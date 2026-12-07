import type { ReactNode } from "react";
import type { ApprovedReportSections } from "@niq/application-contracts";

type TreatmentChecks = NonNullable<NonNullable<ApprovedReportSections["monitoring"]>["treatmentChecks"]>;

function Instructions({ lines, highlightOwner }: { lines: string[]; highlightOwner?: boolean }) {
  return lines.length > 0 ? <ul className="ar-monitor-instructions">
    {lines.map((line, index) => {
      const owner = highlightOwner ? /^(?:oncologist|dietitian)\s*:/iu.exec(line)?.[0] : undefined;
      return <li key={index}>{owner ? <><strong>{owner}</strong>{line.slice(owner.length)}</> : line}</li>;
    })}
  </ul> : null;
}

export function ApprovedReportTreatmentCheckRows({ entries, citations }: {
  entries: TreatmentChecks;
  citations: (ids: string[]) => ReactNode;
}) {
  return <>{entries.map(({ id, treatmentLabel, effect, checks, escalations, referenceIds }) => <tr key={id}>
    <th scope="row">
      {effect ?? treatmentLabel}
      {effect && <span className="ar-monitor-treatment-label">{treatmentLabel}</span>}
      {referenceIds?.length ? citations(referenceIds) : null}
    </th>
    <td/>
    <td><Instructions lines={checks} highlightOwner/></td>
    <td><Instructions lines={escalations}/></td>
  </tr>)}</>;
}
