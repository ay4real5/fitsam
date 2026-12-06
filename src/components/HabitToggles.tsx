"use client";

import { useOptimistic, useTransition } from "react";
import { setHabit } from "@/app/app/actions";
import type { HabitData } from "@/lib/app";

type Item = { key: keyof HabitData; label: string; sub: string; icon: string };

export default function HabitToggles({ items, today }: { items: Item[]; today: HabitData }) {
  const [state, setState] = useOptimistic(today, (s: HabitData, p: Partial<HabitData>) => ({ ...s, ...p }));
  const [, start] = useTransition();
  const done = items.filter((i) => state[i.key]).length;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl">Daily habits</h2>
        <span className="text-sm text-muted">
          {done}/{items.length}
          {done === items.length && " · all done 🎉"}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {items.map((i) => {
          const on = Boolean(state[i.key]);
          return (
            <button
              key={i.key}
              type="button"
              aria-pressed={on}
              onClick={() =>
                start(async () => {
                  setState({ [i.key]: !on });
                  await setHabit(i.key, !on);
                })
              }
              className="chip flex items-center gap-3 !p-3"
            >
              <span className="text-2xl" aria-hidden="true">{on ? "✅" : i.icon}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{i.label}</span>
                <span className="block truncate text-xs text-muted">{i.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
