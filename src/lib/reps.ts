// Rep counting + form cues from body landmarks (MediaPipe Pose, 33 points,
// x/y from 0 to 1). Pure code: no camera, no React, so it can be tested with
// made-up angles. Hysteresis (two thresholds) stops wobble counting twice.

export type Pt = { x: number; y: number; visibility?: number };
export type FormExercise = "squat" | "pushup";
export type Fault = "shallow" | "knees" | "halfway" | "hips";
export type FormSummary = { exercise: FormExercise; reps: number; good: number; seconds: number; faults: Partial<Record<Fault, number>> };
export type Rep = { good: boolean; faults: Fault[] };
export type Step = { angle: number | null; rep: Rep | null; cue: string | null };

export const CUES: Record<Fault, string> = {
  shallow: "Go a bit deeper",
  knees: "Push your knees out",
  halfway: "Lower your chest further",
  hips: "Keep a straight line: hips level",
};
const FAULT_TEXT: Record<Fault, string> = {
  shallow: "not deep enough",
  knees: "knees caved in",
  halfway: "only went halfway",
  hips: "hips sagged or piked",
};

const L = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 } as const;
const R = { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 } as const;
const seen = (p?: Pt) => Boolean(p && (p.visibility ?? 1) >= 0.5);

/** Angle at b, in degrees (180 = straight). */
export function angle(a: Pt, b: Pt, c: Pt): number {
  const ab = Math.atan2(a.y - b.y, a.x - b.x);
  const cb = Math.atan2(c.y - b.y, c.x - b.x);
  let d = Math.abs(((ab - cb) * 180) / Math.PI);
  if (d > 180) d = 360 - d;
  return d;
}

function sideAngles(lm: Pt[], j: [keyof typeof L, keyof typeof L, keyof typeof L]): number[] {
  const out: number[] = [];
  for (const s of [L, R]) {
    const [a, b, c] = [lm[s[j[0]]], lm[s[j[1]]], lm[s[j[2]]]];
    if (seen(a) && seen(b) && seen(c)) out.push(angle(a, b, c));
  }
  return out;
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

// Thresholds: [start of a rep, finished (back up), must reach at least, good depth]
const T = {
  squat: { down: 140, up: 160, counts: 130, deep: 100 },
  pushup: { down: 140, up: 155, counts: 130, deep: 95 },
};

export function createCounter(exercise: FormExercise) {
  const t = T[exercise];
  let phase: "up" | "down" = "up";
  let smooth: number | null = null;
  let min = 180;
  let faults = new Set<Fault>();
  const total: FormSummary = { exercise, reps: 0, good: 0, seconds: 0, faults: {} };

  function push(lm: Pt[]): Step {
    const raw = mean(sideAngles(lm, exercise === "squat" ? ["hip", "knee", "ankle"] : ["shoulder", "elbow", "wrist"]));
    if (raw === null) return { angle: null, rep: null, cue: exercise === "squat" ? "Step back: I need to see hips, knees and ankles" : "Turn side-on so I can see your arm and body" };
    smooth = smooth === null ? raw : smooth * 0.5 + raw * 0.5;
    const a = smooth;

    if (phase === "up" && a < t.down) {
      phase = "down";
      min = a;
      faults = new Set();
    }
    if (phase === "down") {
      min = Math.min(min, a);
      if (exercise === "squat" && a < 120 && seen(lm[25]) && seen(lm[26]) && seen(lm[27]) && seen(lm[28])) {
        const knees = Math.abs(lm[25].x - lm[26].x);
        const ankles = Math.abs(lm[27].x - lm[28].x);
        if (ankles > 0.05 && knees < ankles * 0.75) faults.add("knees");
      }
      if (exercise === "pushup") {
        const line = mean(sideAngles(lm, ["shoulder", "hip", "ankle"]));
        if (line !== null && line < 155) faults.add("hips");
      }
      if (a > t.up) {
        phase = "up";
        if (min > t.counts) return { angle: a, rep: null, cue: null }; // a wobble, not a rep
        if (min > t.deep) faults.add(exercise === "squat" ? "shallow" : "halfway");
        const rep: Rep = { good: faults.size === 0, faults: [...faults] };
        total.reps++;
        if (rep.good) total.good++;
        for (const f of rep.faults) total.faults[f] = (total.faults[f] ?? 0) + 1;
        return { angle: a, rep, cue: rep.good ? "Good rep!" : CUES[rep.faults[0]] };
      }
    }
    return { angle: a, rep: null, cue: null };
  }

  return { push, summary: (seconds: number): FormSummary => ({ ...total, faults: { ...total.faults }, seconds: Math.round(seconds) }) };
}

export function summaryText(s: FormSummary): string {
  const name = s.exercise === "squat" ? "Squats" : "Push-ups";
  const faults = (Object.entries(s.faults) as [Fault, number][])
    .filter(([, n]) => n > 0)
    .map(([f, n]) => `${FAULT_TEXT[f]} on ${n}`);
  const mins = s.seconds >= 60 ? ` in ${Math.round(s.seconds / 60)} min` : s.seconds ? ` in ${s.seconds}s` : "";
  return `📹 Form check · ${name}: ${s.reps} reps${mins}, ${s.good} clean.${faults.length ? ` Flags: ${faults.join(", ")}.` : " No form flags 👌"}`;
}
