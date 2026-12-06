"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { endSession, passwordMatches, requireCoach, startSession } from "@/lib/auth";
import { deleteSubmission, getSubmission, setStatus, type Status } from "@/lib/store";
import { createClient, getClient, markRead, markReviewed, sendMessage, setProgram, type Program } from "@/lib/app";
import { removeClientEverywhere, update } from "@/lib/db";
import { pushClient } from "@/lib/push";
import { createLive, createSquad, deleteLive, deleteSquad, getSquad, jitsiLink, liveWhen, setSquad, ukLocalToIso } from "@/lib/social";
import { listClients, logsFor, messagesFor, statsFrom, videoMap, type CheckinData, type Log, type WorkoutData } from "@/lib/app";
import { draftPlan, draftReply } from "@/lib/ai";
import { after } from "next/server";

// Slow down password guessing: 10 tries per 15 minutes per server instance.
let tries: number[] = [];

export async function login(_prev: { error: string }, form: FormData): Promise<{ error: string }> {
  const now = Date.now();
  tries = tries.filter((t) => now - t < 15 * 60_000);
  if (tries.length >= 10) return { error: "Too many wrong tries. Wait 15 minutes, then try again." };
  if (!process.env.COACH_PASSWORD) return { error: "COACH_PASSWORD isn't set on the server yet." };
  if (!passwordMatches(String(form.get("password") ?? ""))) {
    tries.push(now);
    return { error: "Wrong password." };
  }
  await startSession();
  redirect("/coach");
}

export async function logout() {
  await endSession();
  redirect("/coach/login");
}

export async function updateStatus(form: FormData) {
  await requireCoach();
  const id = String(form.get("id"));
  await setStatus(id, String(form.get("status")) as Status);
  revalidatePath(`/coach/${id}`);
  revalidatePath("/coach");
}

export async function removeSubmission(form: FormData) {
  await requireCoach();
  const id = String(form.get("id"));
  await removeClientEverywhere(id);
  await deleteSubmission(id);
  revalidatePath("/coach");
  redirect("/coach");
}

// ---------- client app ----------
export async function giveAccess(form: FormData) {
  await requireCoach();
  const id = String(form.get("id"));
  const sub = await getSubmission(id);
  if (!sub) return;
  await createClient(sub);
  if (sub.status === "new" || sub.status === "contacted") await setStatus(id, "client");
  revalidatePath(`/coach/${id}`);
}

/** New link: every old link and logged-in phone stops working. */
export async function newLink(form: FormData) {
  await requireCoach();
  const id = String(form.get("id"));
  const c = await getClient(id);
  if (!c) return;
  await update("clients", { id }, { link_version: c.link_version + 1 });
  revalidatePath(`/coach/${id}`);
}

export async function saveProgram(id: string, program: Program): Promise<{ ok: boolean }> {
  await requireCoach();
  const clean: Program = {
    note: String(program.note ?? "").slice(0, 600),
    targets: program.targets
      ? {
          calories: Math.max(0, Math.min(6000, Number(program.targets.calories) || 0)),
          protein: Math.max(0, Math.min(400, Number(program.targets.protein) || 0)),
          steps: Math.max(0, Math.min(40000, Number(program.targets.steps) || 0)),
          waterL: Math.max(0, Math.min(8, Number(program.targets.waterL) || 0)),
        }
      : undefined,
    sessions: (program.sessions ?? []).slice(0, 7).map((s, n) => ({
      title: String(s.title || `Day ${n + 1}`).slice(0, 40),
      focus: String(s.focus ?? "").slice(0, 80),
      finisher: String(s.finisher ?? "").slice(0, 120) || undefined,
      exercises: (s.exercises ?? [])
        .filter((e) => String(e.name ?? "").trim())
        .slice(0, 15)
        .map((e) => ({ name: String(e.name).trim().slice(0, 80), dose: String(e.dose ?? "").trim().slice(0, 40) || "3 × 10" })),
    })),
  };
  await setProgram(id, clean);
  revalidatePath(`/coach/${id}`);
  return { ok: true };
}

