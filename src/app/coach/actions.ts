"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { endSession, passwordMatches, requireCoach, startSession } from "@/lib/auth";
import { deleteSubmission, setStatus, type Status } from "@/lib/store";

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
  await deleteSubmission(String(form.get("id")));
  revalidatePath("/coach");
  redirect("/coach");
}
