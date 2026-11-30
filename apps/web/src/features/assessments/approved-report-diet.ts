const animalFoodExample = "(?:meat(?:/fish)?(?: if eaten)?|(?:fatty )?fish|chicken|poultry)";
const eggExample = "eggs?(?: whites?)?";
const listSeparator = "(?:,[ \\t]*(?:(?:and|or)[ \\t]+)?|[ \\t]+(?:and|or)[ \\t]+)";
const restriction = /\b(?:avoid|limit|exclude|excluding|without|free of|do not|allerg\w*|intoleran\w*)\b/iu;
const instruction = "(?:include|choose|try|eat|have)";
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

/** Remove standalone food examples from the workbook's lists. Clinical
 * instructions, restrictions, and conditions outside those lists stay intact. */
export function compatibleRuleFoodExamples(text: string, recordedDiet: string | undefined): string {
  const diet = recordedDiet?.trim().toLowerCase();
  if (diet !== "vegetarian" && diet !== "jain" && diet !== "eggetarian") return text;
  const food = diet === "eggetarian" ? animalFoodExample : `(?:${eggExample}|${animalFoodExample})`;
  const example = new RegExp(`^${food}$`, "iu");
  const leadingExamples = new RegExp(`(^[ \\t]*|:[ \\t]*|\\b(?:${instruction}|such as|through)[ \\t]+)(?:${food}${listSeparator})+`, "giu");
  const laterExamples = new RegExp(`${listSeparator}${food}(?=\\s*(?:[,!.?]|$)|[ \\t]+(?:and|or|as|to|when)\\b)`, "giu");
  const onlyIncompatible = new RegExp(`^\\s*(?:${instruction}\\s+)?${food}(?:${listSeparator}${food})*(?:\\s+as tolerated)?\\s*[.!?]?\\s*$`, "iu");

  const filterClause = (clause: string): string | null => {
    if (restriction.test(clause)) return clause;
    if (onlyIncompatible.test(clause)) return null;
    return clause.replace(/([ \t]?)\(([^()]+)\)/gu, (original, space: string, list: string) => {
      const items = list.split(/\s*,\s*|\s+(?:and|or)\s+/iu);
      const compatible = items.filter(item => !example.test(item.trim()));
      if (compatible.length === items.length) return original;
      return compatible.length ? `${space}(${compatible.join(", ").trim()})` : "";
    }).replace(leadingExamples, "$1").replace(laterExamples, "");
  };

  // A warning in one sentence should not mask a recommendation in the next.
  // Keep the line's bullet or owner label if another instruction remains.
  return text.replace(/[^\r\n]+/gu, line => {
    const bullet = /^[ \t]*(?:[•*-][ \t]*)?/u.exec(line)![0];
    const label = /^[\p{L}\p{N} /&-]+:[ \t]*/u.exec(line.slice(bullet.length))?.[0] ?? "";
    const prefix = restriction.test(label) ? bullet : bullet + label;
    const filtered = Array.from(sentences.segment(line.slice(prefix.length)), ({ segment }) => {
      const clauses = segment.split(";").map(filterClause);
      const kept = clauses.filter(clause => clause !== null);
      if (!kept.length) return "";
      const result = kept.join(";");
      return clauses.at(-1) === null ? result.trimEnd() + (/[.!?]\s*$/u.exec(segment)?.[0] ?? "") : result;
    }).join("");
    return filtered.trim() ? prefix + filtered.trimStart() : "";
  });
}
