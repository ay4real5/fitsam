import { timingSafeEqual } from "node:crypto";
import { allLogs, listClients, nextSession, statsFrom, ukDay, unreadFrom, type Log } from "@/lib/app";
import { listSubmissions } from "@/lib/store";
import { liveFor, upcomingLive } from "@/lib/social";
import { pushClient, pushCoach, pushReady, type Note } from "@/lib/push";

// Vercel Cron calls this twice a day (see vercel.json):
//   ?slot=morning  live classes today, check-ins due, the coach's to-do digest
//   ?slot=evening  streak at risk, nudge people who haven't trained for a while
// Each person gets at most one notification per run.

export const maxDuration = 60;

function authorised(req: Request) {
  const want = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!want) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(`Bearer ${want}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

const ukTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export async function GET(req: Request) {
  if (!authorised(req)) return Response.json({ ok: false }, { status: 401 });
  if (!pushReady) return Response.json({ ok: true, sent: 0, note: "push not configured" });
  const slot = new URL(req.url).searchParams.get("slot") === "evening" ? "evening" : "morning";
  const today = ukDay();
  const [subs, clients, logs, lives] = await Promise.all([listSubmissions(), listClients(), allLogs(), upcomingLive()]);
  const subById = new Map(subs.map((s) => [s.id, s]));
  const logsBy = new Map<string, Log[]>();
  for (const l of logs) logsBy.set(l.client_id, [...(logsBy.get(l.client_id) ?? []), l]);

  let sent = 0;
  for (const c of clients) {
    const sub = subById.get(c.id);
    if (!sub) continue;
    const mine = logsBy.get(c.id) ?? [];
    const st = statsFrom(sub, mine);
    const first = String(sub.answers.firstName ?? "");
    let note: Note | null = null;
    if (slot === "morning") {
      const live = liveFor(lives, c).find((l) => ukDay(new Date(l.starts_at)) === today && Date.parse(l.starts_at) > Date.now());
      if (live) note = { title: `🔴 Live today at ${ukTime(live.starts_at)}`, body: `${live.title}. Tap to see it and join.`, url: "/app", tag: `live-${live.id}` };
      else if (st.checkinDue) note = { title: "📋 Weekly check-in", body: `2 minutes, ${first}. Your coach uses it to tune your plan.`, url: "/app/checkin", tag: "checkin" };
    } else {
      const doneToday = mine.some((l) => l.day === today && (l.kind === "workout" || l.kind === "habits"));
      const next = nextSession(c.program, st.workoutsTotal);
      if (st.streak >= 2 && !doneToday) note = { title: `🔥 Keep your ${st.streak}-day streak`, body: "Train or tick one habit today to keep it going.", url: "/app", tag: "streak" };
      else if (next && st.workoutsThisWeek < st.weeklyTarget && (st.daysSinceWorkout ?? 3) >= 3 && !doneToday)
        note = { title: `💪 ${next.title} is ready, ${first}`, body: `${next.focus}. ${st.workoutsThisWeek}/${st.weeklyTarget} done this week.`, url: "/app/workout", tag: "workout" };
    }
    if (note) sent += await pushClient(c.id, note);
  }

  if (slot === "morning") {
    const clientIds = new Set(clients.map((c) => c.id));
    const leads = subs.filter((s) => s.status === "new" && !clientIds.has(s.id)).length;
    const checkins = logs.filter((l) => l.kind === "checkin" && !l.reviewed && subById.has(l.client_id)).length;
    const chats = new Set((await unreadFrom("client")).map((m) => m.client_id)).size;
    const parts = [leads && `${leads} lead${leads > 1 ? "s" : ""} waiting`, checkins && `${checkins} check-in${checkins > 1 ? "s" : ""}`, chats && `${chats} chat${chats > 1 ? "s" : ""}`].filter(Boolean);
    const liveToday = lives.filter((l) => ukDay(new Date(l.starts_at)) === today);
    if (liveToday.length) parts.push(`live at ${liveToday.map((l) => ukTime(l.starts_at)).join(", ")}`);
    if (parts.length) sent += await pushCoach({ title: "☀️ Your day", body: parts.join(" · "), url: "/coach", tag: "digest" });
  }
  return Response.json({ ok: true, slot, sent });
}
