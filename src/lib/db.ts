import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DATA_DIR, sb, usingSupabase } from "./store";

// Tiny table helper for the app tables (clients, logs, messages, exercise_videos).
// Supabase (PostgREST) when keys are set, otherwise one JSON file per table in .data/.

export type Row = Record<string, unknown>;
type Eq = Record<string, string | number | boolean>;
type Query = { eq?: Eq; in?: [string, string[]]; order?: [string, "asc" | "desc"]; limit?: number };

const enc = encodeURIComponent;

function qs(q: Query = {}): string {
  const parts: string[] = ["select=*"];
  for (const [k, v] of Object.entries(q.eq ?? {})) parts.push(`${enc(k)}=eq.${enc(String(v))}`);
  if (q.in) parts.push(`${enc(q.in[0])}=in.(${q.in[1].map((v) => enc(`"${v}"`)).join(",")})`);
  if (q.order) parts.push(`order=${enc(q.order[0])}.${q.order[1]}`);
  if (q.limit) parts.push(`limit=${q.limit}`);
  return parts.join("&");
}

const file = (table: string) => path.join(DATA_DIR, `${table}.json`);

async function readLocal(table: string): Promise<Row[]> {
  try {
    return JSON.parse(await fs.readFile(file(table), "utf8")) as Row[];
  } catch {
    return [];
  }
}

async function writeLocal(table: string, rows: Row[]) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(`${file(table)}.tmp`, JSON.stringify(rows, null, 2));
  await fs.rename(`${file(table)}.tmp`, file(table));
}

function matches(r: Row, q: Query): boolean {
  for (const [k, v] of Object.entries(q.eq ?? {})) if (r[k] !== v) return false;
  if (q.in && !q.in[1].includes(String(r[q.in[0]]))) return false;
  return true;
}

export async function select<T extends Row>(table: string, q: Query = {}): Promise<T[]> {
  if (usingSupabase) {
    const res = await sb(`/rest/v1/${table}?${qs(q)}`);
    return (await res.json()) as T[];
  }
  let rows = (await readLocal(table)).filter((r) => matches(r, q));
  if (q.order) {
    const [col, dir] = q.order;
    rows = rows.sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : String(a[col]) > String(b[col]) ? 1 : 0) * (dir === "asc" ? 1 : -1));
  }
  return (q.limit ? rows.slice(0, q.limit) : rows) as T[];
}

export async function one<T extends Row>(table: string, eq: Eq): Promise<T | null> {
  return (await select<T>(table, { eq, limit: 1 }))[0] ?? null;
}

export async function insert<T extends Row>(table: string, row: Row): Promise<T> {
  if (usingSupabase) {
    const res = await sb(`/rest/v1/${table}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(row),
    });
    return ((await res.json()) as T[])[0];
  }
  const full = { id: randomUUID(), created_at: new Date().toISOString(), ...row };
  const rows = await readLocal(table);
  rows.push(full);
  await writeLocal(table, rows);
  return full as unknown as T;
}

export async function update(table: string, eq: Eq, patch: Row): Promise<void> {
  if (usingSupabase) {
    const filter = Object.entries(eq).map(([k, v]) => `${enc(k)}=eq.${enc(String(v))}`).join("&");
    await sb(`/rest/v1/${table}?${filter}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(patch),
    });
    return;
  }
  const rows = await readLocal(table);
  for (const r of rows) if (matches(r, { eq })) Object.assign(r, patch);
  await writeLocal(table, rows);
}

export async function upsertByName(table: string, row: Row & { name: string }): Promise<void> {
  if (usingSupabase) {
    await sb(`/rest/v1/${table}?on_conflict=name`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(row),
    });
    return;
  }
  const rows = (await readLocal(table)).filter((r) => r.name !== row.name);
  rows.push({ created_at: new Date().toISOString(), ...row });
  await writeLocal(table, rows);
}

export async function remove(table: string, eq: Eq): Promise<void> {
  if (usingSupabase) {
    const filter = Object.entries(eq).map(([k, v]) => `${enc(k)}=eq.${enc(String(v))}`).join("&");
    await sb(`/rest/v1/${table}?${filter}`, { method: "DELETE" });
    return;
  }
  await writeLocal(table, (await readLocal(table)).filter((r) => !matches(r, { eq })));
}

/** Local mode has no foreign keys: clear a client's app data by hand. */
export async function removeClientEverywhere(id: string): Promise<void> {
  if (usingSupabase) return; // on delete cascade does it
  await remove("logs", { client_id: id });
  await remove("messages", { client_id: id });
  await remove("push_subs", { client_id: id });
  await remove("cheers", { from_id: id });
  await remove("cheers", { to_id: id });
  await remove("clients", { id });
}
