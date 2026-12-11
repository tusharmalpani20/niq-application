import { z } from "zod";

export const APPROVED_REPORT_FORMAT = "approved_niq";

const id = z.string().min(1).max(200);
const text = z.string().max(12000);
const label = z.string().trim().min(1).max(600);
const day = z.number().int().min(1).max(28);
const cycleDays = z.literal([14, 21, 28]);
const lossPercent = z.number().min(0).max(100);
const range = z.object({ min: z.number().nonnegative(), max: z.number().nonnegative() })
  .refine(({ min, max }) => min <= max, "Target bounds must be ordered");
const target = z.object({ perKg: range, perDay: range });
const foodGuideItem = z.object({ text: z.string().trim().min(1).max(240), sourceId: id });
const reportFoodExclusions = [
  "milk", "lactose", "gluten", "wheat", "soy", "egg", "fish", "shellfish", "peanut", "tree_nut", "sesame",
  "lentils", "mung_bean", "chickpea", "pea", "rice", "oats", "pumpkin", "carrot", "green_bean", "chicken",
  "potato", "banana", "spinach", "zucchini", "butternut_squash", "quinoa",
] as const;
export type ApprovedFoodExclusion = typeof reportFoodExclusions[number];

const approvedFoodGuideSchema = z.object({
  allergyStatus: z.enum(["none_reported", "recorded", "unknown", "unresolved"]),
  exclusions: z.array(z.enum(reportFoodExclusions)).max(reportFoodExclusions.length).optional(),
  plateGroups: z.array(z.object({
    id: z.enum(["protein", "starch", "vegetables"]),
    label: z.string().trim().min(1).max(80),
    foods: z.array(z.string().trim().min(1).max(100)).min(1).max(4),
  })).max(3),
  proteinLadder: z.array(z.object({
    foodId: id,
    label: z.string().trim().min(1).max(100),
    servingGrams: z.number().positive().max(1000),
    servingLabel: z.string().trim().min(1).max(80).optional(),
    proteinGrams: z.number().nonnegative(),
    sourceId: id,
  }).refine(food => food.proteinGrams <= food.servingGrams, { path: ["proteinGrams"], message: "Protein weight exceeds serving weight" })).max(8),
  eatMore: z.array(foodGuideItem).max(8),
  discussionExamples: z.array(foodGuideItem).max(8).optional(),
  limit: z.array(foodGuideItem).max(8),
  careNotes: z.array(foodGuideItem).max(6).optional(),
  sources: z.array(z.object({
    id,
    title: z.string().trim().min(1).max(400),
    url: z.url({ protocol: /^https?$/ }).max(2048).optional(),
  })).max(24),
}).superRefine((guide, context) => {
  const sourceIds = new Set(guide.sources.map(source => source.id));
  if (sourceIds.size !== guide.sources.length) context.addIssue({ code: "custom", path: ["sources"], message: "Food source IDs must be unique" });
  for (const key of ["proteinLadder", "eatMore", "discussionExamples", "limit", "careNotes"] as const) {
    guide[key]?.forEach(({ sourceId }, index) => {
      if (!sourceIds.has(sourceId)) context.addIssue({ code: "custom", path: [key, index, "sourceId"], message: "Food source is missing" });
    });
  }
});

