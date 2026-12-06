import { isCoach } from "@/lib/auth";
import { SB_URL, sb, usingSupabase } from "@/lib/store";
import { VIDEO_BUCKET } from "@/lib/app";

// Step 1 of an upload: get a one-time URL so the video goes straight from the
// coach's phone to storage (videos are too big to pass through the server).
export async function POST(req: Request) {
  if (!(await isCoach())) return new Response("Not allowed", { status: 401 });
  const { name, type } = (await req.json().catch(() => ({}))) as { name?: string; type?: string };
  if (!name || !type?.startsWith("video/")) return Response.json({ error: "Pick a video file" }, { status: 400 });
  const ext = type.includes("quicktime") ? "mov" : type.includes("webm") ? "webm" : "mp4";
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "exercise";
  const path = `${slug}-${Date.now()}.${ext}`;
  if (!usingSupabase) {
    if (process.env.VERCEL) return Response.json({ error: "Storage not set up" }, { status: 500 });
    return Response.json({ path, local: `/api/coach/video/local?path=${encodeURIComponent(path)}` });
  }
  const res = await sb(`/storage/v1/object/upload/sign/${VIDEO_BUCKET}/${path}`, { method: "POST" });
  const { url } = (await res.json()) as { url: string };
  return Response.json({ path, upload: `${SB_URL}/storage/v1${url}` });
}
