import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { assessmentRequest } from "./workflow-api";

/** The source approval remains with the original. The new draft needs its own review. */
export function AssessmentDraftCopy({ organizationId, assessmentId }: { organizationId: string; assessmentId: string }) {
  const navigate = useNavigate();
  const requestKey = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function copy() {
    if (busy || !assessmentId) return;
    requestKey.current ??= crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      const result = await assessmentRequest<{ reference: string; notice?: string }>(
        organizationId, `/assessments/${encodeURIComponent(assessmentId)}/copy-draft`, "POST", { requestKey: requestKey.current },
      );
      navigate(`/assessments/${encodeURIComponent(result.reference)}`, { state: { draftCopyNotice: result.notice } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The copy could not be created.");
      setBusy(false);
    }
  }

  return <div className="mb-3 flex flex-wrap items-center gap-3">
    <Button variant="outline" size="sm" isDisabled={busy} onPress={() => { void copy(); }}>
      {busy ? "Copying assessment…" : "Copy to current rules"}
    </Button>
    <span className="text-xs text-muted-foreground">Creates a new draft from the saved answers and original Vital IQ result, if available.</span>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
