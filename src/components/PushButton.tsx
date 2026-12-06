"use client";

import { useState, useSyncExternalStore } from "react";

// "Turn on notifications". Works on Android and desktop straight away; on an
// iPhone only once the app is on the home screen (Apple's rule, iOS 16.4+).

type State = "server" | "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
let state: State = "loading";
let started = false;
const listeners = new Set<() => void>();
const set = (s: State) => {
  state = s;
  listeners.forEach((l) => l());
};

function standalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || Boolean(nav.standalone);
}

async function detect() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return set(ios && !standalone() ? "ios-install" : "unsupported");
  }
  if (Notification.permission === "denied") return set("denied");
  const reg = await navigator.serviceWorker.register("/sw.js");
  const sub = await reg.pushManager.getSubscription();
  set(sub && Notification.permission === "granted" ? "on" : "off");
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (!started) {
    started = true;
    detect().catch(() => set("unsupported"));
  }
  return () => listeners.delete(l);
}

function keyBytes(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export default function PushButton({ who, what }: { who: "coach" | "client"; what: string }) {
  const s = useSyncExternalStore(subscribe, () => state, () => "server" as State);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!KEY || s === "server" || s === "loading" || s === "unsupported") return null;

  async function turnOn() {
    setBusy(true);
    setErr("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return set("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ who, sub: sub.toJSON() }),
      });
      if (!res.ok) throw new Error();
      set("on");
    } catch {
      setErr("Couldn't turn them on. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sub: { endpoint: sub.endpoint } }) });
      await sub.unsubscribe();
    }
    set("off");
    setBusy(false);
  }

  if (s === "on") {
    return (
      <p className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">
        <span>🔔 Notifications on</span>
        <button onClick={turnOff} disabled={busy} className="underline">Turn off</button>
      </p>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
      <span className="text-2xl" aria-hidden="true">🔔</span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">Get notified</p>
        <p className="text-muted">
          {s === "ios-install"
            ? "On iPhone: add this app to your Home Screen first (Share → Add to Home Screen), then open it from there."
            : s === "denied"
              ? "Notifications are blocked. Allow them for this site in your phone's settings."
              : what}
        </p>
        {err && <p className="text-warn">{err}</p>}
      </div>
      {s === "off" && (
        <button onClick={turnOn} disabled={busy} className="btn !px-4 !py-2 text-sm">
          {busy ? "…" : "Turn on"}
        </button>
      )}
    </div>
  );
}
