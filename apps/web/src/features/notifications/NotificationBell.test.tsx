import { expect, test } from "bun:test";
import { JSDOM } from "jsdom";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { NotificationBell } from "./NotificationBell";
import type { InboxItem } from "./notification-api";

test("a newly ready PDF increments the bell and shows one toast without replaying old alerts", async () => {
  const dom = new JSDOM("<div id='root'></div>", { url:"http://localhost/", pretendToBeVisual:true });
  function readyItem(reference: string): InboxItem {
    return { id:reference, kind:"REPORT_READY", title:"PDF ready", body:`The report for ${reference} is ready to download.`,
      href:`/assessments/${reference}`, reportReference:reference, createdAt:"2026-12-09T10:30:00Z", readAt:null };
  }
  let items = [readyItem("ASM-000001")];
  const values = {
    window:dom.window, document:dom.window.document, navigator:dom.window.navigator, CustomEvent:dom.window.CustomEvent, EventSource:undefined, BroadcastChannel:undefined,
    IS_REACT_ACT_ENVIRONMENT:true, fetch:async()=>Response.json({items, unreadCount:items.length}),
  };
  const previous = Object.fromEntries(Object.keys(values).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const [key,value] of Object.entries(values)) Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  const root = createRoot(document.getElementById("root")!);
  const flush = () => new Promise(resolve=>setTimeout(resolve,0));
  const toast = () => document.querySelector('[role="status"]');
  const refreshInbox = () => act(async()=>{
    window.dispatchEvent(new dom.window.CustomEvent("niq:workspace-change",{detail:{scope:"notification"}}));
    await flush();
  });
  try {
    await act(async()=>{root.render(<NotificationBell organizationId="org" onNavigate={()=>{}}/>);await flush();});
    expect(document.querySelector('[aria-label="Notifications, 1 unread"]')).not.toBeNull();
    expect(toast()?.textContent ?? "").toBe("");

    items = [readyItem("ASM-000002"), ...items];
    await refreshInbox();
    expect(document.querySelector('[aria-label="Notifications, 2 unread"]')).not.toBeNull();
    expect(toast()?.textContent).toContain("ASM-000002");

    await act(async()=>{document.querySelector<HTMLButtonElement>('[aria-label="Dismiss PDF ready toast"]')!.click();});
    await refreshInbox();
    expect(toast()?.textContent ?? "").toBe("");
    expect(document.querySelector('[aria-label="Notifications, 2 unread"]')).not.toBeNull();
  } finally {
    await act(async()=>root.unmount());
    dom.window.close();
    for (const [key,value] of Object.entries(previous)) {
      if (value) Object.defineProperty(globalThis,key,value);
      else delete (globalThis as Record<string,unknown>)[key];
    }
  }
});

test("the visible bell catches up after a missed live event and shows the PDF toast once", async () => {
  const dom = new JSDOM("<div id='root'></div>", { url: "http://localhost/", pretendToBeVisual: true });
  const ready: InboxItem = {
    id: "ready", kind: "REPORT_READY", title: "PDF ready", body: "The report for ASM-000002 is ready to download.",
    href: "/assessments/ASM-000002", reportReference: "ASM-000002", createdAt: "2026-12-09T10:30:00Z", readAt: null,
  };
  let items: InboxItem[] = [];
  let catchUp: (() => void) | undefined;
  let requests = 0;
  dom.window.setInterval = (callback: () => void) => { catchUp = callback; return 1; };
  const values = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    CustomEvent: dom.window.CustomEvent, EventSource: undefined, BroadcastChannel: undefined, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async () => { requests++; return Response.json({ items, unreadCount: items.length }); },
  };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const root = createRoot(document.getElementById("root")!);
  const toast = () => document.querySelector('[role="status"]');
  try {
    await act(async () => { root.render(<NotificationBell organizationId="org" onNavigate={() => {}}/>); });
    const initialRequests = requests;
    expect(initialRequests).toBeGreaterThan(0);
    expect(catchUp).toBeDefined();
    items = [ready];
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await act(async () => { catchUp!(); });
    expect(requests).toBe(initialRequests);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    await act(async () => { catchUp!(); });
    expect(document.querySelector('[aria-label="Notifications, 1 unread"]')).not.toBeNull();
    expect(toast()?.textContent).toContain("ASM-000002");
    await act(async () => { document.querySelector<HTMLButtonElement>('[aria-label="Dismiss PDF ready toast"]')!.click(); });
    await act(async () => { catchUp!(); });
    expect(toast()?.textContent ?? "").toBe("");
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value) Object.defineProperty(globalThis, key, value);
      else delete (globalThis as Record<string, unknown>)[key];
    }
  }
});

test("a PDF alert received while switching tabs shows once when the workspace returns", async () => {
  const dom = new JSDOM("<div id='root'></div>", { url: "http://localhost/", pretendToBeVisual: true });
  const ready: InboxItem = {
    id: "ready", kind: "REPORT_READY", title: "PDF ready", body: "The report for ASM-000003 is ready to download.",
    href: "/assessments/ASM-000003", reportReference: "ASM-000003", createdAt: "2026-12-09T10:30:00Z", readAt: null,
  };
  let items: InboxItem[] = [];
  let pending = false;
  let finishFetch: ((response: Response) => void) | undefined;
  const inboxResponse = () => Response.json({ items, unreadCount: items.length });
  const values = {
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator, CustomEvent: dom.window.CustomEvent,
    EventSource: undefined, BroadcastChannel: undefined, IS_REACT_ACT_ENVIRONMENT: true,
    fetch: () => pending ? new Promise<Response>(resolve => { finishFetch = resolve; }) : Promise.resolve(inboxResponse()),
  };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const root = createRoot(document.getElementById("root")!);
  const changeVisibility = (visibilityState: "hidden" | "visible") => {
    Object.defineProperty(document, "visibilityState", { value: visibilityState, configurable: true });
    document.dispatchEvent(new dom.window.Event("visibilitychange"));
  };
  const refreshInbox = () => window.dispatchEvent(new dom.window.CustomEvent("niq:workspace-change", { detail: { scope: "notification" } }));
  const toast = () => document.querySelector('[role="status"]');
  try {
    await act(async () => { root.render(<NotificationBell organizationId="org" onNavigate={() => {}}/>); });
    await act(async () => { pending = true; refreshInbox(); });
    expect(finishFetch).toBeDefined();
    await act(async () => {
      changeVisibility("hidden");
      items = [ready];
      pending = false;
      finishFetch!(inboxResponse());
    });
    expect(document.querySelector('[aria-label="Notifications, 1 unread"]')).not.toBeNull();
    expect(toast()).toBeNull();

    await act(async () => { changeVisibility("visible"); });
    expect(toast()?.textContent).toContain("ASM-000003");
    await act(async () => { document.querySelector<HTMLButtonElement>('[aria-label="Dismiss PDF ready toast"]')!.click(); });
    await act(async () => { refreshInbox(); });
    expect(toast()).toBeNull();
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value) Object.defineProperty(globalThis, key, value);
      else delete (globalThis as Record<string, unknown>)[key];
    }
  }
});
