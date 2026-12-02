const animalFoodExample = "(?:meat(?:/fish)?(?: if eaten)?|(?:fatty )?fish|chicken|poultry)";
const eggExample = "eggs?(?: whites?)?";
const listSeparator = "(?:,[ \\t]*(?:(?:and|or)[ \\t]+)?|[ \\t]+(?:and|or)[ \\t]+)";
const restriction = /\b(?:avoid|limit|restrict|exclude|excluding|without|free of|do not|allerg\w*|intoleran\w*)\b/iu;
const leadingRestriction = /^\s*(?:avoid|limit|restrict|exclude|do not|don't|never)\b/iu;
const instruction = "(?:include|choose|try|eat|have)";
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
const dairyExample = "(?:milk(?: powder)?|curd(?: rice)?|yogh?urt|paneer|buttermilk|cheese|dairy(?: products?)?|whey|cream)";
const wheatExamples = "(?:wheat(?: flour)?|bread|toast|roti|chapati|semolina)";
const restrictedExamples: Readonly<Record<string, string>> = {
  milk: `(?:${dairyExample}|butter|ghee)`, lactose: dairyExample, gluten: `(?:${wheatExamples}|gluten|barley|rye)`,
  wheat: wheatExamples, soy: "(?:soy(?: milk)?|soya(?: milk)?|soybeans?|tofu|tempeh|miso)",
  egg: eggExample, fish: "(?:fish|salmon|tuna)", shellfish: "(?:shellfish|shrimp|prawns?|crab|lobster)",
  peanut: "(?:peanuts?|groundnuts?)", tree_nut: "(?:nuts?|almonds?|walnuts?|cashews?|pistachios?)",
  sesame: "sesame", lentils: "(?:lentils?|dals?)", mung_bean: "(?:mung beans?|moong(?: dal)?)",
  chickpea: "(?:chickpeas?|chana)", pea: "peas?", rice: "rice", oats: "oats?",
  pumpkin: "pumpkin", carrot: "carrots?", green_bean: "green beans?", chicken: "chicken",
  potato: "potato(?:es)?", banana: "bananas?", spinach: "spinach", zucchini: "zucchini",
  butternut_squash: "butternut squash", quinoa: "quinoa",
};

/** Remove standalone food examples from the workbook's lists. Clinical
 * instructions, restrictions, and conditions outside those lists stay intact. */
export function compatibleRuleFoodExamples(text: string, recordedDiet: string | undefined, exclusions: readonly string[] = [],
  withholdExamples = false): string {
  const diet = recordedDiet?.trim().toLowerCase();
  const dietFoods = diet === "eggetarian" ? [animalFoodExample]
    : diet === "vegetarian" || diet === "jain" ? [eggExample, animalFoodExample] : [];
  const allergyFoods = withholdExamples ? Object.values(restrictedExamples)
    : exclusions.filter(id => Object.hasOwn(restrictedExamples, id)).map(id => restrictedExamples[id]!);
  const foods = [...new Set([...dietFoods, ...allergyFoods])];
  if (!foods.length) return text;
  const food = `(?:${foods.join("|")})`;
  const example = new RegExp(`^${food}$`, "iu");
  const restrictedIngredient = allergyFoods.length ? new RegExp(`\\b(?:${allergyFoods.join("|")})\\b`, "iu") : undefined;
  const entirelyRestrictedList = new RegExp(`[ \\t]+such as[ \\t]+${food}(?:${listSeparator}${food})*(?=(?:,?[ \\t]+as tolerated)?[.!?]?\\s*$)`, "iu");
  const leadingExamples = new RegExp(`(^[ \\t]*|:[ \\t]*|\\b(?:${instruction}|such as|through)[ \\t]+)(?:${food}${listSeparator})+`, "giu");
  const laterExamples = new RegExp(`${listSeparator}${food}(?=\\s*(?:[,!.?]|\\(if tolerated\\)|$)|[ \\t]+(?:and|or|as|to|when)\\b)`, "giu");
  const onlyIncompatible = new RegExp(`^\\s*(?:${instruction}\\s+)?${food}(?:${listSeparator}${food})*(?:\\s+as tolerated)?\\s*[.!?]?\\s*$`, "iu");

  const filterClause = (clause: string): string | null => {
    if (allergyFoods.length ? leadingRestriction.test(clause) : restriction.test(clause)) return clause;
    if (onlyIncompatible.test(clause)) return null;
    const filtered = clause.replace(/([ \t]?)\(([^()]+)\)/gu, (original, space: string, list: string) => {
      const items = list.split(/\s*,\s*|\s+(?:and|or)\s+/iu);
      // Ingredients inside composite examples count too, such as curd rice.
      // Parentheses that contain no listed food remain verbatim.
      const compatible = items.filter(item => !example.test(item.trim()) && !restrictedIngredient?.test(item));
      if (compatible.length === items.length) return original;
      return compatible.length ? `${space}(${compatible.join(", ").trim()})` : "";
    }).replace(entirelyRestrictedList, "").replace(leadingExamples, "$1").replace(laterExamples, "");
    if (!restrictedIngredient?.test(filtered)) return filtered;
    // A compound example may survive the list patterns. Drop an uncertain
    // example, keeping an independent care instruction when one is present.
    const withoutExample = filtered.replace(/\s+such as\s+[^.!?]+?(?=,?\s+(?:only when|when|if|as)\b|[.!?]|$)/iu, "");
    if (withoutExample !== filtered && !restrictedIngredient.test(withoutExample)) return withoutExample;
    return null;
  };

  // A warning in one sentence should not mask a recommendation in the next.
  // Keep the line's bullet or owner label if another instruction remains.
  return text.replace(/[^\r\n]+/gu, line => {
    const bullet = /^[ \t]*(?:[•*-][ \t]*)?/u.exec(line)![0];
    const label = /^[\p{L}\p{N} /&-]+:[ \t]*/u.exec(line.slice(bullet.length))?.[0] ?? "";
    const prefix = restriction.test(label) ? bullet : bullet + label;
    const parts = Array.from(sentences.segment(line.slice(prefix.length)), ({ segment }) => segment)
      .flatMap(segment => segment.split(/(?<=[.!?])(?=\s+(?:avoid|limit|exclude|do not|include|choose|try|eat|have)\b)/iu));
    const filtered = parts.map(segment => {
      const pieces = segment.split(allergyFoods.length
        ? /(;|\s+and\s+(?=(?:include|choose|try|eat|have|serve|offer|recommend)\b))/iu : /(;)/u);
      const clauses = pieces.filter((_, index) => index % 2 === 0).map(filterClause);
      const kept = clauses.flatMap((clause, index) => clause === null ? [] : [{ clause, index }]);
      if (!kept.length) return "";
      const result = kept.map(({ clause, index }, position) => position
        ? (kept[position - 1]!.index === index - 1 ? pieces[index * 2 - 1] : "; ") + clause
        : clause).join("");
      return clauses.at(-1) === null ? result.trimEnd() + (/[.!?]\s*$/u.exec(segment)?.[0] ?? "") : result;
    }).join("");
    return filtered.trim() ? prefix + filtered.trimStart() : "";
  });
}
