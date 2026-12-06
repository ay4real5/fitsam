"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// One row per exercise: record or pick a video on the phone and it uploads with
// a progress bar. Every client's workout uses it automatically.

function put(url: string, file: File, onProgress: (p: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", file.type);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(String(x.status))));
    x.onerror = () => reject(new Error("network"));
    x.send(file);
  });
}

export default function VideoLibrary({ names, have }: { names: string[]; have: Record<string, string> }) {
  const router = useRouter();
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [err, setErr] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [extra, setExtra] = useState("");
  const [custom, setCustom] = useState<string[]>([]);

  async function upload(name: string, file?: File) {
    if (!file) return;
    setErr((e) => ({ ...e, [name]: "" }));
    if (file.size > 100 * 1024 * 1024) return setErr((e) => ({ ...e, [name]: "Over 100 MB. Trim it to 10–20 seconds." }));
    try {
      setProgress((p) => ({ ...p, [name]: 0.01 }));
      const sign = await fetch("/api/coach/video/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type: file.type || "video/mp4" }),
      }).then((r) => r.json());
      if (!sign.path) throw new Error(sign.error || "sign");
      await put(sign.upload ?? sign.local, file, (f) => setProgress((p) => ({ ...p, [name]: f })));
      const ok = await fetch("/api/coach/video/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, path: sign.path }),
      });
      if (!ok.ok) throw new Error("save");
      router.refresh();
    } catch {
      setErr((e) => ({ ...e, [name]: "Upload failed. Try again on Wi-Fi." }));
    } finally {
      setProgress((p) => ({ ...p, [name]: 0 }));
    }
  }

  async function removeVideo(name: string) {
    if (!confirm(`Remove the video for ${name}?`)) return;
    await fetch("/api/coach/video/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, remove: true }),
    });
    router.refresh();
  }

  const all = [...new Set([...custom, ...names])];
  const shown = all.filter((n) => n.toLowerCase().includes(q.toLowerCase()));
  const count = all.filter((n) => have[n]).length;

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-accent" style={{ width: `${(count / Math.max(1, all.length)) * 100}%` }} />
        </div>
        <span className="text-sm text-muted">
          {count}/{all.length} filmed
        </span>
      </div>
      <input className="field mt-4" placeholder="Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
        {shown.map((name) => {
          const p = progress[name] ?? 0;
          return (
            <li key={name} className="p-3">
              <div className="flex items-center gap-3">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${have[name] ? "bg-accent" : "bg-line"}`} />
                <span className="min-w-0 flex-1 truncate">{name}</span>
                {have[name] && (
                  <>
                    <a href={have[name]} target="_blank" rel="noreferrer" className="text-sm text-accent underline">Watch</a>
                    <button type="button" className="text-sm text-muted underline" onClick={() => removeVideo(name)}>Remove</button>
                  </>
                )}
                <label className={`btn !px-3 !py-1.5 text-sm ${have[name] ? "btn-ghost" : ""} cursor-pointer`}>
                  {p ? `${Math.round(p * 100)}%` : have[name] ? "Replace" : "🎥 Add"}
                  <input type="file" accept="video/*" capture="environment" className="sr-only" disabled={p > 0} onChange={(e) => upload(name, e.target.files?.[0])} />
                </label>
              </div>
              {p > 0 && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full bg-accent transition-all" style={{ width: `${p * 100}%` }} />
                </div>
              )}
              {err[name] && <p className="mt-1 text-sm text-red-400">{err[name]}</p>}
            </li>
          );
        })}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = extra.trim();
          if (n) setCustom((c) => [n, ...c]);
          setExtra("");
        }}
      >
        <input className="field flex-1" placeholder="Add another exercise name" value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={80} />
        <button className="btn btn-ghost !px-4">Add</button>
      </form>
    </div>
  );
}
