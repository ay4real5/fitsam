import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getClient, type Client } from "./app";
import { getSubmission, type Submission } from "./store";

// Clients log in with a personal link the coach sends on WhatsApp:
//   /join/<id>?k=<signature>
// No password to forget. The link carries a version number: "New link" in the
// coach page bumps it, which logs out every old link and phone.

const COOKIE = "client_session";
const MAX_AGE = 60 * 60 * 24 * 365;

function secret(): string {
  const s = process.env.SESSION_SECRET || process.env.COACH_PASSWORD;
  if (!s) throw new Error("Set SESSION_SECRET.");
  return `client:${s}`;
}

const sig = (id: string, ver: number) =>
  createHmac("sha256", secret()).update(`${id}:${ver}`).digest("base64url").slice(0, 32);

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const joinPath = (c: Client) => `/join/${c.id}?k=${sig(c.id, c.link_version)}`;

export function joinOk(c: Client, k: string | null): boolean {
  return Boolean(k) && same(k!, sig(c.id, c.link_version));
}

export async function startClientSession(c: Client) {
  (await cookies()).set(COOKIE, `${c.id}.${c.link_version}.${sig(c.id, c.link_version)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function currentClient(): Promise<{ client: Client; sub: Submission } | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, ver, s] = raw.split(".");
  if (!id || !ver || !s || !same(s, sig(id, Number(ver)))) return null;
  const client = await getClient(id);
  if (!client || client.link_version !== Number(ver)) return null;
  const sub = await getSubmission(id);
  return sub ? { client, sub } : null;
}

export async function requireClient() {
  const me = await currentClient();
  if (!me) redirect("/open");
  return me;
}
