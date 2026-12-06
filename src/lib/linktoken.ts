import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Each person's plan page lives at /plan/<id>?t=<token>. The token is a
// signature of the id, so nobody can open someone else's plan by guessing.

function key(): string {
  const s = process.env.SESSION_SECRET || process.env.COACH_PASSWORD;
  if (!s) throw new Error("Set SESSION_SECRET in the environment.");
  return `plan-link:${s}`;
}

export function linkToken(id: string): string {
  return createHmac("sha256", key()).update(id).digest("base64url").slice(0, 32);
}

export function linkOk(id: string, token: string | undefined | null): boolean {
  if (!token) return false;
  const a = Buffer.from(linkToken(id));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const planPath = (id: string) => `/plan/${id}?t=${linkToken(id)}`;
