import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Answers } from "./questions";

// Where submissions live.
// - With SUPABASE_URL + SUPABASE_SECRET_KEY set: a Supabase Postgres table plus
//   a PRIVATE storage bucket for photos (see supabase/schema.sql).
// - Without them (local testing only): a JSON file in .data/ next to the app.

export const STATUSES = ["new", "contacted", "client", "not_fit"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  contacted: "Contacted",
  client: "Client",
  not_fit: "Not a fit",
};

export const PHOTO_SLOTS = ["front", "side", "back"] as const;
export type PhotoSlot = (typeof PHOTO_SLOTS)[number];

export type Submission = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  phone: string;
  goal: string;
  health_flag: boolean;
  status: Status;
  answers: Answers;
  photos: PhotoSlot[];
};

export type NewSubmission = Omit<Submission, "id" | "created_at" | "status" | "photos">;
export type PhotoFile = { slot: PhotoSlot; bytes: Uint8Array; type: string };

export const SB_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SB_KEY = process.env.SUPABASE_SECRET_KEY;
const BUCKET = process.env.SUPABASE_BUCKET || "intake-photos";
const TABLE = "submissions";

export const usingSupabase = Boolean(SB_URL && SB_KEY);

function sbHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: SB_KEY!, ...extra };
  // Legacy service_role keys are JWTs and go in Authorization too; new sb_secret_ keys don't.
  if (SB_KEY!.startsWith("eyJ")) h.Authorization = `Bearer ${SB_KEY}`;
  return h;
}

export async function sb(pathAndQuery: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${SB_URL}${pathAndQuery}`, {
    ...init,
    headers: { ...sbHeaders(), ...(init.headers as Record<string, string>) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase ${init.method || "GET"} ${pathAndQuery.split("?")[0]} -> ${res.status} ${body.slice(0, 300)}`);
  }
  return res;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (id: string) => UUID_RE.test(id);

// ---------- local fallback (dev only) ----------
export const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "submissions.json");

async function localAll(): Promise<Submission[]> {
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8")) as Submission[];
  } catch {
    return [];
  }
}

async function localSave(all: Submission[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(all, null, 2));
  await fs.rename(tmp, DB_FILE);
}

function assertStorageReady() {
  if (!usingSupabase && process.env.VERCEL) {
    throw new Error("Storage not set up: add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel.");
  }
}

const photoPath = (id: string, slot: PhotoSlot) => `${id}/${slot}.jpg`;

// ---------- public API ----------
export async function createSubmission(data: NewSubmission, photos: PhotoFile[]): Promise<Submission> {
  assertStorageReady();
  const sub: Submission = {
    ...data,
    id: randomUUID(),
    created_at: new Date().toISOString(),
    status: "new",
    photos: photos.map((p) => p.slot),
  };

  if (usingSupabase) {
    for (const p of photos) {
      await sb(`/storage/v1/object/${BUCKET}/${photoPath(sub.id, p.slot)}`, {
        method: "POST",
        headers: { "Content-Type": p.type, "x-upsert": "true" },
        body: Buffer.from(p.bytes),
      });
    }
    await sb(`/rest/v1/${TABLE}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(sub),
    });
    return sub;
  }

  const dir = path.join(DATA_DIR, "photos", sub.id);
  if (photos.length) await fs.mkdir(dir, { recursive: true });
  for (const p of photos) await fs.writeFile(path.join(dir, `${p.slot}.jpg`), p.bytes);
  const all = await localAll();
  all.unshift(sub);
  await localSave(all);
  return sub;
}

export async function listSubmissions(): Promise<Submission[]> {
  if (usingSupabase) {
    const res = await sb(`/rest/v1/${TABLE}?select=*&order=created_at.desc&limit=500`);
    return (await res.json()) as Submission[];
  }
  return localAll();
}

export async function getSubmission(id: string): Promise<Submission | null> {
  if (!isId(id)) return null;
  if (usingSupabase) {
    const res = await sb(`/rest/v1/${TABLE}?select=*&id=eq.${id}`);
    const rows = (await res.json()) as Submission[];
    return rows[0] ?? null;
  }
  return (await localAll()).find((s) => s.id === id) ?? null;
}

export async function setStatus(id: string, status: Status): Promise<void> {
  if (!isId(id) || !STATUSES.includes(status)) return;
  if (usingSupabase) {
    await sb(`/rest/v1/${TABLE}?id=eq.${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ status }),
    });
    return;
  }
  const all = await localAll();
  const s = all.find((x) => x.id === id);
  if (s) {
    s.status = status;
    await localSave(all);
  }
}

/**
 * Extra facts about a person after the assessment (package picked, payment).
 * Kept inside `answers` under keys starting with "_" so no table change is needed.
 * The question list never uses "_" keys, so they never show as answers.
 */
export type Meta = {
  _package?: string; // package they picked
  _pickedAt?: string;
  _paid?: { package: string; at: string; session: string };
};

export async function addMeta(id: string, patch: Meta, status?: Status): Promise<void> {
  const sub = await getSubmission(id);
  if (!sub) return;
  const answers = { ...sub.answers, ...patch } as Answers;
  if (usingSupabase) {
    await sb(`/rest/v1/${TABLE}?id=eq.${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(status ? { answers, status } : { answers }),
    });
    return;
  }
  const all = await localAll();
  const s = all.find((x) => x.id === id);
  if (s) {
    s.answers = answers;
    if (status) s.status = status;
    await localSave(all);
  }
}

export const metaOf = (s: Submission) => s.answers as unknown as Meta;

/** Erases a submission and its photos (UK GDPR right to erasure). */
export async function deleteSubmission(id: string): Promise<void> {
  if (!isId(id)) return;
  if (usingSupabase) {
    await sb(`/storage/v1/object/${BUCKET}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: PHOTO_SLOTS.map((s) => photoPath(id, s)) }),
    });
    await sb(`/rest/v1/${TABLE}?id=eq.${id}`, { method: "DELETE" });
    return;
  }
  await fs.rm(path.join(DATA_DIR, "photos", id), { recursive: true, force: true });
  await localSave((await localAll()).filter((s) => s.id !== id));
}

export async function readPhoto(id: string, slot: PhotoSlot): Promise<Uint8Array | null> {
  if (!isId(id) || !PHOTO_SLOTS.includes(slot)) return null;
  try {
    if (usingSupabase) {
      const res = await sb(`/storage/v1/object/authenticated/${BUCKET}/${photoPath(id, slot)}`);
      return new Uint8Array(await res.arrayBuffer());
    }
    return new Uint8Array(await fs.readFile(path.join(DATA_DIR, "photos", id, `${slot}.jpg`)));
  } catch {
    return null;
  }
}
