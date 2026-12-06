import Link from "next/link";
import { brand } from "@/lib/brand";
import { requireClient } from "@/lib/clientauth";
import { logsFor, nextSession, statsFrom, touchClient, ukDay, messagesFor, type HabitData, type Log } from "@/lib/app";
import HabitToggles from "@/components/HabitToggles";
import PushButton from "@/components/PushButton";
import { getSquad, liveFor, liveWhen, squadBoard, upcomingLive, type Live } from "@/lib/social";
import { listSubmissions } from "@/lib/store";

export const instant = false;

function greeting(): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(new Date()));
  return h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
}

const liveSoon = (l: Live) => Date.parse(l.starts_at) - Date.now() < 15 * 60_000;
const within7Days = (l: Live) => Date.parse(l.starts_at) - Date.now() < 7 * 86_400_000;

export default async function Today({ searchParams }: PageProps<"/app">) {
  const { client, sub } = await requireClient();
  const { welcome } = await searchParams;
  await touchClient(client.id);
  const logs = await logsFor(client.id);
  const stats = statsFrom(sub, logs);
  const today = ukDay();
  const habits = (logs.find((l) => l.kind === "habits" && l.day === today) as Log<HabitData> | undefined)?.data ?? {};
  const doneToday = logs.some((l) => l.kind === "workout" && l.day === today);
  const session = nextSession(client.program, stats.workoutsTotal);
  const unread = (await messagesFor(client.id)).filter((m) => m.sender === "coach" && !m.read).length;
  const t = client.program.targets;
  const first = String(sub.answers.firstName ?? "");
  const ring = Math.min(1, stats.workoutsThisWeek / stats.weeklyTarget);
  const live = liveFor(await upcomingLive(), client).filter(within7Days)[0];
  const squad = client.squad_id ? await getSquad(client.squad_id) : null;
  const board = squad ? await squadBoard(squad, new Map((await listSubmissions()).map((s) => [s.id, s]))) : null;
  const myRank = board ? board.rows.findIndex((r) => r.id === client.id) + 1 : 0;

  return (
    <main className="mx-auto w-full max-w-xl space-y-6 px-4">
      {welcome && (
        <div className="rounded-2xl border border-accent/60 bg-accent/10 p-4 text-sm">
          <p className="font-semibold">Welcome to {brand.name}, {first} 👋</p>
          <p className="mt-1 text-muted">This is your coaching app. Your plan, workouts and coach are all here.</p>
        </div>
      )}

      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{greeting()},</p>
          <h1 className="font-display text-4xl">{first || "there"}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-center" title="Days in a row">
            <p className="font-display text-3xl text-accent">🔥{stats.streak}</p>
            <p className="text-[11px] text-muted">day streak</p>
          </div>
          <svg viewBox="0 0 36 36" width="56" height="56" role="img" aria-label={`${stats.workoutsThisWeek} of ${stats.weeklyTarget} workouts this week`}>
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--brand-line)" strokeWidth="4" />
            <circle
              cx="18" cy="18" r="15.5" fill="none" stroke="var(--brand-accent)" strokeWidth="4" strokeLinecap="round"
              strokeDasharray={`${ring * 97.4} 97.4`} transform="rotate(-90 18 18)"
            />
            <text x="18" y="21" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
              {stats.workoutsThisWeek}/{stats.weeklyTarget}
            </text>
          </svg>
        </div>
      </header>

      {unread > 0 && (
        <Link href="/app/chat" className="flex items-center gap-3 rounded-2xl border border-accent bg-surface p-4">
          <span className="text-2xl">💬</span>
          <span className="flex-1">
            <b>Your coach messaged you</b>
            <span className="block text-sm text-muted">{unread} new message{unread > 1 ? "s" : ""}</span>
          </span>
          <span className="text-accent">→</span>
        </Link>
      )}

      {live && (
        <section className="flex items-center gap-3 rounded-2xl border border-accent bg-accent/10 p-4">
          <span className="text-2xl" aria-hidden="true">🔴</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold uppercase tracking-widest text-accent">{liveSoon(live) ? "Live now" : "Live class"}</span>
            <b>{live.title}</b>
            <span className="block text-sm text-muted">{liveWhen(live.starts_at)} · {live.minutes} min</span>
          </span>
          <a href={live.link} target="_blank" rel="noreferrer" className={`btn !px-4 !py-2 text-sm ${liveSoon(live) ? "" : "btn-ghost"}`}>
            Join
          </a>
        </section>
      )}

      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        <div
          className="p-5"
          style={{ background: "radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, var(--brand-accent) 22%, transparent), transparent 60%)" }}
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            {doneToday ? "Done today ✓" : "Today's workout"}
          </p>
          {session ? (
            <>
              <h2 className="font-display mt-1 text-3xl">{session.title}</h2>
              <p className="text-muted">{session.focus}</p>
              <p className="mt-2 text-sm text-muted">
                {session.exercises.length} exercises · ~{String(sub.answers.sessionLength ?? "45")} min
              </p>
              <Link href="/app/workout" className="btn mt-4 w-full">
                {doneToday ? "Go again" : "Start workout"} →
              </Link>
            </>
          ) : (
            <p className="mt-2">{client.program.note || "Your coach is building your plan. You'll see it here soon."}</p>
          )}
        </div>
      </section>

      <HabitToggles
        today={habits}
        items={[
          { key: "steps", label: "Steps", sub: `${(t?.steps ?? 8000).toLocaleString("en-GB")} today`, icon: "👟" },
          { key: "water", label: "Water", sub: `${t?.waterL ?? 2} litres`, icon: "💧" },
          { key: "protein", label: "Protein", sub: `${t?.protein ?? 120} g`, icon: "🍗" },
          { key: "sleep", label: "Sleep", sub: "7+ hours", icon: "😴" },
        ]}
      />

      <div className="grid grid-cols-2 gap-2">
        <Link href="/app/form" className="rounded-2xl border border-line bg-surface p-4">
          <span className="text-2xl" aria-hidden="true">📹</span>
          <b className="mt-1 block">Form check</b>
          <span className="text-xs text-muted">Camera counts reps & checks form</span>
        </Link>
        <Link href="/app/squad" className="rounded-2xl border border-line bg-surface p-4">
          <span className="text-2xl" aria-hidden="true">👥</span>
          <b className="mt-1 block">{squad ? squad.name : "Squad"}</b>
          <span className="text-xs text-muted">
            {board && myRank ? `You're #${myRank} · team ${board.total}/${squad!.goal}` : "Train with others"}
          </span>
        </Link>
      </div>

      {stats.checkinDue && (
        <Link href="/app/checkin" className="flex items-center gap-3 rounded-2xl border border-warn/50 bg-warn/10 p-4">
          <span className="text-2xl">📋</span>
          <span className="flex-1">
            <b>Weekly check-in is due</b>
            <span className="block text-sm text-muted">2 minutes. Your coach uses it to tune your plan.</span>
          </span>
          <span className="text-warn">→</span>
        </Link>
      )}

      {t && (
        <section className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs uppercase tracking-wider text-muted">Daily food target</p>
          <p className="mt-1">
            <b className="font-display text-2xl text-accent">{t.calories.toLocaleString("en-GB")}</b> kcal ·{" "}
            <b>{t.protein} g</b> protein
          </p>
        </section>
      )}
      <PushButton who="client" what="Reminders, live classes and messages from your coach." />
    </main>
  );
}
