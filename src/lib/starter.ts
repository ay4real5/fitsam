// The free "starter week" shown right after the assessment.
// Rule-based and instant: standard formulas for food targets, and workouts
// picked from a small exercise list to fit the person's equipment, time and level.
// People with a health "yes" (or pregnancy) get no plan: the coach builds theirs after a GP check.

import type { Answers } from "./questions";
import { healthFlag } from "./questions";

export type Exercise = { name: string; dose: string };
export type Session = { title: string; focus: string; exercises: Exercise[]; finisher?: string };
export type Starter =
  | { kind: "none"; reason: string }
  | {
      kind: "plan";
      calories: number;
      protein: number;
      waterL: number;
      steps: number;
      goalNote: string;
      sessions: Session[];
      tips: string[];
    };

type Kit = "gym" | "barbell" | "dumbbells" | "kettlebells" | "bands" | "pullup" | "bench" | "body";

// Movement patterns -> options, best first. The first option the person has kit for is used.
const LIBRARY: Record<string, [Kit, string][]> = {
  squat: [["gym", "Back squat"], ["barbell", "Back squat"], ["dumbbells", "Goblet squat"], ["kettlebells", "Goblet squat"], ["bands", "Banded squat"], ["body", "Bodyweight squat"]],
  hinge: [["gym", "Romanian deadlift"], ["barbell", "Romanian deadlift"], ["dumbbells", "Dumbbell RDL"], ["kettlebells", "Kettlebell deadlift"], ["bands", "Banded good morning"], ["body", "Glute bridge"]],
  push: [["gym", "Bench press"], ["barbell", "Bench press"], ["dumbbells", "Dumbbell floor press"], ["kettlebells", "Kettlebell floor press"], ["bands", "Banded push-up"], ["body", "Push-up (knees if needed)"]],
  pull: [["gym", "Lat pulldown"], ["pullup", "Assisted pull-up / negatives"], ["dumbbells", "One-arm dumbbell row"], ["kettlebells", "Kettlebell row"], ["bands", "Banded row"], ["body", "Towel door row"]],
  lunge: [["gym", "Walking lunge (dumbbells)"], ["dumbbells", "Dumbbell reverse lunge"], ["kettlebells", "Goblet reverse lunge"], ["bands", "Split squat"], ["body", "Reverse lunge"]],
  press: [["gym", "Seated dumbbell shoulder press"], ["dumbbells", "Dumbbell shoulder press"], ["kettlebells", "Kettlebell press"], ["bands", "Banded shoulder press"], ["body", "Pike push-up"]],
  glute: [["gym", "Hip thrust"], ["barbell", "Hip thrust"], ["dumbbells", "Dumbbell hip thrust"], ["bands", "Banded glute bridge"], ["body", "Single-leg glute bridge"]],
  core: [["body", "Plank"]],
  core2: [["body", "Dead bug"]],
  core3: [["body", "Side plank"]],
};

const SESSIONS: { title: string; focus: string; moves: string[] }[] = [
  { title: "Day 1", focus: "Full body: legs & push", moves: ["squat", "push", "pull", "glute", "press", "core", "lunge"] },
  { title: "Day 2", focus: "Full body: hinge & pull", moves: ["hinge", "pull", "lunge", "push", "core2", "glute", "press"] },
  { title: "Day 3", focus: "Full body: strength & core", moves: ["lunge", "press", "hinge", "pull", "core3", "squat", "push"] },
];

/** Every exercise name the starter plans can use (for the coach's video library). */
export function libraryNames(): string[] {
  return [...new Set(Object.values(LIBRARY).flatMap((opts) => opts.map(([, name]) => name)))].sort();
}

function kitFrom(a: Answers): Set<Kit> {
  const kit = new Set<Kit>(["body"]);
  if (a.place === "gym" || a.place === "both") kit.add("gym");
  const eq = Array.isArray(a.equipment) ? a.equipment : [];
  for (const e of eq) {
    if (e === "barbell") kit.add("barbell");
    if (e === "dumbbells") kit.add("dumbbells");
    if (e === "kettlebells") kit.add("kettlebells");
    if (e === "bands") kit.add("bands");
    if (e === "pullup") kit.add("pullup");
    if (e === "bench") kit.add("bench");
  }
  return kit;
}

function pick(move: string, kit: Set<Kit>): string {
  const opts = LIBRARY[move];
  return (opts.find(([k]) => kit.has(k)) ?? opts[opts.length - 1])[1];
}

