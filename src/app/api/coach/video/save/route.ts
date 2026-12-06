import { isCoach } from "@/lib/auth";
import { remove, upsertByName } from "@/lib/db";

// Step 2: link the uploaded file to the exercise name (or remove the link).
export async function POST(req: Request) {
  if (!(await isCoach())) return new Response("Not allowed", { status: 401 });
  const { name, path, remove: del } = (await req.json().catch(() => ({}))) as { name?: string; path?: string; remove?: boolean };
  if (!name || name.length > 80) return Response.json({ error: "Bad name" }, { status: 400 });
  if (del) {
    await remove("exercise_videos", { name });
    return Response.json({ ok: true });
  }
  if (!path || !/^[a-z0-9-]+\.(mp4|mov|webm)$/.test(path)) return Response.json({ error: "Bad path" }, { status: 400 });
  await upsertByName("exercise_videos", { name, path });
  return Response.json({ ok: true });
}
