"use client";

import { useState } from "react";
import { brand } from "@/lib/brand";

// Makes a progress image for Instagram stories (1080x1920) and opens the phone's
// share sheet. Nothing is uploaded: the image is drawn on the phone.
type Props = { name: string; kgChange: number | null; workouts: number; streak: number; weeks: number };

export default function ShareCard(p: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function make() {
    setBusy(true);
    setMsg("");
    try {
      await document.fonts.ready;
      const c = document.createElement("canvas");
      c.width = 1080;
      c.height = 1920;
      const g = c.getContext("2d")!;
      const css = getComputedStyle(document.documentElement);
      const accent = css.getPropertyValue("--brand-accent").trim() || brand.colors.accent;
      const display = css.getPropertyValue("--font-display").trim() || "Impact";
      const sans = css.getPropertyValue("--font-geist-sans").trim() || "Arial";
      g.fillStyle = brand.colors.bg;
      g.fillRect(0, 0, 1080, 1920);
      const grad = g.createRadialGradient(900, 200, 50, 900, 200, 900);
      grad.addColorStop(0, `${accent}55`);
      grad.addColorStop(1, "transparent");
      g.fillStyle = grad;
      g.fillRect(0, 0, 1080, 1920);

      g.fillStyle = accent;
      g.font = `64px ${display}`;
      g.fillText(brand.name, 90, 190);
      g.fillStyle = "#fff";
      g.font = `150px ${display}`;
      g.fillText("MY PROGRESS", 90, 470);
      g.fillStyle = brand.colors.muted;
      g.font = `48px ${sans}`;
      g.fillText(`${p.name} · ${p.weeks} week${p.weeks === 1 ? "" : "s"} in`, 90, 560);

      const rows: [string, string][] = [];
      if (p.kgChange !== null && p.kgChange !== 0) rows.push([`${p.kgChange > 0 ? "+" : ""}${p.kgChange} kg`, p.kgChange < 0 ? "lost" : "gained"]);
      rows.push([String(p.workouts), "workouts done"]);
      rows.push([`${p.streak}`, "day streak 🔥"]);
      rows.forEach(([big, small], n) => {
        const y = 860 + n * 330;
        g.fillStyle = accent;
        g.font = `220px ${display}`;
        g.fillText(big, 90, y);
        g.fillStyle = "#fff";
        g.font = `56px ${sans}`;
        g.fillText(small, 90, y + 80);
      });
      g.fillStyle = brand.colors.muted;
      g.font = `44px ${sans}`;
      g.fillText(brand.instagram ? `Coached by @${brand.instagram}` : `Coached by ${brand.name}`, 90, 1800);

      const blob: Blob = await new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("png"))), "image/png"));
      const file = new File([blob], "my-progress.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My progress" });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "my-progress.png";
        a.click();
        setMsg("Saved to your downloads. Post it to your story!");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg("Couldn't make the image on this phone.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn w-full" onClick={make} disabled={busy}>
        {busy ? "Making your card…" : "📸 Share my progress card"}
      </button>
      {msg && <p className="mt-2 text-center text-sm text-muted">{msg}</p>}
    </div>
  );
}
