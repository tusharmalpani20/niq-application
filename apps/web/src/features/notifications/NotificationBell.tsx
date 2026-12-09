import { ArrowUpRight, Bell, ClipboardCheck, ClipboardList, Download, Eye, FileCheck2, FilePenLine, LoaderCircle, Trash2, TriangleAlert, UserRoundCheck, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Inbox, InboxItem } from "./notification-api";
import { dismissAllNotifications, dismissNotification, getInbox, markAllNotificationsRead, markNotificationRead, NotificationRequestError, safeNotificationHref } from "./notification-api";
import { useWorkspaceEvents } from "./useWorkspaceEvents";
import { disablePush, enablePush, getPushState } from "./push-api";
import { downloadGeneratedReportPdf } from "../assessments/generated-report-api";

const notificationIcons: Record<string, LucideIcon> = {
  REVIEW_AVAILABLE: ClipboardList,
  REVIEW_ASSIGNED: ClipboardList,
  REVIEW_COMPLETED: ClipboardCheck,
  REPORT_READY: FileCheck2,
  REVIEW_RETURNED: FilePenLine,
  CORRECTION_ASSIGNED: FilePenLine,
  OWNER_TRANSFERRED: UserRoundCheck,
  SCORING_FAILED: TriangleAlert,
  SCAN_FAILED: TriangleAlert,
};
const notificationDateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true,
});
const itemActionClass = "grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50";

type PdfAction = { itemId: string; status: "downloading" } | { itemId: string; status: "failed"; message: string };

