import { isCoach } from "@/lib/auth";
import { currentClient } from "@/lib/clientauth";
import { dropSub, pushReady, saveSub } from "@/lib/push";

// A phone turns notifications on (POST) or off (DELETE).
// The cookie decides who it is: the coach, or a client.

type Body = { who?: string; sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };

export async function POST(req: Request) {
  if (!pushReady) return Response.json({ ok: false, message: "Notifications aren't set up yet." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as Body;
  const s = body.sub;
  if (!s?.endpoint?.startsWith("https://") || !s.keys?.p256dh || !s.keys?.auth || s.endpoint.length > 1000) {
    return Response.json({ ok: false }, { status: 400 });
  }
  const sub = { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
  if (body.who === "coach") {
    if (!(await isCoach())) return Response.json({ ok: false }, { status: 401 });
    await saveSub("coach", null, sub);
  } else {
    const me = await currentClient();
    if (!me) return Response.json({ ok: false }, { status: 401 });
    await saveSub("client", me.client.id, sub);
  }
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  if (!body.sub?.endpoint) return Response.json({ ok: false }, { status: 400 });
  if (!(await isCoach()) && !(await currentClient())) return Response.json({ ok: false }, { status: 401 });
  await dropSub(body.sub.endpoint);
  return Response.json({ ok: true });
}
