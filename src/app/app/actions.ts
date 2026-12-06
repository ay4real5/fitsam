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
import { after } from "next/server";
import { pushClient, pushCoach } from "@/lib/push";
import { addCheer, shortName } from "@/lib/social";
import { getClient } from "@/lib/app";
import { summaryText, type FormSummary } from "@/lib/reps";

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
  after(() => pushCoach({ title: `🏆 ${sub.name} finished a workout`, body: `${data.title}${data.minutes ? ` · ${data.minutes} min` : ""} · ${stats.workoutsThisWeek}/${stats.weeklyTarget} this week`, url: `/coach/${client.id}` }));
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
  const { client, sub } = await requireClient();
  const data: CheckinData = {
    weight: num(form.get("weight"), 30, 300) ?? undefined,
    energy: num(form.get("energy"), 1, 5) ?? undefined,
    sleep: num(form.get("sleep"), 1, 5) ?? undefined,
    hunger: num(form.get("hunger"), 1, 5) ?? undefined,
    wins: text(form.get("wins"), 600),
    struggles: text(form.get("struggles"), 600),
  };
  await addLog(client.id, "checkin", data);
  after(() => pushCoach({ title: `📋 ${sub.name} sent a check-in`, body: [data.weight ? `${data.weight} kg` : "", data.wins ? `✓ ${data.wins}` : ""].filter(Boolean).join(" · ").slice(0, 140) || "Tap to review", url: `/coach/${client.id}#checkins` }));
  revalidatePath("/app");
  redirect("/app/progress?checkin=1");
}

export async function sendFromClient(form: FormData) {
  const { client, sub } = await requireClient();
  const body = String(form.get("body") ?? "").trim();
  await sendMessage(client.id, "client", body);
  if (body) after(() => pushCoach({ title: `💬 ${sub.name}`, body: body.slice(0, 140), url: `/coach/${client.id}#chat`, tag: `chat-${client.id}` }));
  revalidatePath("/app/chat");
}

/** 👏 a squad mate: once a day each. */
export async function cheer(toId: string): Promise<{ ok: boolean }> {
  const { client, sub } = await requireClient();
  if (toId === client.id || !client.squad_id) return { ok: false };
  const to = await getClient(toId);
  if (!to || to.squad_id !== client.squad_id) return { ok: false };
  if (!(await addCheer(client.id, toId))) return { ok: false };
  after(() => pushClient(toId, { title: `👏 ${shortName(sub)} cheered you on!`, body: "Keep going. Your squad sees you.", url: "/app/squad" }));
  revalidatePath("/app/squad");
  return { ok: true };
}

/** A camera form check: the counts only (the video never leaves the phone). */
export async function saveFormCheck(raw: FormSummary): Promise<{ ok: boolean }> {
  const { client, sub } = await requireClient();
  const kind = raw?.exercise === "pushup" ? "pushup" : "squat";
  const n = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const data: FormSummary = {
    exercise: kind,
    reps: n(raw?.reps, 500),
    good: n(raw?.good, 500),
    seconds: n(raw?.seconds, 3600),
    faults: Object.fromEntries(
      Object.entries(raw?.faults ?? {})
        .filter(([k]) => ["shallow", "knees", "hips", "halfway"].includes(k))
        .map(([k, v]) => [k, n(v, 500)]),
    ),
  };
  if (!data.reps) return { ok: false };
  await addLog(client.id, "formcheck", data);
  await sendMessage(client.id, "client", summaryText(data));
  after(() => pushCoach({ title: `📹 ${sub.name}: form check`, body: summaryText(data).slice(0, 140), url: `/coach/${client.id}#chat` }));
  revalidatePath("/app");
  return { ok: true };
}
