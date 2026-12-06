import "server-only";
import { insert, one, select, update } from "./db";
import { buildStarter, type Session } from "./starter";
import { SB_URL, usingSupabase, type Submission } from "./store";

// The client app's data: each client's program, their logs (workouts, daily
// habits, weekly check-ins) and the chat with the coach.

export type Targets = { calories: number; protein: number; steps: number; waterL: number };
export type Program = { sessions: Session[]; targets?: Targets; note?: string; updated_at?: string };

export type Client = {
  id: string;
  created_at: string;
  program: Program;
  link_version: number;
  last_seen: string | null;
  squad_id?: string | null;
};

export type SetLog = { kg: number | null; reps: number | null };
export type WorkoutData = {
  title: string;
  focus?: string;
  exercises: { name: string; sets: SetLog[] }[];
  minutes?: number;
  feel?: number; // 1-5
};
export type HabitData = { steps?: boolean; water?: boolean; protein?: boolean; sleep?: boolean };
export type CheckinData = {
  weight?: number;
  energy?: number;
  sleep?: number;
  hunger?: number;
  wins?: string;
  struggles?: string;
};

export type Log<D = unknown> = {
  id: string;
  client_id: string;
  kind: "workout" | "habits" | "checkin" | "formcheck";
  day: string;
  data: D;
  reviewed: boolean;
  created_at: string;
};

export type Message = {
  id: string;
  client_id: string;
  sender: "coach" | "client";
  body: string;
  read: boolean;
  created_at: string;
};

/** Today's date in the UK, as YYYY-MM-DD. */
export function ukDay(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(d);
}

const dayMs = 86_400_000;

/** The Monday of this UK week, as YYYY-MM-DD. */
export function mondayOf(today = ukDay()): string {
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  return ukDay(new Date(Date.parse(`${today}T12:00:00Z`) - dow * dayMs));
}
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / dayMs);

export function programFrom(sub: Submission): Program {
  const s = buildStarter(sub.answers);
  if (s.kind === "none") return { sessions: [], note: "Your coach is building your plan." };
  return {
    sessions: s.sessions,
    targets: { calories: s.calories, protein: s.protein, steps: s.steps, waterL: s.waterL },
    updated_at: new Date().toISOString(),
  };
}

export async function getClient(id: string): Promise<Client | null> {
  return one<Client>("clients", { id });
}

export async function createClient(sub: Submission): Promise<Client> {
  const existing = await getClient(sub.id);
  if (existing) return existing;
  return insert<Client>("clients", { id: sub.id, program: programFrom(sub), link_version: 1 });
}

export async function listClients(): Promise<Client[]> {
  return select<Client>("clients", { order: ["created_at", "desc"] });
}

export async function setProgram(id: string, program: Program) {
  await update("clients", { id }, { program: { ...program, updated_at: new Date().toISOString() } });
}

export async function touchClient(id: string) {
  await update("clients", { id }, { last_seen: new Date().toISOString() });
}

export async function logsFor<D>(clientId: string, kind?: Log["kind"], limit = 400): Promise<Log<D>[]> {
  return select<Log<D>>("logs", {
    eq: kind ? { client_id: clientId, kind } : { client_id: clientId },
    order: ["created_at", "desc"],
    limit,
  });
}

export async function allLogs<D>(kind?: Log["kind"], limit = 5000): Promise<Log<D>[]> {
  return select<Log<D>>("logs", { eq: kind ? { kind } : {}, order: ["created_at", "desc"], limit });
}

export async function markReviewed(logId: string) {
  await update("logs", { id: logId }, { reviewed: true });
}

export async function addLog(clientId: string, kind: Log["kind"], data: unknown, day = ukDay()) {
  return insert<Log>("logs", { client_id: clientId, kind, day, data, reviewed: kind !== "checkin" });
}

/** One habits row per day: update it if it exists. */
export async function saveHabits(clientId: string, data: HabitData, day = ukDay()) {
  const today = (await select<Log<HabitData>>("logs", { eq: { client_id: clientId, kind: "habits", day }, limit: 1 }))[0];
  if (today) await update("logs", { id: today.id }, { data: { ...today.data, ...data } });
  else await addLog(clientId, "habits", data, day);
}

export function nextSession(program: Program, workoutsDone: number): Session | null {
  if (!program.sessions?.length) return null;
  return program.sessions[workoutsDone % program.sessions.length];
}

/** "Last time" for each exercise: the most recent sets logged. */
export function lastTimes(workouts: Log<WorkoutData>[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const w of workouts) {
    for (const e of w.data.exercises ?? []) {
      if (out[e.name]) continue;
      const done = e.sets.filter((s) => s.reps);
      if (!done.length) continue;
      const best = done.reduce((a, b) => ((b.kg ?? 0) * (b.reps ?? 0) > (a.kg ?? 0) * (a.reps ?? 0) ? b : a));
      out[e.name] = best.kg ? `${best.kg} kg × ${best.reps}` : `${best.reps} reps`;
    }
  }
  return out;
}

