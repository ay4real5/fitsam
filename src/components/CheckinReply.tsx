"use client";

import { useState, useTransition } from "react";
import { aiDraftReply, coachSend } from "@/app/coach/actions";

// Reply to a check-in in the chat. "Draft with AI" fills the box; the coach
// edits and sends. Sending also marks the check-in reviewed.

export default function CheckinReply({ id, logId, first, ai }: { id: string; logId: string; first: string; ai: boolean }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [drafting, startDraft] = useTransition();

  return (
    <form action={coachSend} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="log" value={logId} />
      <textarea
        name="body"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="field min-h-24 text-sm"
        placeholder={`Reply to ${first}…`}
        maxLength={2000}
        aria-label={`Reply to ${first}'s check-in`}
        required
      />
      {err && <p role="alert" className="text-sm text-warn">{err}</p>}
      <div className="flex flex-wrap gap-2">
        {ai && (
          <button
            type="button"
            className="btn btn-ghost !px-4 !py-1.5 text-sm"
            disabled={drafting}
            onClick={() =>
              startDraft(async () => {
                setErr("");
                const r = await aiDraftReply(id, logId);
                if (r.text) setText(r.text);
                else setErr(r.error ?? "The AI draft failed.");
              })
            }
          >
            {drafting ? "Drafting…" : "✨ Draft reply with AI"}
          </button>
        )}
        <button className="btn !px-4 !py-1.5 text-sm">Send reply ✓</button>
      </div>
    </form>
  );
}
