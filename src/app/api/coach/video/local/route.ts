import { promises as fs } from "node:fs";
import path from "node:path";
import { isCoach } from "@/lib/auth";
import { DATA_DIR } from "@/lib/store";

// Local testing only: stores the uploaded video in .data/videos.
export async function PUT(req: Request) {
  if (!(await isCoach()) || process.env.VERCEL) return new Response("Not allowed", { status: 401 });
  const p = new URL(req.url).searchParams.get("path") ?? "";
  if (!/^[a-z0-9-]+\.(mp4|mov|webm)$/.test(p)) return new Response("Bad name", { status: 400 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > 100 * 1024 * 1024) return new Response("Too big", { status: 413 });
  await fs.mkdir(path.join(DATA_DIR, "videos"), { recursive: true });
  await fs.writeFile(path.join(DATA_DIR, "videos", p), bytes);
  return Response.json({ ok: true });
}
