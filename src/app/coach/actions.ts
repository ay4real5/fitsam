"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { endSession, passwordMatches, requireCoach, startSession } from "@/lib/auth";
import { deleteSubmission, getSubmission, setStatus, type Status } from "@/lib/store";
import { createClient, getClient, markRead, markReviewed, sendMessage, setProgram, type Program } from "@/lib/app";
import { removeClientEverywhere, update } from "@/lib/db";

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
  await sendMessage(id, "coach", String(form.get("body") ?? ""));
  await markRead(id, "client");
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
