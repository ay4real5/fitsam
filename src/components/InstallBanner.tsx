"use client";

import { useState, useSyncExternalStore } from "react";
import { brand } from "@/lib/brand";

// Web first, app second: once someone is using the site, nudge them to put it
// on their home screen. Android/Chrome gets a real Install button; iPhone gets
// the Share > Add to Home Screen steps; Instagram's in-app browser can't install,
// so it says to open the link in the phone's browser first.

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Kind = "server" | "installed" | "ios" | "inapp" | "other";

const DISMISS_KEY = "install-dismissed";
let deferred: BIP | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BIP;
    listeners.forEach((l) => l());
  });
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function kind(): Kind {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) return "installed";
  const ua = navigator.userAgent;
  if (/Instagram|FBAN|FBAV|TikTok/i.test(ua)) return "inapp";
  if (/iPhone|iPad|iPod/.test(ua)) return "ios";
  return "other";
}

function recentlyDismissed(): boolean {
  const t = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return Date.now() - t < 5 * 86_400_000;
}

export default function InstallBanner() {
  const k = useSyncExternalStore(subscribe, kind, () => "server" as Kind);
  const canPrompt = useSyncExternalStore(subscribe, () => deferred !== null, () => false);
  const dismissedStored = useSyncExternalStore(subscribe, recentlyDismissed, () => true);
  const [closed, setClosed] = useState(false);

  if (k === "server" || k === "installed" || dismissedStored || closed) return null;
  if (k === "other" && !canPrompt) return null;

  const close = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setClosed(true);
  };

  return (
    <div className="mx-auto mb-4 w-full max-w-xl px-4">
      <div className="flex items-start gap-3 rounded-2xl border border-accent/50 bg-accent/10 p-4">
        <span className="mt-0.5 text-2xl" aria-hidden="true">📲</span>
        <div className="flex-1 text-sm">
          <p className="font-semibold">Put {brand.name} on your home screen</p>
          {k === "inapp" && (
            <p className="mt-1 text-muted">
              You&rsquo;re inside Instagram. Tap <b>⋯</b> (top right) → <b>Open in browser</b>, then add it to your home screen.
            </p>
          )}
          {k === "ios" && (
            <p className="mt-1 text-muted">
              Tap <b>Share</b> <span aria-hidden="true">⬆︎</span> at the bottom of Safari, then <b>Add to Home Screen</b>. It opens like an app.
            </p>
          )}
          {canPrompt && k !== "ios" && k !== "inapp" && (
            <button
              type="button"
              className="btn mt-2 !px-4 !py-2 text-sm"
              onClick={async () => {
                await deferred?.prompt();
                deferred = null;
                close();
              }}
            >
              Install the app
            </button>
          )}
        </div>
        <button type="button" onClick={close} aria-label="Not now" className="text-muted">
          ✕
        </button>
      </div>
    </div>
  );
}
