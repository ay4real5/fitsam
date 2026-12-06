import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";

// One coach, one password (COACH_PASSWORD). After login the browser keeps a
// signed cookie for 30 days. Changing SESSION_SECRET logs everyone out.

const COOKIE = "coach_session";
const MAX_AGE = 60 * 60 * 24 * 30;

function secret(): string {
  const s = process.env.SESSION_SECRET || process.env.COACH_PASSWORD;
  if (!s) throw new Error("Set COACH_PASSWORD (and SESSION_SECRET) in the environment.");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordMatches(input: string): boolean {
  const pw = process.env.COACH_PASSWORD;
  if (!pw) return false;
  // Forgive copy-paste spaces and phone auto-capitals: compare trimmed + lowercase.
  // Compare HMACs so the lengths always match.
  const norm = (s: string) => s.trim().toLowerCase();
  return safeEqual(sign(`pw:${norm(input)}`), sign(`pw:${norm(pw)}`));
}

export async function startSession() {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  (await cookies()).set(COOKIE, `${exp}.${sign(`s:${exp}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isCoach(): Promise<boolean> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || !safeEqual(sig, sign(`s:${exp}`))) return false;
  await connection(); // the clock is read per request, never while prerendering
  return Number(exp) > Date.now() / 1000;
}

/** Use at the top of every coach page and action. */
export async function requireCoach() {
  if (!(await isCoach())) redirect("/coach/login");
}
