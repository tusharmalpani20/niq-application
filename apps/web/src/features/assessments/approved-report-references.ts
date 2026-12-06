import type { ApprovedFoodGuide, ApprovedReportSections } from "@niq/application-contracts";

type SourceReference = ApprovedReportSections["references"][number];
type ReportReference = SourceReference & { preferredNumber?: number };
type Citation = number | "P";
export type ReportBibliography = {
  entries: Array<SourceReference & { number: number }>;
  citationsBySource: Map<string, Citation>;
};

export const supplementCitationId = (id: string) => `supplement:${id}`;
const practiceReference = /^(?:drug|cycle):P$/iu;
const internalCosmeticWorkbook = /\bNIQ[_ ]Report[_ ]Format[_ ]Cosmetic[_ ]Changes[_ ]Rule[_ ]Set(?:\s*\(\d+\))?\.xlsx\b/iu;
const calciumReferenceNumber = 16;
// The approved sample's Reference 16 is the publication cited by the Calcium row.
const calciumReferenceText = "Longvah T, et al. Indian Food Composition Tables 2017. National Institute of Nutrition, Hyderabad.";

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
  foodGuide?: ApprovedFoodGuide,
): ReportBibliography {
  const supplements = sections?.otherSupplements;
  const citedSupplements = new Set(supplementEntries.flatMap(entry => entry.referenceIds));
  const calciumReferences = new Set(supplementEntries
    .filter(entry => /^calcium$/i.test(entry.nutrient.trim()))
    .flatMap(entry => entry.referenceIds));
  const foodNoteSources = new Set(foodGuide?.careNotes?.map(note => note.sourceId));
  if (foodGuide && foodNoteSources.has("assessment_kidney_condition")) {
    for (const item of [...foodGuide.proteinLadder, ...foodGuide.eatMore, ...(foodGuide.discussionExamples ?? []), ...foodGuide.limit]) {
      foodNoteSources.add(item.sourceId);
    }
  }
  const references: ReportReference[] = [
    ...(sections?.references ?? []),
    ...(supplements?.references.flatMap(reference => {
      if (!citedSupplements.has(reference.id)) return [];
      const isCalciumReference = calciumReferences.has(reference.id) && reference.number === String(calciumReferenceNumber);
      // Earlier rule revisions stored the internal source note in place of the citation.
      const text = isCalciumReference && internalCosmeticWorkbook.test(reference.text) && /\bD11\b.*\bReference 16\b/isu.test(reference.text)
        ? calciumReferenceText : reference.text;
      const preferredNumber = isCalciumReference && referenceKey(text) === referenceKey(calciumReferenceText) ? calciumReferenceNumber : undefined;
      return [{ id: supplementCitationId(reference.id), text, ...(preferredNumber ? { preferredNumber } : {}) }];
    }) ?? []),
    ...(foodGuide?.sources.flatMap(source => source.url && foodNoteSources.has(source.id)
      ? [{ id: source.id, text: source.title, url: source.url }] : []) ?? []),
  ].filter(reference => !internalCosmeticWorkbook.test(reference.text));
  const preferredNumbers = new Map(references.flatMap(reference => reference.preferredNumber
    ? [[referenceKey(reference.text), reference.preferredNumber] as const] : []));
  const reservedNumbers = new Set(preferredNumbers.values());
  const entriesByText = new Map<string, ReportBibliography["entries"][number]>();
  const citationsBySource = new Map<string, Citation>();
  let nextNumber = 1;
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
    while (reservedNumbers.has(nextNumber)) nextNumber++;
    const number = preferredNumbers.get(key) ?? nextNumber++;
    entriesByText.set(key, { ...reference, number });
    citationsBySource.set(reference.id, number);
  }
  return { entries: [...entriesByText.values()].sort((a, b) => a.number - b.number), citationsBySource };
}
