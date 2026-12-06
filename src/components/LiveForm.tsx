"use client";

import { startTransition, useActionState, useRef } from "react";
import { addLive } from "@/app/coach/actions";

export default function LiveForm({ squads }: { squads: { id: string; name: string }[] }) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: { error: string }, fd: FormData) => {
    const r = await addLive(prev, fd);
    if (!r.error) form.current?.reset();
    return r;
  }, { error: "" });

  return (
    <form
      ref={form}
      // onSubmit (not action=) so a refused form keeps what the coach typed
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="mt-4 grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2">
      <label className="text-xs text-muted sm:col-span-2">
        Title
        <input name="title" className="field mt-1 !py-2" placeholder="e.g. Full-body HIIT" maxLength={80} required />
      </label>
      <label className="text-xs text-muted">
        When (UK time)
        <input name="when" type="datetime-local" className="field mt-1 !py-2" required />
      </label>
      <label className="text-xs text-muted">
        Minutes
        <input name="minutes" className="field mt-1 !py-2" inputMode="numeric" defaultValue={45} />
      </label>
      <label className="text-xs text-muted">
        Who
        <select name="audience" className="field mt-1 !py-2" defaultValue="all">
          <option value="all">Everyone</option>
          {squads.map((s) => (
            <option key={s.id} value={s.id}>
              Squad: {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-muted">
        Your link (optional)
        <input name="link" className="field mt-1 !py-2" placeholder="https://zoom.us/j/…" />
      </label>
      {state.error && <p role="alert" className="text-sm text-warn sm:col-span-2">{state.error}</p>}
      <button className="btn sm:col-span-2" disabled={pending}>
        {pending ? "Scheduling…" : "Schedule live session"}
      </button>
    </form>
  );
}
