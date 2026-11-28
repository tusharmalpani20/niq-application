import type { ApprovedReportSections } from "@niq/application-contracts";

type SourceReference = ApprovedReportSections["references"][number];
type Citation = number | "P";
export type ReportBibliography = {
  entries: Array<SourceReference & { number: number }>;
  citationsBySource: Map<string, Citation>;
};

export const supplementCitationId = (id: string) => `supplement:${id}`;
const practiceReference = /^(?:drug|cycle):P$/iu;

// Match only verified wording variants of complete citations. A reference
// listing an additional publication stays separate.
const equivalentCitations = [
  /^loprinzi cl, et al\. prevention and management of chemotherapy-induced peripheral neuropathy in survivors? of adult cancers?: asco guideline update\. j clin oncol 2020;38:3325-3348\.$/u,
  /^elad s, et al\. mascc\/isoo clinical practice guidelines for the management of mucositis secondary to cancer therapy\. cancer 2020;126:4423-4431 \(oral cryotherapy(?: update)?: correa mep, et al\. support care cancer 2020;28:2449-2456\)\.$/u,
  /^cederholm t, et al\. glim criteria for the diagnosis of malnutrition(?:: a consensus report from the global clinical nutrition community)?\. clin nutr 2019;38:1-9\.$/u,
  /^van dalen ec, et al\. low bacterial diet versus control diet to prevent infection in cancer patients (?:treated with chemotherapy causing episodes of|with chemotherapy causing episodes of|with) neutropenia\. cochrane database syst rev 2016;4:cd006247 \(as cited in espen 2021\)\.$/u,
];

function referenceKey(text: string) {
  const normalized = text.normalize("NFKC").toLowerCase().replace(/[‐‑‒–—−]/gu, "-").replace(/\s+/gu, " ").trim();
  return equivalentCitations.find(pattern => pattern.test(normalized))?.source ?? normalized;
}

export function approvedReportBibliography(
  sections: ApprovedReportSections | undefined,
  supplementEntries: NonNullable<ApprovedReportSections["otherSupplements"]>["entries"],
): ReportBibliography {
  const supplements = sections?.otherSupplements;
  const citedSupplements = new Set(supplementEntries.flatMap(entry => entry.referenceIds));
  const references: SourceReference[] = [
    ...(sections?.references ?? []),
    ...(supplements?.references.filter(ref => citedSupplements.has(ref.id))
      .map(({ id, text }) => ({ id: supplementCitationId(id), text })) ?? []),
  ];
  const entriesByText = new Map<string, ReportBibliography["entries"][number]>();
  const citationsBySource = new Map<string, Citation>();
  for (const reference of references) {
    if (practiceReference.test(reference.id)) {
      citationsBySource.set(reference.id, "P");
      continue;
    }
    const key = referenceKey(reference.text);
    const existing = entriesByText.get(key);
    if (existing) {
      if (!existing.url && reference.url) existing.url = reference.url;
      citationsBySource.set(reference.id, existing.number);
      continue;
    }
    const number = entriesByText.size + 1;
    entriesByText.set(key, { ...reference, number });
    citationsBySource.set(reference.id, number);
  }
  return { entries: [...entriesByText.values()], citationsBySource };
}
