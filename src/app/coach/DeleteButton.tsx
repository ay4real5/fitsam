"use client";

import { removeSubmission } from "./actions";

export default function DeleteButton({ id, name }: { id: string; name: string }) {
  return (
    <form
      action={removeSubmission}
      onSubmit={(e) => {
        if (!confirm(`Delete ${name}'s assessment and photos for good?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="text-sm text-red-400 underline">Delete for good</button>
    </form>
  );
}
