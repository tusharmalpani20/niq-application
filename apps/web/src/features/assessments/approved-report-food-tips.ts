import type { ApprovedFoodGuide, GeneratedReport } from "@niq/application-contracts";

const mealIdeas = {
  protein: [
    (food: string) => `Use ${food} as the protein in a meal you know you tolerate.`,
    (food: string) => `Serve ${food} with a grain you already eat.`,
    (food: string) => `Stir ${food} into a cooked vegetable dish.`,
  ],
  starch: [
    (food: string) => `Have ${food} at breakfast or as a side at another meal.`,
    (food: string) => `Pair ${food} with a protein from the plate above.`,
    (food: string) => `Swap your usual grain for ${food} for variety.`,
  ],
  vegetables: [
    (food: string) => `Add ${food} to a meal you already enjoy.`,
    (food: string) => `Swap in ${food} when you want a different vegetable.`,
    (food: string) => `Serve ${food} alongside your usual protein.`,
  ],
};

const genericSuggestion = /^(?:you (?:could|can) include |add .+ as a .+ option if you tolerate it\.$)/i;

export function renalFoodLabels(guide: ApprovedFoodGuide) {
  const tips = guide.discussionExamples?.length ? guide.discussionExamples : guide.eatMore;
  const normalize = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const labels = guide.plateGroups.flatMap(group => group.foods).map(text => ({ text, match: normalize(text) }));
  // Older guides saved sentences around the same selected food names.
  return tips.map(tip => {
    const wording = normalize(tip.text);
    const matches = labels.filter(label => wording.includes(label.match));
    return matches.length === 1 ? { ...tip, text: matches[0]!.text } : tip;
  });
}

export function practicalFoodTips(guide: ApprovedFoodGuide, metrics: GeneratedReport["metrics"]) {
  const careTeamFoodReview = guide.careNotes?.some(({ sourceId }) =>
    sourceId === "assessment_kidney_condition" || sourceId === "assessment_swallowing");
  if (careTeamFoodReview) return guide.eatMore;

  const lowAppetite = metrics.some(({ id, value, source }) => id === "appetite_status" && source === "assessment"
    && /^(reduced(?: appetite)?|appetite_status_reduced)$/i.test(value.trim()));
  const nausea = guide.limit.some(({ sourceId }) => sourceId === "food_safety_nci_nausea")
    || metrics.some(({ id, source }) => id === "dietary_symptoms_nausea" && source === "assessment");
  const foods = guide.plateGroups.flatMap(({ id, foods }) => foods.map(food => ({ group: id, label: food.toLowerCase() })));
  const shown = { protein: 0, starch: 0, vegetables: 0 };

  // Phrase only already-vetted foods. Preserve specific instructions supplied with the guide.
  return guide.eatMore.map(tip => {
    if (tip.sourceId === "food_safety_fda_raw_milk") return tip;
    const wording = tip.text.trim().toLowerCase();
    const matches = foods.filter(({ label }) => wording.includes(label));
    const [food] = matches;
    if (!food || matches.length !== 1 || (wording !== food.label && !genericSuggestion.test(wording))) return tip;

    const { group, label } = food;
    const index = shown[group]++;
    const example = label.replace(/, (.+)$/, " ($1)");
    const ideas = mealIdeas[group];
    let text = ideas[index % ideas.length]!(example);
    if (group === "protein" && index === 0 && lowAppetite)
      text = `Start with a few bites of ${example} when your appetite is low.`;
    if (group === "starch" && label.startsWith("cooked white rice") && nausea)
      text = `Try ${example} as a plain side on days you feel sick.`;
    return { ...tip, text };
  });
}
