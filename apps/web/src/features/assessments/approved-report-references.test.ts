import { expect, test } from "bun:test";
import { approvedReportBibliography, supplementCitationId } from "./approved-report-references";

const calciumPublication = "Longvah T, et al. Indian Food Composition Tables 2017. National Institute of Nutrition, Hyderabad.";
const formerPlaceholder = "NIQ_Report_Format_Cosmetic_Changes_Rule_Set.xlsx, consilidated sheet!D11, cites Reference 16.";
const calcium = { id: "calcium", nutrient: "Calcium", reason: "Saved reason.", referenceIds: ["calcium-source"] };

test.each([calciumPublication, formerPlaceholder])("Calcium uses approved reference 16 for %s", text => {
  const sections = {
    version: 1 as const,
    drugClassRows: [],
    references: Array.from({ length: 16 }, (_, i) => ({ id: `drug:${i + 1}`, text: `Publication ${i + 1}` })),
    otherSupplements: {
      entries: [calcium],
      references: [{ id: "calcium-source", number: "16", text }],
    },
  };
  const bibliography = approvedReportBibliography(sections, [calcium]);
  expect(bibliography.citationsBySource.get(supplementCitationId("calcium-source"))).toBe(16);
  expect(bibliography.citationsBySource.get("drug:16")).toBe(17);
  expect(bibliography.entries[15]).toMatchObject({ number: 16, text: calciumPublication });
  expect(bibliography.entries[16]).toMatchObject({ number: 17, text: "Publication 16" });
  expect(bibliography.entries.some(reference => reference.text.includes(".xlsx"))).toBe(false);
});

test("an internal workbook on an unrelated supplement is excluded", () => {
  const iron = { id: "iron", nutrient: "Iron", action: "Saved action.", referenceIds: ["internal"] };
  const bibliography = approvedReportBibliography({
    version: 1,
    drugClassRows: [],
    references: [{ id: "drug:1", text: "Clinical publication." }],
    otherSupplements: { entries: [iron], references: [{ id: "internal", number: "16", text: formerPlaceholder }] },
  }, [iron]);
  expect(bibliography.citationsBySource.has(supplementCitationId("internal"))).toBe(false);
  expect(bibliography.entries).toEqual([{ id: "drug:1", text: "Clinical publication.", number: 1 }]);
});
