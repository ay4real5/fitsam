"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { finishWorkout } from "@/app/app/actions";
import type { Session } from "@/lib/starter";
import type { SetLog } from "@/lib/app";

type Props = { session: Session; last: Record<string, string>; videos: Record<string, string> };
type Done = { streak: number; total: number; week: number; target: number };

const setsIn = (dose: string) => Math.max(1, Math.min(8, parseInt(dose, 10) || 3));
const isTimed = (dose: string) => /\bs\b/.test(dose);
const FEELS = ["😫", "😕", "🙂", "💪", "🔥"];

export default function WorkoutPlayer({ session, last, videos }: Props) {
  const key = `workout-${session.title}-${new Date().toDateString()}`;
  const [sets, setSets] = useState<SetLog[][]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (Array.isArray(saved) && saved.length === session.exercises.length) return saved;
    } catch {}
    return session.exercises.map((e) => Array.from({ length: setsIn(e.dose) }, () => ({ kg: null, reps: null })));
  });
  const [i, setI] = useState(0);
  const [restLeft, setRestLeft] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [feel, setFeel] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState("");
  const started = useRef(0);

  useEffect(() => {
    if (!started.current) started.current = Date.now();
  }, []);
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(sets));
  }, [key, sets]);
  useEffect(() => {
    if (restLeft <= 0) return;
    const t = setTimeout(() => {
      if (restLeft === 1) navigator.vibrate?.([200, 100, 200]);
      setRestLeft(restLeft - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [restLeft]);

  const ex = session.exercises[i];
  const timed = isTimed(ex.dose);
  const completed = useMemo(() => sets.flat().filter((s) => s.reps).length, [sets]);
  const total = sets.flat().length;

  function edit(si: number, field: keyof SetLog, v: string) {
    const n = v === "" ? null : Number(v.replace(",", "."));
    setSets((all) => all.map((row, r) => (r !== i ? row : row.map((s, c) => (c === si ? { ...s, [field]: Number.isFinite(n) ? n : null } : s)))));
  }

  function tick(si: number) {
    const s = sets[i][si];
    if (!s.reps) {
      // Tapping ✓ on an empty set fills the target (e.g. "3 × 10–12" -> 10).
      const target = parseInt(ex.dose.split("×")[1] ?? "", 10) || 10;
      edit(si, "reps", String(target));
    }
    setRestLeft(timed ? 30 : 75);
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const res = await finishWorkout({
        title: session.title,
        focus: session.focus,
        exercises: session.exercises.map((e, n) => ({ name: e.name, sets: sets[n] })),
        minutes: Math.round((Date.now() - started.current) / 60000),
        feel: feel ?? undefined,
      });
      localStorage.removeItem(key);
      navigator.vibrate?.(300);
      setDone(res);
    } catch {
      setError("Couldn't save. Check your signal and try again.");
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-6 pt-10 text-center">
        <div className="text-7xl" aria-hidden="true">🏆</div>
        <h1 className="font-display mt-4 text-5xl">Workout done!</h1>
        <p className="mt-2 text-muted">That&rsquo;s workout #{done.total}. Your coach can see it.</p>
        <div className="mt-6 grid w-full grid-cols-2 gap-2">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-display text-4xl text-accent">🔥{done.streak}</p>
            <p className="text-xs text-muted">day streak</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-display text-4xl text-accent">
              {done.week}/{done.target}
            </p>
            <p className="text-xs text-muted">this week</p>
          </div>
        </div>
        {done.week >= done.target && <p className="mt-4 font-semibold">Weekly target hit. That&rsquo;s how results happen. 💪</p>}
        <Link href="/app" className="btn mt-8 w-full">Back to today</Link>
      </main>
    );
  }

  if (finishing) {
    return (
      <main className="mx-auto w-full max-w-xl px-4 pt-6">
        <h1 className="font-display text-4xl">How did that feel?</h1>
        <p className="mt-1 text-muted">
          {completed} of {total} sets logged.
        </p>
        <div className="mt-6 grid grid-cols-5 gap-2" role="radiogroup">
          {FEELS.map((f, n) => (
            <button key={f} type="button" role="radio" aria-checked={feel === n + 1} className="chip !py-4 text-center text-3xl" onClick={() => setFeel(n + 1)}>
              {f}
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
        <div className="mt-8 flex gap-3">
          <button type="button" className="btn btn-ghost" onClick={() => setFinishing(false)} disabled={saving}>← Back</button>
          <button type="button" className="btn flex-1" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save workout"}</button>
        </div>
      </main>
    );
  }

  const video = videos[ex.name];
  return (
    <main className="mx-auto w-full max-w-xl px-4">
      <div className="flex items-center justify-between text-sm text-muted">
        <Link href="/app">✕ Exit</Link>
        <span>
          {session.title} · {i + 1}/{session.exercises.length}
        </span>
      </div>
      <div className="mt-2 flex gap-1">
        {session.exercises.map((_, n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n < i ? "bg-accent" : n === i ? "bg-accent/60" : "bg-line"}`} />
        ))}
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
        {video ? (
          <video key={video} src={video} className="aspect-video w-full bg-black object-cover" autoPlay muted loop playsInline controls />
        ) : (
          <a
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`how to ${ex.name} proper form`)}`}
            target="_blank"
            rel="noreferrer"
            className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-muted"
          >
            <span className="text-4xl">▶︎</span>
            <span className="text-sm">How to do it (opens a video)</span>
          </a>
        )}
      </div>

      <h1 className="font-display mt-4 text-3xl">{ex.name}</h1>
      <p className="text-muted">Target: {ex.dose}</p>
      {last[ex.name] && (
        <p className="mt-2 rounded-xl bg-accent/10 px-3 py-2 text-sm">
          Last time: <b>{last[ex.name]}</b>. {timed ? "Try a few seconds longer." : "Beat it: +1 rep or a little more weight."}
        </p>
      )}

      <div className="mt-4 space-y-2">
        <div className="grid grid-cols-[2rem_1fr_1fr_3rem] gap-2 px-1 text-xs text-muted">
          <span>Set</span>
          <span>{timed ? "" : "kg"}</span>
          <span>{timed ? "seconds" : "reps"}</span>
          <span />
        </div>
        {sets[i].map((s, si) => (
          <div key={si} className="grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2">
            <span className="text-center font-semibold">{si + 1}</span>
            {timed ? (
              <span />
            ) : (
              <input className="field !py-2.5 text-center" inputMode="decimal" aria-label={`Set ${si + 1} kg`} placeholder="kg" value={s.kg ?? ""} onChange={(e) => edit(si, "kg", e.target.value)} />
            )}
            <input className="field !py-2.5 text-center" inputMode="numeric" aria-label={`Set ${si + 1} ${timed ? "seconds" : "reps"}`} placeholder={timed ? "sec" : "reps"} value={s.reps ?? ""} onChange={(e) => edit(si, "reps", e.target.value)} />
            <button
              type="button"
              aria-label={`Set ${si + 1} done`}
              onClick={() => tick(si)}
              className={`h-11 rounded-xl border text-lg ${s.reps ? "border-accent bg-accent text-on-accent" : "border-line"}`}
            >
              ✓
            </button>
          </div>
        ))}
        <button
          type="button"
          className="w-full rounded-xl border border-dashed border-line py-2 text-sm text-muted"
          onClick={() => setSets((all) => all.map((row, r) => (r === i ? [...row, { kg: row.at(-1)?.kg ?? null, reps: null }] : row)))}
        >
          + Add a set
        </button>
      </div>

      {restLeft > 0 && (
        <div className="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-xl px-4">
          <div className="flex items-center gap-3 rounded-2xl border border-accent bg-bg p-3 shadow-2xl">
            <span className="font-display text-3xl text-accent">{restLeft}s</span>
            <span className="flex-1 text-sm text-muted">Rest. Breathe. Next set when it buzzes.</span>
            <button type="button" className="text-sm underline" onClick={() => setRestLeft(0)}>Skip</button>
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-3">
        {i > 0 && <button type="button" className="btn btn-ghost" onClick={() => setI(i - 1)}>←</button>}
        {i < session.exercises.length - 1 ? (
          <button type="button" className="btn flex-1" onClick={() => { setI(i + 1); setRestLeft(0); }}>
            Next exercise →
          </button>
        ) : (
          <button type="button" className="btn flex-1" onClick={() => setFinishing(true)}>
            Finish workout ✓
          </button>
        )}
      </div>
      {session.finisher && i === session.exercises.length - 1 && (
        <p className="mt-3 text-center text-sm text-muted">Then finish with: {session.finisher}</p>
      )}
    </main>
  );
}
