"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type WorkoutPlayerType from "./WorkoutPlayer";

// The player keeps an unfinished workout on the phone, so it renders in the browser only.
const WorkoutPlayer = dynamic(() => import("./WorkoutPlayer"), {
  ssr: false,
  loading: () => <div className="flex flex-1 items-center justify-center text-muted">Loading…</div>,
});

export default function WorkoutLoader(props: ComponentProps<typeof WorkoutPlayerType>) {
  return <WorkoutPlayer {...props} />;
}
