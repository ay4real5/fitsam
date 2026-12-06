"use client";

import { useState, useTransition } from "react";
import { aiDraftPlan, saveProgram } from "@/app/coach/actions";
import type { Program } from "@/lib/app";

// The coach edits a client's plan: workouts (exercises + sets/reps), daily
// targets and a note. The client's app updates as soon as it's saved.

export default function ProgramEditor({ id, initial, names, ai }: { id: string; initial: Program; names: string[]; ai: boolean }) {
  const [p, setP] = useState<Program>(() => structuredClone(initial));
  const [saved, setSaved] = useState<"" | "saving" | "saved" | "error">("");
  const [, start] = useTransition();
  const [drafting, startDraft] = useTransition();
  const [draft, setDraft] = useState<{ notes?: string; error?: string } | null>(null);

  function aiDraft() {
    setDraft(null);
    startDraft(async () => {
      const r = await aiDraftPlan(id);
      if (r.program) {
        setP(r.program);
        setSaved("");
        setDraft({ notes: r.coachNotes });
      } else setDraft({ error: r.error ?? "The AI draft failed." });
    });
  }

  const edit = (fn: (draft: Program) => void) => {
    setP((cur) => {
      const next = structuredClone(cur);
      fn(next);
      return next;
    });
    setSaved("");
  };

  function save() {
    setSaved("saving");
    start(async () => {
      try {
        await saveProgram(id, p);
        setSaved("saved");
      } catch {
        setSaved("error");
      }
    });
  }

  const t = p.targets ?? { calories: 0, protein: 0, steps: 0, waterL: 0 };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-accent/40 bg-accent/5 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn !py-2 text-sm" onClick={aiDraft} disabled={drafting || !ai}>
            {drafting ? "Drafting… (about 30 s)" : "✨ Draft with AI"}
          </button>
          <p className="min-w-0 flex-1 text-xs text-muted">
            {ai
              ? "Claude reads their assessment and your video library and drafts a plan here. Nothing changes for them until you press Save plan."
              : "AI drafts are off: add ANTHROPIC_API_KEY in Vercel to turn them on."}
          </p>
        </div>
        {draft?.error && <p role="alert" className="mt-2 text-sm text-warn">{draft.error}</p>}
        {draft?.notes !== undefined && (
          <div className="mt-2 text-sm">
            <p className="font-semibold text-accent">AI draft loaded below: not saved yet. Check it, edit it, then Save plan.</p>
            {draft.notes && <p className="mt-1 whitespace-pre-line text-muted">Why: {draft.notes}</p>}
          </div>
        )}
      </div>

      <datalist id="exercise-names">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["calories", "kcal"],
            ["protein", "protein g"],
            ["steps", "steps"],
            ["waterL", "water L"],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="text-xs text-muted">
            {label}
            <input
              className="field mt-1 !py-2"
              inputMode="decimal"
              value={t[k] || ""}
              onChange={(e) => edit((d) => void (d.targets = { ...t, [k]: Number(e.target.value) || 0 }))}
            />
          </label>
        ))}
      </div>

      <label className="block text-xs text-muted">
        Note on their Today screen
        <textarea className="field mt-1 min-h-16" value={p.note ?? ""} maxLength={600} onChange={(e) => edit((d) => void (d.note = e.target.value))} />
      </label>

      {p.sessions.map((s, si) => (
        <div key={si} className="rounded-2xl border border-line p-3">
          <div className="flex gap-2">
            <input className="field !w-28 !py-2 font-semibold" value={s.title} onChange={(e) => edit((d) => void (d.sessions[si].title = e.target.value))} aria-label="Workout name" />
            <input className="field !py-2" value={s.focus} placeholder="Focus" onChange={(e) => edit((d) => void (d.sessions[si].focus = e.target.value))} aria-label="Focus" />
            <button type="button" className="px-2 text-red-400" aria-label={`Remove ${s.title}`} onClick={() => edit((d) => void d.sessions.splice(si, 1))}>
              ✕
            </button>
          </div>
          <ul className="mt-2 space-y-1.5">
            {s.exercises.map((e, ei) => (
              <li key={ei} className="flex gap-1.5">
                <input list="exercise-names" className="field !py-2 text-sm" value={e.name} placeholder="Exercise" aria-label="Exercise" onChange={(ev) => edit((d) => void (d.sessions[si].exercises[ei].name = ev.target.value))} />
                <input className="field !w-28 !py-2 text-sm" value={e.dose} placeholder="3 × 10" aria-label="Sets × reps" onChange={(ev) => edit((d) => void (d.sessions[si].exercises[ei].dose = ev.target.value))} />
                <button type="button" className="px-1 text-muted" aria-label="Move up" disabled={ei === 0} onClick={() => edit((d) => {
                  const x = d.sessions[si].exercises;
                  [x[ei - 1], x[ei]] = [x[ei], x[ei - 1]];
                })}>↑</button>
                <button type="button" className="px-1 text-red-400" aria-label="Remove exercise" onClick={() => edit((d) => void d.sessions[si].exercises.splice(ei, 1))}>✕</button>
              </li>
            ))}
          </ul>
          <button type="button" className="mt-2 text-sm text-accent" onClick={() => edit((d) => void d.sessions[si].exercises.push({ name: "", dose: "3 × 10" }))}>
            + Exercise
          </button>
          <input className="field mt-2 !py-2 text-sm" value={s.finisher ?? ""} placeholder="Finisher (optional), e.g. 10 min bike" onChange={(e) => edit((d) => void (d.sessions[si].finisher = e.target.value))} aria-label="Finisher" />
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-ghost !py-2 text-sm"
          disabled={p.sessions.length >= 7}
          onClick={() => edit((d) => void d.sessions.push({ title: `Day ${d.sessions.length + 1}`, focus: "", exercises: [{ name: "", dose: "3 × 10" }] }))}
        >
          + Workout
        </button>
        <button type="button" className="btn !py-2 text-sm" onClick={save} disabled={saved === "saving"}>
          {saved === "saving" ? "Saving…" : "Save plan"}
        </button>
        {saved === "saved" && <span className="text-sm text-accent">Saved ✓ Their app has it now.</span>}
        {saved === "error" && <span className="text-sm text-red-400">Couldn&rsquo;t save. Try again.</span>}
      </div>
    </div>
  );
}