function dose(move: string, level: string, goal: string): string {
  if (move.startsWith("core")) return level === "beginner" ? "3 × 20–30 s" : "3 × 30–45 s";
  const sets = level === "beginner" ? 2 : level === "advanced" ? 4 : 3;
  const reps = goal === "strength" ? "5–8" : goal === "lose_fat" || goal === "tone" ? "10–15" : "8–12";
  return `${sets} × ${reps}`;
}

function finisher(a: Answers, i: number): string | undefined {
  const likes = Array.isArray(a.likes) ? a.likes : [];
  const opts: string[] = [];
  if (likes.includes("hiit")) opts.push("8 min intervals: 30 s hard / 30 s easy");
  if (likes.includes("running")) opts.push("15–20 min easy run");
  if (likes.includes("walking")) opts.push("20 min brisk walk");
  if (likes.includes("mobility")) opts.push("10 min mobility flow");
  if (!opts.length) opts.push(a.goal === "lose_fat" ? "10 min brisk walk or bike" : "5 min easy stretch");
  return opts[i % opts.length];
}

export function buildStarter(a: Answers): Starter {
  if (healthFlag(a)) {
    return {
      kind: "none",
      reason:
        "Because you answered yes to a health question, your coach will build your plan with you after a quick check with your GP. That way it's safe for you from day one.",
    };
  }
  const kg = Number(a.weight);
  const cm = Number(a.height);
  const age = Number(a.age);
  if (!kg || !cm || !age) return { kind: "none", reason: "Your coach will build your plan with you." };

  // Mifflin-St Jeor resting energy.
  const sexAdj = a.gender === "male" ? 5 : a.gender === "female" ? -161 : -78;
  const bmr = 10 * kg + 6.25 * cm - 5 * age + sexAdj;
  let activity = ({ desk: 1.2, mixed: 1.375, feet: 1.55, physical: 1.725 } as Record<string, number>)[String(a.job)] ?? 1.3;
  if (a.steps === "8-12k") activity += 0.05;
  if (a.steps === "12k") activity += 0.1;
  activity += Math.min(Number(a.days) || 3, 6) * 0.02; // the training itself
  const maintain = bmr * activity;

  const goal = String(a.goal);
  const teen = age < 18; // no deficit for under-18s
  let factor = 1;
  let goalNote = "Eat around this to fuel training and recovery.";
  if (goal === "lose_fat" && !teen) {
    factor = 0.8;
    goalNote = "A steady ~20% below maintenance: fat loss you can keep up.";
  } else if (goal === "build_muscle") {
    factor = 1.1;
    goalNote = "A small surplus so you can build muscle without much fat gain.";
  } else if (goal === "strength") {
    factor = 1.05;
    goalNote = "Slightly above maintenance to fuel strength work.";
  } else if (goal === "tone" && !teen) {
    factor = 0.9;
    goalNote = "A gentle deficit while you build strength.";
  }
  const floor = a.gender === "male" ? 1500 : 1200;
  const calories = Math.round(Math.max(maintain * factor, floor, bmr) / 50) * 50;
  const protein = Math.round(Math.min(kg * 1.8, 220) / 5) * 5;
  const waterL = Math.round(kg * 0.035 * 10) / 10;
  const steps = a.steps === "12k" ? 12000 : a.steps === "8-12k" ? 10000 : a.steps === "5-8k" ? 8000 : 7000;

  const kit = kitFrom(a);
  const level = String(a.level || "beginner");
  const perSession = ({ "30": 4, "45": 5, "60": 6, "90": 7 } as Record<string, number>)[String(a.sessionLength)] ?? 5;
  const sessions: Session[] = SESSIONS.map((s, i) => ({
    title: s.title,
    focus: s.focus,
    exercises: s.moves.slice(0, perSession).map((m) => ({ name: pick(m, kit), dose: dose(m, level, goal) })),
    finisher: finisher(a, i),
  }));

  const tips = [
    "Warm up 5 minutes before each session: brisk walk, arm circles, a few easy squats.",
    level === "beginner"
      ? "Pick weights where the last 2 reps feel hard but your form stays clean."
      : "Leave 1–2 reps in the tank on each set this first week.",
    a.sleep === "lt5" || a.sleep === "5-6"
      ? "Sleep is your biggest quick win: aim for 30 more minutes a night."
      : "Keep your sleep steady: it's doing a lot of the work.",
    "Rest at least one day between sessions.",
  ];

  return { kind: "plan", calories, protein, waterL, steps, goalNote, sessions, tips };
}
