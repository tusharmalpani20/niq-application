/** One catalog supplies every delivery channel. Clinical details stay behind sign-in. */
export const notificationKinds = [
  "REVIEW_AVAILABLE", "REVIEW_ASSIGNED", "REVIEW_RETURNED", "CORRECTION_ASSIGNED",
  "REVIEW_COMPLETED", "REPORT_READY", "OWNER_TRANSFERRED", "SCORING_FAILED", "SCAN_FAILED",
] as const;
export type NotificationKind = typeof notificationKinds[number];

type Message = { title: string; body: string };
type Template = { inApp: (reference: string) => Message; push: Message };

const templates: Record<NotificationKind, Template> = {
  REVIEW_AVAILABLE: {
    inApp: reference => ({ title: "Ready for review", body: `${reference} is waiting in the clinical review queue.` }),
    push: { title: "Review available", body: "A clinical review is ready in NIQ." },
  },
  REVIEW_ASSIGNED: {
    inApp: reference => ({ title: "Review assigned", body: `You've been assigned to review ${reference}.` }),
    push: { title: "Review assigned", body: "You have a clinical review in NIQ." },
  },
  REVIEW_RETURNED: {
    inApp: reference => ({ title: "Corrections requested", body: `Update ${reference} and send it back for review.` }),
    push: { title: "Corrections requested", body: "An assessment needs your attention in NIQ." },
  },
  CORRECTION_ASSIGNED: {
    inApp: reference => ({ title: "Corrections assigned", body: `You're now responsible for correcting ${reference}.` }),
    push: { title: "Corrections assigned", body: "An assessment needs your attention in NIQ." },
  },
  REVIEW_COMPLETED: {
    inApp: reference => ({ title: "Assessment approved", body: `See the final clinical review for ${reference}.` }),
    push: { title: "Review completed", body: "A clinical review is complete in NIQ." },
  },
  REPORT_READY: {
    inApp: reference => ({ title: "PDF ready", body: `The report for ${reference} is ready to download.` }),
    push: { title: "PDF ready", body: "An assessment report is ready to download in NIQ." },
  },
  OWNER_TRANSFERRED: {
    inApp: reference => ({ title: "Assessment assigned", body: `You're now responsible for ${reference}.` }),
    push: { title: "Assessment assigned", body: "You have an assessment to work on in NIQ." },
  },
  SCORING_FAILED: {
    inApp: reference => ({ title: "Scoring stopped", body: `Open ${reference} to check why scoring didn't finish.` }),
    push: { title: "Scoring needs attention", body: "An assessment needs your attention in NIQ." },
  },
  SCAN_FAILED: {
    inApp: reference => ({ title: "Vital IQ needs attention", body: `Check the Vital IQ measurement on ${reference}.` }),
    push: { title: "Vital IQ needs attention", body: "An assessment needs your attention in NIQ." },
  },
};

export function notificationMessage(kind: NotificationKind, channel: "inApp" | "push", reference: string): Message {
  return channel === "push" ? templates[kind].push : templates[kind].inApp(reference);
}