export function NotificationBell({ organizationId, onNavigate }: { organizationId: string; onNavigate: (to: string) => void }) {
  useWorkspaceEvents(organizationId);
  const [inbox, setInbox] = useState<Inbox>({ items: [], unreadCount: 0 });
  const [readyToasts, setReadyToasts] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pdfAction, setPdfAction] = useState<PdfAction | null>(null);
  const [pushState, setPushState] = useState<"unavailable" | "unsupported" | "enabled" | "disabled">("unavailable");
  const [pushBusy, setPushBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const requestSequence = useRef(0);
  const seenReadyIds = useRef<Set<string> | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const readyToast = readyToasts[0];

  const reload = useCallback(async () => {
    const sequence = ++requestSequence.current;
    try {
      const next = await getInbox(organizationId);
      if (sequence !== requestSequence.current) return;
      const ready = next.items.filter(item => item.kind === "REPORT_READY");
      const seen = seenReadyIds.current;
      // The initial inbox establishes a baseline so old unread alerts stay in the bell without replaying as toasts.
      if (!seen) {
        seenReadyIds.current = new Set(ready.map(item => item.id));
      } else if (document.visibilityState === "visible") {
        const fresh = ready.filter(item => !item.readAt && !!item.reportReference && !seen.has(item.id)).reverse();
        for (const item of fresh) seen.add(item.id);
        if (fresh.length) setReadyToasts(current => [...current, ...fresh]);
      }
      setInbox(next); setError(null); setLoading(false);
    } catch (cause) {
      if (sequence === requestSequence.current) {
        if (cause instanceof NotificationRequestError && [401, 403].includes(cause.status)) setInbox({ items: [], unreadCount: 0 });
        setError(cause instanceof Error ? cause.message : "Notifications could not be loaded."); setLoading(false);
      }
    }
  }, [organizationId]);

  useEffect(() => {
    if (!readyToast) return;
    const timer = window.setTimeout(() => setReadyToasts(current => current.slice(1)), 12_000);
    return () => window.clearTimeout(timer);
  }, [readyToast]);

  useEffect(() => {
    void reload();
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("niq-notifications");
      channel.current.onmessage = event => { if (event.data?.organizationId === organizationId) void reload(); };
    }
    const onWorkspaceChange = (event: Event) => {
      const scope = (event as CustomEvent<{ scope?: string }>).detail?.scope;
      if (scope === "notification" || scope === "assessment" || scope === "organization") void reload();
    };
    window.addEventListener("niq:workspace-change", onWorkspaceChange);
    // An idle live connection can miss a change while the workspace is still open.
    const catchUp = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, 10_000);
    return () => {
      requestSequence.current++;
      window.clearInterval(catchUp);
      window.removeEventListener("niq:workspace-change", onWorkspaceChange);
      channel.current?.close();
      channel.current = null;
    };
  }, [reload]);

  useEffect(() => {
    if (!open) return;
    void getPushState(organizationId).then(setPushState).catch(() => setPushState("unavailable"));
    const onOutside = (event: PointerEvent) => { if (root.current && !root.current.contains(event.target as Node)) setOpen(false); };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); button.current?.focus(); }
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => { document.removeEventListener("pointerdown", onOutside); document.removeEventListener("keydown", onEscape); };
  }, [open, organizationId]);

  async function togglePush() {
    if (pushBusy) return;
    setPushBusy(true); setError(null);
    try {
      if (pushState === "enabled") { await disablePush(organizationId); setPushState("disabled"); }
      else { await enablePush(organizationId); setPushState("enabled"); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Push notifications could not be changed."); }
    finally { setPushBusy(false); }
  }

  async function mutate(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try { await action(); await reload(); channel.current?.postMessage({ organizationId }); } catch (cause) {
      if (cause instanceof NotificationRequestError && [401, 403].includes(cause.status)) setInbox({ items: [], unreadCount: 0 });
      setError(cause instanceof Error ? cause.message : "The notification could not be updated.");
    }
    finally { setBusy(false); }
  }

  async function openItem(id: string, href: string | null, readAt: string | null) {
    if (!readAt) await mutate(() => markNotificationRead(organizationId, id));
    if (href) { setOpen(false); onNavigate(href); }
  }

  async function downloadReport(itemId: string, reference: string) {
    if (pdfAction?.status === "downloading") return;
    setPdfAction({ itemId, status: "downloading" });
    try {
      await downloadGeneratedReportPdf(organizationId, reference);
      setPdfAction(null);
    } catch (cause) {
      setPdfAction({ itemId, status: "failed", message: cause instanceof Error ? cause.message : "The PDF could not be downloaded." });
    }
  }

  return <div className="notification-bell relative shrink-0" ref={root}>
    <button ref={button} type="button" aria-label={`Notifications${inbox.unreadCount ? `, ${inbox.unreadCount} unread` : ""}`} aria-expanded={open} aria-controls="notification-inbox" className="peer relative grid size-9 place-items-center rounded-full text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => { setOpen((current) => !current); if (!open) void reload(); }}>
      <Bell className="size-[18px]" aria-hidden="true" />
      {inbox.unreadCount > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground">{inbox.unreadCount > 99 ? "99+" : inbox.unreadCount}</span>}
    </button>
    {!open && <span aria-hidden="true" className="pointer-events-none absolute right-0 top-[calc(100%+.4rem)] z-50 rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 shadow-sm transition-opacity peer-hover:opacity-100 peer-focus-visible:opacity-100">Notifications</span>}
    {open && <section id="notification-inbox" aria-label="Notifications" className="absolute right-0 top-[calc(100%+.75rem)] z-50 flex h-[min(28rem,65dvh)] w-96 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-xl">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-base font-semibold">Notifications</h2>
        <div className="flex items-center gap-2 text-xs">
          {inbox.unreadCount > 0 && <button type="button" disabled={busy} className="text-primary hover:underline disabled:opacity-50" onClick={() => void mutate(() => markAllNotificationsRead(organizationId))}>Mark all read</button>}
          {inbox.items.length > 0 && <button type="button" disabled={busy} className="text-muted-foreground hover:underline disabled:opacity-50" onClick={() => void mutate(() => dismissAllNotifications(organizationId))}>Clear all</button>}
        </div>
      </div>
      {pushState !== "unavailable" && <div className="shrink-0 border-b border-border px-4 py-2 text-xs text-muted-foreground">
        {pushState === "unsupported" ? "Push alerts need a secure connection. On iPhone, add NIQ to your Home Screen and open it there." :
          <button type="button" disabled={pushBusy} className="text-primary hover:underline disabled:opacity-50" onClick={() => void togglePush()}>{pushBusy ? "Updating push alerts…" : pushState === "enabled" ? "Turn off push alerts on this device" : "Turn on push alerts on this device"}</button>}
      </div>}
      {error && <div role="alert" className="border-b border-border px-4 py-2 text-sm text-destructive">{error} <button type="button" className="underline" onClick={() => void reload()}>Retry</button></div>}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {inbox.items.length === 0 && !error && <p className="grid h-full place-items-center px-4 text-center text-sm text-muted-foreground">{loading ? "Loading notifications…" : "No notifications yet."}</p>}
        {inbox.items.length > 0 && <ul className="space-y-2">
          {inbox.items.map(item => {
            const href = safeNotificationHref(item.href);
            const Icon = notificationIcons[item.kind] ?? Bell;
            const unread = !item.readAt;
            const reportReference = item.reportReference;
            const iconStyle = Icon === TriangleAlert ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-brand-ink";
            const downloadState = pdfAction?.itemId === item.id ? pdfAction : null;
            const downloadLabel = downloadState?.status === "downloading" ? "Downloading PDF" : "Download PDF";
            return <li key={item.id} className={`relative rounded-xl border ${unread ? "border-primary/25 bg-primary/5" : "border-border bg-card"}`}>
              <button type="button" disabled={busy || !href} className="group flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default" onClick={() => void openItem(item.id, href, item.readAt)}>
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${iconStyle}`} aria-hidden="true"><Icon size={16} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-h-5 items-center gap-1.5 pr-24 text-sm font-semibold leading-snug text-foreground">{item.title}
                    {href && <><ArrowUpRight size={13} className="shrink-0 text-muted-foreground group-hover:text-brand-ink" aria-hidden="true" /><span className="sr-only">Open assessment</span></>}
                    {unread && <><span className="sr-only">Unread</span><span aria-hidden="true" className="size-1.5 shrink-0 self-center rounded-full bg-primary" /></>}
                  </span>
                  <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">{item.body}</span>
                  <time className="mt-2 block text-right text-xs tabular-nums text-muted-foreground" dateTime={item.createdAt}>{notificationDateTime.format(new Date(item.createdAt))}</time>
                </span>
              </button>
              <div className="absolute right-1 top-1 flex gap-0.5">
                {unread && <button type="button" disabled={busy} title="Mark as read" aria-label={`Mark ${item.title} as read`} className={itemActionClass} onClick={() => void mutate(() => markNotificationRead(organizationId, item.id))}><Eye size={16} aria-hidden="true" /></button>}
                {reportReference && <button type="button" disabled={pdfAction?.status === "downloading"} title={downloadLabel} aria-label={`${downloadLabel} for ${reportReference}`} className={itemActionClass} onClick={() => void downloadReport(item.id, reportReference)}>
                  {downloadState?.status === "downloading" ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                </button>}
                <button type="button" disabled={busy} title="Clear notification" aria-label={`Clear ${item.title}`} className={itemActionClass} onClick={() => void mutate(() => dismissNotification(organizationId, item.id))}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
              {downloadState?.status === "failed" && <p role="alert" className="px-2.5 pb-2 text-xs text-destructive">{downloadState.message}</p>}
            </li>;
          })}
        </ul>}
      </div>
    </section>}
    {readyToast && createPortal(<div className="pointer-events-none fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex justify-end sm:inset-x-5">
      <div className="pointer-events-auto flex w-full max-w-96 items-start gap-3 rounded-xl border border-primary/30 bg-background p-3 shadow-xl">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-brand-ink" aria-hidden="true"><FileCheck2 size={18} /></span>
        <div className="min-w-0 flex-1">
          <div role="status"><p className="text-sm font-semibold">{readyToast.title}</p><p className="mt-0.5 text-sm text-muted-foreground">{readyToast.body}</p></div>
          <button type="button" className="mt-1.5 text-sm font-semibold text-brand-ink hover:underline focus-visible:outline-2 focus-visible:outline-ring" onClick={() => {
            setReadyToasts(current => current.slice(1));
            void openItem(readyToast.id, safeNotificationHref(readyToast.href), readyToast.readAt);
          }}>Open assessment</button>
        </div>
        <button type="button" className={itemActionClass} aria-label="Dismiss PDF ready toast" onClick={() => setReadyToasts(current => current.slice(1))}><X size={16} aria-hidden="true" /></button>
      </div>
    </div>, document.body)}
  </div>;
}
