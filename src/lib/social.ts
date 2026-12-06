import "server-only";
import { randomBytes } from "node:crypto";
import { insert, one, remove, select, update } from "./db";
import { mondayOf, ukDay, type Client, type HabitData, type Log } from "./app";
import { brand } from "./brand";
import { usingSupabase, type Submission } from "./store";

// Squads (small groups with a weekly leaderboard and cheers) and live sessions.

export type Squad = { id: string; name: string; goal: number; created_at: string };
export type Cheer = { id: string; from_id: string; to_id: string; day: string; created_at: string };
export type Live = { id: string; title: string; starts_at: string; minutes: number; link: string; audience: string; created_at: string };

/** "Ayo A." : first name and last initial, all other squad members see. */
export function shortName(sub: Submission): string {
  const first = String(sub.answers.firstName ?? sub.name.split(" ")[0] ?? "");
  const last = String(sub.answers.lastName ?? sub.name.split(" ")[1] ?? "");
  return `${first}${last ? ` ${last[0].toUpperCase()}.` : ""}`;
}

// ---------- squads ----------
export const listSquads = () => select<Squad>("squads", { order: ["created_at", "asc"] });
export const getSquad = (id: string) => one<Squad>("squads", { id });

export async function createSquad(name: string, goal: number) {
  return insert<Squad>("squads", { name: name.trim().slice(0, 40) || "Squad", goal: Math.max(1, Math.min(200, Math.round(goal) || 12)) });
}

export async function deleteSquad(id: string) {
  if (!usingSupabase) await update("clients", { squad_id: id }, { squad_id: null }); // Postgres does this itself
  await remove("squads", { id });
}

export async function setSquad(clientId: string, squadId: string | null) {
  await update("clients", { id: clientId }, { squad_id: squadId });
}

/** Points this week: workout 10, check-in 5, form check 3, each habit tick 1. */
export function pointsFrom(logs: Log[], monday: string) {
  let points = 0;
  let workouts = 0;
  for (const l of logs) {
    if (l.day < monday) continue;
    if (l.kind === "workout") {
      points += 10;
      workouts++;
    } else if (l.kind === "checkin") points += 5;
    else if (l.kind === "formcheck") points += 3;
    else if (l.kind === "habits") points += Object.values(l.data as HabitData).filter(Boolean).length;
  }
  return { points, workouts };
}

export type BoardRow = { id: string; name: string; points: number; workouts: number; cheers: number };

export async function squadBoard(squad: Squad, subs: Map<string, Submission>) {
  const members = (await select<Client>("clients", { eq: { squad_id: squad.id } })).filter((c) => subs.has(c.id));
  const ids = members.map((m) => m.id);
  const monday = mondayOf();
  const [logs, cheers] = ids.length
    ? await Promise.all([
        select<Log>("logs", { in: ["client_id", ids], order: ["day", "desc"], limit: 5000 }),
        select<Cheer>("cheers", { in: ["to_id", ids], order: ["day", "desc"], limit: 2000 }),
      ])
    : [[], []];
  const rows: BoardRow[] = members.map((m) => ({
    id: m.id,
    name: shortName(subs.get(m.id)!),
    ...pointsFrom(logs.filter((l) => l.client_id === m.id), monday),
    cheers: cheers.filter((c) => c.to_id === m.id && c.day >= monday).length,
  }));
  rows.sort((a, b) => b.points - a.points || b.workouts - a.workouts || a.name.localeCompare(b.name));
  const today = ukDay();
  return {
    rows,
    total: rows.reduce((n, r) => n + r.workouts, 0),
    cheeredToday: (fromId: string) => new Set(cheers.filter((c) => c.from_id === fromId && c.day === today).map((c) => c.to_id)),
  };
}

/** One cheer per person per day. Returns false if already cheered today. */
export async function addCheer(fromId: string, toId: string): Promise<boolean> {
  const day = ukDay();
  if (await one<Cheer>("cheers", { from_id: fromId, to_id: toId, day })) return false;
  await insert("cheers", { from_id: fromId, to_id: toId, day });
  return true;
}

// ---------- live sessions ----------
/** "2026-12-08T18:00" typed in UK time -> an ISO instant. */
export function ukLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const guess = Date.parse(`${local}:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, p.value]),
  );
  const asLondon = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`);
  return new Date(guess - (asLondon - guess)).toISOString();
}

export function jitsiLink(): string {
  return `https://meet.jit.si/${brand.name.replace(/\W/g, "")}-${randomBytes(8).toString("hex")}`;
}

/** Sessions that haven't finished yet, soonest first. */
export async function upcomingLive(now = Date.now()): Promise<Live[]> {
  const rows = await select<Live>("live_sessions", { order: ["starts_at", "asc"], limit: 200 });
  return rows.filter((l) => Date.parse(l.starts_at) + l.minutes * 60_000 > now);
}

export const liveFor = (all: Live[], c: Client) => all.filter((l) => l.audience === "all" || l.audience === c.squad_id);

export async function createLive(l: Omit<Live, "id" | "created_at">) {
  return insert<Live>("live_sessions", l);
}

export const deleteLive = (id: string) => remove("live_sessions", { id });

/** "Tue 8 Dec, 18:00" in UK time. */
export function liveWhen(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
