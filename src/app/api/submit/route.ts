import { cleanAnswers, healthFlag } from "@/lib/questions";
import { createSubmission, PHOTO_SLOTS, type PhotoFile } from "@/lib/store";
import { notifyCoach } from "@/lib/email";
import { planPath } from "@/lib/linktoken";
import { pushCoach } from "@/lib/push";
import { after } from "next/server";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // the form shrinks photos to ~300 KB first

// Best-effort limit per IP (resets when the server restarts): 5 per 10 minutes.
const hits = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}

const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (tooMany(ip)) {
    return Response.json({ ok: false, message: "Too many tries. Please wait a few minutes." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ ok: false, message: "Bad request" }, { status: 400 });
  }

  // Honeypot: people never see this box, bots fill it. Pretend it worked.
  if (String(form.get("website") ?? "") !== "") return Response.json({ ok: true });

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("answers") ?? "{}"));
  } catch {
    return Response.json({ ok: false, message: "Bad request" }, { status: 400 });
  }

  const { answers, errors } = cleanAnswers(raw);
  if (Object.keys(errors).length) {
    return Response.json({ ok: false, message: "Some answers need a look.", errors }, { status: 400 });
  }

  const photos: PhotoFile[] = [];
  for (const slot of PHOTO_SLOTS) {
    const f = form.get(`photo_${slot}`);
    if (!(f instanceof File) || f.size === 0) continue;
    if (f.size > MAX_PHOTO_BYTES) {
      return Response.json({ ok: false, message: "A photo is too big. Try another." }, { status: 400 });
    }
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (!isJpeg(bytes)) {
      return Response.json({ ok: false, message: "A photo couldn't be read. Try another." }, { status: 400 });
    }
    photos.push({ slot, bytes, type: "image/jpeg" });
  }

  try {
    const sub = await createSubmission(
      {
        name: `${answers.firstName} ${answers.lastName}`,
        email: String(answers.email),
        phone: String(answers.phone),
        goal: String(answers.goal),
        health_flag: healthFlag(answers),
        answers,
      },
      photos,
    );
    const site = process.env.SITE_URL?.replace(/\/$/, "") || new URL(req.url).origin;
    await notifyCoach(sub, site).catch((e) => console.error("[notify]", e));
    after(() => pushCoach({ title: `🆕 New lead: ${sub.name}`, body: sub.health_flag ? "Health check said yes: GP check first." : "Reply fast: it wins clients.", url: `/coach/${sub.id}` }));
    return Response.json({ ok: true, next: planPath(sub.id) });
  } catch (e) {
    console.error("[submit]", e);
    return Response.json(
      { ok: false, message: "Something went wrong saving your answers. Please try again." },
      { status: 500 },
    );
  }
}