export type Stats = {
  workoutsTotal: number;
  workoutsThisWeek: number;
  weeklyTarget: number;
  streak: number; // days in a row with a workout or a habit ticked
  lastWorkoutDay: string | null;
  daysSinceWorkout: number | null;
  weights: { day: string; kg: number }[];
  startKg: number | null;
  nowKg: number | null;
  lastCheckinDay: string | null;
  checkinDue: boolean;
  adherence: number; // % of target workouts done in the last 4 weeks
};

export function statsFrom(sub: Submission, logs: Log[]): Stats {
  const today = ukDay();
  const workouts = logs.filter((l) => l.kind === "workout");
  const checkins = logs.filter((l) => l.kind === "checkin") as Log<CheckinData>[];
  const weeklyTarget = Math.min(Number(sub.answers.days) || 3, 6);

  const monday = mondayOf(today); // week starts Monday
  const workoutsThisWeek = workouts.filter((w) => w.day >= monday).length;

  const active = new Set(
    logs
      .filter((l) => l.kind === "workout" || (l.kind === "habits" && Object.values(l.data as HabitData).some(Boolean)))
      .map((l) => l.day),
  );
  let streak = 0;
  for (let d = today, i = 0; i < 400; i++) {
    if (active.has(d)) streak++;
    else if (d !== today) break; // today not done yet doesn't break it
    d = ukDay(new Date(Date.parse(`${d}T12:00:00Z`) - dayMs));
  }

  const lastWorkoutDay = workouts[0]?.day ?? null;
  const startKg = typeof sub.answers.weight === "number" ? sub.answers.weight : null;
  const weights = [
    ...(startKg ? [{ day: sub.created_at.slice(0, 10), kg: startKg }] : []),
    ...checkins
      .filter((c) => typeof c.data.weight === "number")
      .map((c) => ({ day: c.day, kg: c.data.weight as number }))
      .reverse(),
  ];
  const lastCheckinDay = checkins[0]?.day ?? null;
  const since = (d: string | null) => (d ? daysBetween(d, today) : null);
  const fourWeeksAgo = ukDay(new Date(Date.now() - 28 * dayMs));
  const startDay = sub.created_at.slice(0, 10) > fourWeeksAgo ? sub.created_at.slice(0, 10) : fourWeeksAgo;
  const weeksIn = Math.max(1, Math.min(4, (daysBetween(startDay, today) + 1) / 7));
  const recent = workouts.filter((w) => w.day >= fourWeeksAgo).length;

  return {
    workoutsTotal: workouts.length,
    workoutsThisWeek,
    weeklyTarget,
    streak,
    lastWorkoutDay,
    daysSinceWorkout: since(lastWorkoutDay),
    weights,
    startKg,
    nowKg: weights.length ? weights[weights.length - 1].kg : null,
    lastCheckinDay,
    // Weekly: due 7 days after the last check-in (or 7 days after the assessment for the first one).
    checkinDue: (since(lastCheckinDay ?? sub.created_at.slice(0, 10)) ?? 0) >= 7,
    adherence: Math.min(100, Math.round((recent / (weeklyTarget * weeksIn)) * 100)),
  };
}

// ---------- chat ----------
export async function messagesFor(clientId: string): Promise<Message[]> {
  return select<Message>("messages", { eq: { client_id: clientId }, order: ["created_at", "asc"], limit: 500 });
}

export async function sendMessage(clientId: string, sender: Message["sender"], body: string) {
  const text = body.trim().slice(0, 2000);
  if (!text) return;
  await insert("messages", { client_id: clientId, sender, body: text, read: false });
}

export async function markRead(clientId: string, sender: Message["sender"]) {
  await update("messages", { client_id: clientId, sender, read: false }, { read: true });
}

export async function unreadFrom(sender: Message["sender"]): Promise<Message[]> {
  return select<Message>("messages", { eq: { sender, read: false }, order: ["created_at", "desc"], limit: 500 });
}

// ---------- exercise videos ----------
export const VIDEO_BUCKET = "exercise-videos";

export function videoUrl(p: string): string {
  return usingSupabase ? `${SB_URL}/storage/v1/object/public/${VIDEO_BUCKET}/${p}` : `/api/video/${encodeURIComponent(p)}`;
}

export async function videoMap(): Promise<Record<string, string>> {
  const rows = await select<{ name: string; path: string }>("exercise_videos");
  return Object.fromEntries(rows.map((r) => [r.name, videoUrl(r.path)]));
}