export async function coachSend(form: FormData) {
  await requireCoach();
  const id = String(form.get("id"));
  const body = String(form.get("body") ?? "").trim();
  await sendMessage(id, "coach", body);
  await markRead(id, "client");
  if (body) after(() => pushClient(id, { title: "💬 Your coach", body: body.slice(0, 140), url: "/app/chat", tag: "chat" }));
  const log = form.get("log");
  if (log) {
    await markReviewed(String(log));
    revalidatePath("/coach");
  }
  revalidatePath(`/coach/${id}`);
  revalidatePath("/coach");
}

export async function reviewCheckin(form: FormData) {
  await requireCoach();
  await markReviewed(String(form.get("log")));
  revalidatePath("/coach");
  const id = form.get("id");
  if (id) revalidatePath(`/coach/${id}`);
}

// ---------- squads ----------
export async function addSquad(form: FormData) {
  await requireCoach();
  await createSquad(String(form.get("name") ?? ""), Number(form.get("goal")));
  revalidatePath("/coach/squads");
}

export async function removeSquad(form: FormData) {
  await requireCoach();
  await deleteSquad(String(form.get("squad")));
  revalidatePath("/coach/squads");
}

export async function assignSquad(form: FormData) {
  await requireCoach();
  const id = String(form.get("id"));
  const squad = String(form.get("squad") ?? "");
  if (squad && !(await getSquad(squad))) return;
  await setSquad(id, squad || null);
  revalidatePath("/coach/squads");
  if (squad) after(() => pushClient(id, { title: "👥 You're in a squad!", body: "Train together, climb the board, cheer each other on.", url: "/app/squad" }));
}

// ---------- live sessions ----------
export async function addLive(_prev: { error: string }, form: FormData): Promise<{ error: string }> {
  await requireCoach();
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  const starts = ukLocalToIso(String(form.get("when") ?? ""));
  const minutes = Math.max(5, Math.min(240, Number(form.get("minutes")) || 45));
  const audience = String(form.get("audience") || "all");
  let link = String(form.get("link") ?? "").trim();
  if (!title) return { error: "Give it a title." };
  if (!starts) return { error: "Pick a date and time." };
  if (Date.parse(starts) + minutes * 60_000 < Date.now()) return { error: "That time has already passed." };
  if (audience !== "all" && !(await getSquad(audience))) return { error: "That squad doesn't exist." };
  if (link && !/^https:\/\/\S+$/.test(link)) return { error: "The link must start with https://" };
  if (!link) link = jitsiLink();
  const live = await createLive({ title, starts_at: starts, minutes, link: link.slice(0, 500), audience });
  after(async () => {
    const who = (await listClients()).filter((c) => audience === "all" || c.squad_id === audience);
    await Promise.all(who.map((c) => pushClient(c.id, { title: `📅 Live: ${live.title}`, body: `${liveWhen(live.starts_at)}. Tap to see it.`, url: "/app", tag: `live-${live.id}` })));
  });
  revalidatePath("/coach/live");
  return { error: "" };
}

export async function removeLive(form: FormData) {
  await requireCoach();
  await deleteLive(String(form.get("live")));
  revalidatePath("/coach/live");
}

// ---------- AI drafts (the coach always checks before anything is sent) ----------
export async function aiDraftPlan(id: string): Promise<{ program?: Program; coachNotes?: string; error?: string }> {
  await requireCoach();
  const [sub, c] = await Promise.all([getSubmission(id), getClient(id)]);
  if (!sub || !c) return { error: "Client not found." };
  const videos = Object.keys(await videoMap());
  const r = await draftPlan(sub, c.program, videos);
  return r.ok ? { program: r.value.program, coachNotes: r.value.coachNotes } : { error: r.error };
}

export async function aiDraftReply(id: string, logId: string): Promise<{ text?: string; error?: string }> {
  await requireCoach();
  const sub = await getSubmission(id);
  if (!sub) return { error: "Client not found." };
  const [logs, chat] = await Promise.all([logsFor(id), messagesFor(id)]);
  const checkin = logs.find((l) => l.id === logId && l.kind === "checkin") as Log<CheckinData> | undefined;
  if (!checkin) return { error: "Check-in not found." };
  const workouts = logs.filter((l) => l.kind === "workout") as Log<WorkoutData>[];
  const r = await draftReply(sub, checkin, statsFrom(sub, logs), workouts, chat);
  return r.ok ? { text: r.value } : { error: r.error };
}