/** Only approved display data crosses the Scoring boundary. */
export const approvedReportSectionsSchema = z.object({
  version: z.literal(1),
  productPhaseMap: z.object({
    commonProducts: z.array(label).max(20),
    /** Older generated reports stored a single surgery product with an implicit arrow. */
    surgicalProduct: label.optional(),
    surgicalProducts: z.array(label).max(120).optional(),
    showSurgicalMarker: z.boolean().optional(),
    phases: z.array(z.object({
      stage: z.enum(["pre_conditioning", "during_treatment", "post_treatment"]),
      products: z.array(label).max(120),
      duration: text.optional(),
      hideCurrentMarker: z.literal(true).optional(),
    })).min(1).max(3).refine(phases => new Set(phases.map(phase => phase.stage)).size === phases.length,
      "Each treatment phase can appear once"),
  }).optional(),
  otherSupplements: z.object({
    entries: z.array(z.object({
      id,
      nutrient: z.string().min(1).max(180),
      reason: z.string().min(1).max(2000).optional(),
      action: z.string().min(1).max(2000).optional(),
      referenceIds: z.array(id).max(20),
    })).max(60),
    references: z.array(z.object({
      id,
      number: z.string().min(1).max(20),
      text: z.string().min(1).max(2000),
    })).max(100),
  }).optional(),
  monitoring: z.object({
    beforeTreatment: z.literal(true).optional(),
    steps: z.array(z.object({
      key: z.enum(["counselling", "oral", "enteral", "parenteral"]),
      guidance: label.optional(),
      trigger: label.optional(),
      included: z.boolean().optional(),
      referenceIds: z.array(id).max(100).optional(),
    })).max(4),
    measurements: z.array(z.object({
      id,
      parameter: label,
      baseline: label.optional(),
      followUp: label.optional(),
      trigger: label.optional(),
      referenceIds: z.array(id).max(100).optional(),
    })).max(30),
    treatmentChecks: z.array(z.object({
      id,
      treatmentLabel: label,
      effect: label.optional(),
      checks: z.array(text.min(1)),
      escalations: z.array(text.min(1)),
      referenceIds: z.array(id).max(100).optional(),
    })).optional(),
    checklist: z.array(z.object({ id, label })).max(15),
  }).optional(),
  nutritionTargets: z.object({
    weightKg: z.number().positive(),
    weightBasis: z.enum(["actual", "adjusted"]),
    energy: target.optional(),
    protein: target.optional(),
    fluid: target.optional(),
    notes: z.array(text).max(30),
  }).optional(),
  glimBmi: z.object({
    band: z.enum(["severe_low_bmi", "moderate_low_bmi", "not_low_bmi"]),
    bmi: z.number().positive(),
    ageYears: z.number().int().min(0).max(130),
  }).optional(),
  glimCriteria: z.object({
    inflammation: z.enum(["met", "likely", "not_recorded"]),
    muscleMass: z.enum(["met", "not_recorded"]),
    foodIntake: z.enum(["met", "normal", "not_recorded"]),
  }).optional(),
  cachexia: z.object({
    band: z.enum(["at_risk", "pre_cachexia", "cachexia", "refractory"]),
    lossPercent,
    cutoffs: z.object({
      from: z.number().positive().max(100),
      through: z.number().positive().max(100),
    }).refine(cutoffs => cutoffs.from < cutoffs.through).optional(),
  }).optional(),
  weightProjection: z.object({
    horizonDays: z.literal(14),
    lossPercent,
    baselineWeightKg: z.number().positive(),
    projectedWeightKg: z.number().nonnegative(),
  }).optional(),
  cycle: z.object({
    days: cycleDays,
    overview: text,
    phases: z.array(z.object({ label, startDay: day, endDay: day })).min(1).max(4),
    sections: z.array(z.object({
      id, title: label, note: text.optional(),
      panels: z.array(z.object({ heading: label, guidance: text })).min(1).max(5),
    })).max(100),
    windows: z.array(z.object({
      label, startDay: z.number().int().min(0).max(28), endDay: z.number().int().min(0).max(28),
      classLabel: label, phase: label, qualifier: z.enum(["peak", "about", "from", "from about"]).optional(),
    })).max(200).optional(),
    phaseEffects: z.array(z.object({
      phase: label, label, classLabel: label,
    })).max(200).optional(),
    actions: z.array(z.object({
      phase: label, label, text, referenceIds: z.array(id).max(100),
    })).max(30).optional(),
    referenceIds: z.array(id).max(100),
  }).optional(),
  drugClassRows: z.array(z.object({
    id, classId: id.nullable(), classLabel: label, treatmentTypeId: id, effect: label,
    riskDots: z.literal([1, 2, 3]).nullable(),
    frequencyBasis: text.optional(),
    intervention: text, escalation: text, actionOwner: text, rationale: text,
    referenceIds: z.array(id).max(100),
  })).max(500),
  references: z.array(z.object({
    id, text, url: z.url({ protocol: /^https?$/ }).max(2048).optional(),
  })).max(500),
});

export const approvedReportEditorialSchema = z.object({
  headline: label.optional(),
  priorities: z.array(z.object({
    // Rule-backed entries keep the role and its action together. Older reports
    // already issued with a separate owner label continue to display it.
    title: label, why: text.min(1), action: text.min(1), owner: label.optional(),
    evidenceIds: z.array(id).min(1).max(20),
  })).max(5),
  clinicianManagement: z.array(z.object({
    rowId: id,
    lines: z.array(z.string().min(1).max(260)).min(1).max(4),
  })).max(500).optional(),
  foodGuide: approvedFoodGuideSchema.optional(),
  patientPlan: z.object({
    habits: z.array(z.object({
      text: z.string().min(1).max(200),
      evidenceIds: z.array(id).min(1).max(8),
    })).max(5),
    symptoms: z.array(z.object({
      title: z.string().min(1).max(48),
      text: z.string().min(1).max(240),
      evidenceIds: z.array(id).min(1).max(8),
    })).max(6),
  }).optional(),
});

export type ApprovedReportSections = z.infer<typeof approvedReportSectionsSchema>;
export type ApprovedReportEditorial = z.infer<typeof approvedReportEditorialSchema>;
export type ApprovedFoodGuide = z.infer<typeof approvedFoodGuideSchema>;
