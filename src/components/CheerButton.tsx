"use client";

import { useOptimistic, useTransition } from "react";
import { cheer } from "@/app/app/actions";

export default function CheerButton({ to, name, done }: { to: string; name: string; done: boolean }) {
  const [sent, setSent] = useOptimistic(done);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      disabled={sent}
      aria-label={sent ? `Cheered ${name} today` : `Cheer ${name}`}
      onClick={() =>
        start(async () => {
          setSent(true);
          await cheer(to);
        })
      }
      className={`rounded-full px-3 py-2 text-lg ${sent ? "opacity-40" : "bg-accent/15 active:scale-95"}`}
    >
      👏
    </button>
  );
}
