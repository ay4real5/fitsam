"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addLog,
  logsFor,
  saveHabits,
  sendMessage,
  statsFrom,
  type CheckinData,
  type HabitData,
  type WorkoutData,
} from "@/lib/app";
import { requireClient } from "@/lib/clientauth";

const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : null;
};
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function finishWorkout(raw: WorkoutData): Promise<{ streak: number; total: number; week: number; target: number }> {
  const { client, sub } = await requireClient();
  const data: WorkoutData = {
    title: text(raw?.title, 60) || "Workout",
    focus: text(raw?.focus, 80),
    exercises: (Array.isArray(raw?.exercises) ? raw.exercises : []).slice(0, 20).map((e) => ({
      name: text(e?.name, 80),
      sets: (Array.isArray(e?.sets) ? e.sets : []).slice(0, 10).map((s) => ({
        kg: num(s?.kg, 0, 500),
        reps: num(s?.reps, 0, 200),
      })),
    })),
    minutes: num(raw?.minutes, 0, 300) ?? undefined,
    feel: num(raw?.feel, 1, 5) ?? undefined,
  };
  await addLog(client.id, "workout", data);
  const stats = statsFrom(sub, await logsFor(client.id));
  revalidatePath("/app");
  return { streak: stats.streak, total: stats.workoutsTotal, week: stats.workoutsThisWeek, target: stats.weeklyTarget };
}

export async function setHabit(key: keyof HabitData, value: boolean) {
  const { client } = await requireClient();
  if (!["steps", "water", "protein", "sleep"].includes(key)) return;
  await saveHabits(client.id, { [key]: Boolean(value) });
  revalidatePath("/app");
}

export async function submitCheckin(form: FormData) {
  const { client } = await requireClient();
  const data: CheckinData = {
    weight: num(form.get("weight"), 30, 300) ?? undefined,
    energy: num(form.get("energy"), 1, 5) ?? undefined,
    sleep: num(form.get("sleep"), 1, 5) ?? undefined,
    hunger: num(form.get("hunger"), 1, 5) ?? undefined,
    wins: text(form.get("wins"), 600),
    struggles: text(form.get("struggles"), 600),
  };
  await addLog(client.id, "checkin", data);
  revalidatePath("/app");
  redirect("/app/progress?checkin=1");
}

export async function sendFromClient(form: FormData) {
  const { client } = await requireClient();
  await sendMessage(client.id, "client", String(form.get("body") ?? ""));
  revalidatePath("/app/chat");
}
