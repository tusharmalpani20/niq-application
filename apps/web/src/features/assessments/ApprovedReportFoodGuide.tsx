import type { ApprovedFoodGuide, GeneratedReport } from "@niq/application-contracts";
import { ReportIcon } from "./approved-report-art";
import { practicalFoodTips, renalFoodLabels } from "./approved-report-food-tips";

const plateLabels = {
  protein: "Protein",
  starch: "Grains & starches",
  vegetables: "Vegetables",
} satisfies Record<ApprovedFoodGuide["plateGroups"][number]["id"], string>;

const grams = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const shortFoodLabel = (food: string) => food.split(",", 1)[0] ?? food;

function plateExample(food: string) {
  // The list below the plate keeps the full preparation and ingredient labels.
  return shortFoodLabel(food).replace(/^(?:boiled|cooked|soft)\s+/i, "");
}

export function ApprovedReportFoodGuide({ guide, metrics }: { guide: ApprovedFoodGuide; metrics: GeneratedReport["metrics"] }) {
  const showFoods = guide.allergyStatus !== "unresolved";
  const careNotes = guide.careNotes ?? [];
  const ladder = [...guide.proteinLadder].sort((a, b) => b.proteinGrams - a.proteinGrams);
  const highestProtein = ladder[0]?.proteinGrams || 1;
  const showYogurt = ladder.some(row => row.foodId === "plain_yogurt")
    && guide.sources.some(source => source.id === "food_safety_fda_raw_milk");
  const discussionExamples = guide.discussionExamples ?? [];
  const kidneyGuide = discussionExamples.length > 0 || careNotes.some(note => note.sourceId === "assessment_kidney_condition");
  const foodOptions = kidneyGuide ? renalFoodLabels(guide) : practicalFoodTips(guide, metrics);
  const lists = [
    { title: "Eat more of", options: showFoods ? foodOptions : [], icon: "foodAllowed", tone: "food" },
    { title: "Limit or avoid", options: showFoods ? guide.limit : guide.limit.filter(item => item.sourceId === "assessment_food_restrictions"), icon: "foodLimited", tone: "caution" },
  ] as const;
  const hasExamples = guide.plateGroups.length > 0 || ladder.length > 0 || lists.some(list => list.options.length > 0);

  return <>
    {guide.allergyStatus === "unknown" && <p className="ar-act-food-notice">
      <strong>Food allergy information is missing.</strong> Confirm allergies and intolerances with your care team {hasExamples ? "before using these examples." : "before choosing foods."}
    </p>}
    {guide.allergyStatus === "unresolved" && <p className="ar-act-food-notice">
      <strong>Food choices need review.</strong> Confirm your recorded food restrictions with your care team.
    </p>}
    {careNotes.length > 0 && <ul className="ar-act-food-notes ar-flow-block" data-ar-list>
      {careNotes.map(({ text }, index) => <li key={index}>{text}</li>)}
    </ul>}
    {showFoods && (guide.plateGroups.length > 0 || ladder.length > 0) && <div className="ar-two ar-act-food-overview ar-flow-block" data-ar-grid>
      {guide.plateGroups.length > 0 && <section className="ar-act-plate">
        <h3 className="ar-h2">Your plate at main meals</h3>
        <div className="ar-act-plate-visual">
          <div className="ar-act-plate-dish" aria-hidden="true">
            <div className="ar-act-plate-surface" data-group-count={guide.plateGroups.length}>
              {guide.plateGroups.map(group => <div className="ar-act-plate-segment" key={group.id} data-plate-group={group.id}>
                <div><b>{plateLabels[group.id]}</b>
                  {group.id === "protein" && <span>{group.foods.map(plateExample).join(" · ")}</span>}
                </div>
              </div>)}
            </div>
          </div>
          {showYogurt && <div className="ar-act-plate-callout"><b>Yogurt</b><span>Pasteurized milk</span></div>}
        </div>
        <p className="ar-small">Illustrative plate. Follow portion guidance from your care team.</p>
        <ul className="ar-act-plate-examples">
          {guide.plateGroups.map(group => <li key={group.id} data-plate-group={group.id}>
            <b>{group.label}</b><p>{group.foods.join(" · ")}</p>
          </li>)}
        </ul>
      </section>}
      {ladder.length > 0 && <section className="ar-act-protein">
        <h3 className="ar-h2">Protein ladder <span>(approx. per serving)</span></h3>
        {discussionExamples.length > 0 && <p className="ar-small">Reference values for comparison. Ask your care team to confirm your portions.</p>}
        <ul>
          {ladder.map(food => <li key={food.foodId}>
            <span title={food.label}><b>{shortFoodLabel(food.label)}</b> · <span className="ar-act-protein-serving">
              {food.servingLabel ? `${food.servingLabel} (${grams.format(food.servingGrams)} g)` : `${grams.format(food.servingGrams)} g serving`}
            </span></span>
            <div className="ar-act-protein-track">
              <div className="ar-act-protein-bar" style={{ width: `${food.proteinGrams / highestProtein * 100}%` }}>
                <strong>{grams.format(food.proteinGrams)} g</strong>
              </div>
            </div>
          </li>)}
        </ul>
      </section>}
    </div>}
    {lists.some(list => list.options.length > 0) && <div className="ar-card-grid ar-flow-block" data-ar-grid>
      {lists.filter(list => list.options.length > 0).map(list => <section className={`ar-card ar-panel ar-panel-${list.tone}`} key={list.title}>
        <h3 className="ar-card-head"><ReportIcon name={list.icon}/>{list.title}</h3>
        <ul>{list.options.map(({ text }, index) => <li key={index}>{text}</li>)}</ul>
      </section>)}
    </div>}
  </>;
}
