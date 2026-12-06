import type { Metadata } from "next";
import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { listSubmissions, usingSupabase, type Submission } from "@/lib/store";
import { allLogs, listClients, statsFrom, ukDay, unreadFrom, type CheckinData, type Log, type WorkoutData } from "@/lib/app";
import { STEPS, labelFor } from "@/lib/questions";
import { TEMPLATES, waText } from "@/lib/templates";
import CoachHeader from "@/components/CoachHeader";
import PushButton from "@/components/PushButton";
import { reviewCheckin } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Coach · Today", robots: { index: false } };

const goalField = STEPS[1].fields.find((f) => f.id === "goal")!;
const first = (s: Submission) => String(s.answers.firstName ?? s.name.split(" ")[0]);
const hoursSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 3_600_000);
const ago = (iso: string) => {
  const h = hoursSince(iso);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};
const FACE = ["", "😫", "😕", "🙂", "😃", "⚡"];
const within7Days = (iso: string) => Date.now() - Date.parse(iso) < 7 * 86_400_000;

function Card({ children, tone = "line" }: { children: React.ReactNode; tone?: "line" | "warn" | "accent" }) {
  const b = tone === "warn" ? "border-warn/50" : tone === "accent" ? "border-accent/60" : "border-line";
  return <li className={`rounded-2xl border ${b} bg-surface p-4`}>{children}</li>;
}

function Wa({ href, label = "WhatsApp" }: { href: string | null; label?: string }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="btn !px-4 !py-2 text-sm">
      {label}
    </a>
  );
}

export default async function CoachToday() {
  await requireCoach();
  const [subs, clients, logs, unread] = await Promise.all([listSubmissions(), listClients(), allLogs(), unreadFrom("client")]);
  const subById = new Map(subs.map((s) => [s.id, s]));
  const clientIds = new Set(clients.map((c) => c.id));
  const logsBy = new Map<string, Log[]>();
  for (const l of logs) logsBy.set(l.client_id, [...(logsBy.get(l.client_id) ?? []), l]);
  const today = ukDay();

  const people = clients
    .map((c) => ({ c, sub: subById.get(c.id) }))
    .filter((x): x is { c: (typeof clients)[number]; sub: Submission } => Boolean(x.sub))
    .map((x) => ({ ...x, stats: statsFrom(x.sub, logsBy.get(x.c.id) ?? []) }));

  const leads = subs
    .filter((s) => s.status === "new" && !clientIds.has(s.id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const checkins = (logs.filter((l) => l.kind === "checkin" && !l.reviewed) as Log<CheckinData>[]).filter((l) => subById.has(l.client_id));
  const chats = [...new Set(unread.map((m) => m.client_id))]
    .filter((id) => subById.has(id))
    .map((id) => ({ id, msgs: unread.filter((m) => m.client_id === id) }));
  const quiet = people.filter(({ c, stats }) =>
    stats.daysSinceWorkout === null ? hoursSince(c.created_at) >= 72 : stats.daysSinceWorkout >= 5,
  );
  const wins = (logs.filter((l) => l.kind === "workout" && l.day === today) as Log<WorkoutData>[]).filter((l) => subById.has(l.client_id));

  const kpis: [string, string][] = [
    [String(subs.filter((s) => within7Days(s.created_at)).length), "new leads (7 days)"],
    [String(people.length), "clients in the app"],
    [String(people.reduce((n, p) => n + p.stats.workoutsThisWeek, 0)), "workouts this week"],
    [people.length ? `${Math.round(people.reduce((n, p) => n + p.stats.adherence, 0) / people.length)}%` : "–", "avg. on plan"],
  ];
  const needs = leads.length + checkins.length + chats.length + quiet.length;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-5">
      <CoachHeader badges={{ "/coach": needs || undefined, "/coach/leads": leads.length || undefined }} />
      {!usingSupabase && (
        <p className="mt-3 rounded-lg bg-warn/15 p-2 text-xs text-warn">Test mode: saving to a local file.</p>
      )}

      <div className="mt-4">
        <PushButton who="coach" what="New leads, messages, check-ins and wins, the moment they happen." />
      </div>

      <section className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {kpis.map(([v, k]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface p-3">
            <p className="font-display text-3xl text-accent">{v}</p>
            <p className="text-xs text-muted">{k}</p>
          </div>
        ))}
      </section>

      <h1 className="font-display mt-8 text-3xl">
        Needs you {needs > 0 && <span className="text-accent">· {needs}</span>}
      </h1>
      {needs === 0 && (
        <p className="mt-2 rounded-2xl border border-line bg-surface p-5 text-center text-muted">
          All clear 🎉 No one is waiting on you.
        </p>
      )}

      {leads.length > 0 && (
        <section className="mt-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">New leads: reply fast, it wins clients</h2>
          <ul className="mt-2 space-y-2">
            {leads.map((s) => {
              const late = hoursSince(s.created_at) >= 24;
              return (
                <Card key={s.id} tone={late ? "warn" : "line"}>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {s.name} {s.health_flag && <span className="text-warn" title="Health check: a yes">⚠ GP check</span>}
                      </p>
                      <p className="text-sm text-muted">
                        {labelFor(goalField, s.goal)} · <span className={late ? "font-semibold text-warn" : ""}>waiting {ago(s.created_at)}</span>
                      </p>
                    </div>
                    <Wa href={waText(s.phone, s.health_flag ? TEMPLATES.health(first(s)) : TEMPLATES.lead(first(s)))} />
                    <Link href={`/coach/${s.id}`} className="btn btn-ghost !px-4 !py-2 text-sm">Open</Link>
                  </div>
                </Card>
              );
            })}
          </ul>
        </section>
      )}

      {chats.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Messages</h2>
          <ul className="mt-2 space-y-2">
            {chats.map(({ id, msgs }) => (
              <Card key={id} tone="accent">
                <Link href={`/coach/${id}#chat`} className="flex items-center gap-3">
                  <span className="text-2xl">💬</span>
                  <span className="min-w-0 flex-1">
                    <b>{subById.get(id)!.name}</b> <span className="text-sm text-muted">· {msgs.length} new · {ago(msgs[0].created_at)}</span>
                    <span className="block truncate text-sm text-muted">&ldquo;{msgs[0].body}&rdquo;</span>
                  </span>
                  <span className="text-accent">Reply →</span>
                </Link>
              </Card>
            ))}
          </ul>
        </section>
      )}

      {checkins.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Check-ins to review</h2>
          <ul className="mt-2 space-y-2">
            {checkins.map((l) => {
              const s = subById.get(l.client_id)!;
              const d = l.data;
              return (
                <Card key={l.id}>
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {s.name} <span className="text-sm font-normal text-muted">· {ago(l.created_at)}</span>
                      </p>
                      <p className="text-sm">
                        {d.weight ? <b>{d.weight} kg · </b> : null}
                        energy {FACE[d.energy ?? 0]} sleep {FACE[d.sleep ?? 0]}
                      </p>
                      {d.wins && <p className="mt-1 truncate text-sm text-muted">✓ {d.wins}</p>}
                      {d.struggles && <p className="truncate text-sm text-muted">✗ {d.struggles}</p>}
                    </div>
                    <Link href={`/coach/${s.id}#checkins`} className="btn btn-ghost !px-4 !py-2 text-sm">Open</Link>
                    <form action={reviewCheckin}>
                      <input type="hidden" name="log" value={l.id} />
                      <button className="btn !px-4 !py-2 text-sm">✓ Done</button>
                    </form>
                  </div>
                </Card>
              );
            })}
          </ul>
        </section>
      )}

      {quiet.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Going quiet: a nudge now saves a client</h2>
          <ul className="mt-2 space-y-2">
            {quiet.map(({ sub, stats }) => (
              <Card key={sub.id}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{sub.name}</p>
                    <p className="text-sm text-muted">
                      {stats.daysSinceWorkout === null ? "Hasn't started yet" : `No workout for ${stats.daysSinceWorkout} days`} · {stats.adherence}% on plan
                    </p>
                  </div>
                  <Wa href={waText(sub.phone, TEMPLATES.quiet(first(sub)))} label="Nudge" />
                  <Link href={`/coach/${sub.id}`} className="btn btn-ghost !px-4 !py-2 text-sm">Open</Link>
                </div>
              </Card>
            ))}
          </ul>
        </section>
      )}

      <h2 className="font-display mt-10 text-2xl">Wins today {wins.length > 0 && <span className="text-accent">· {wins.length} workout{wins.length > 1 ? "s" : ""}</span>}</h2>
      {wins.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No workouts logged yet today.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {[...new Set(wins.map((w) => w.client_id))].map((cid) => {
            const s = subById.get(cid)!;
            const mine = wins.filter((w) => w.client_id === cid);
            const w = mine[0];
            return (
              <Card key={cid} tone="accent">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-2xl">🏆</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {s.name} {mine.length > 1 && <span className="text-sm text-accent">· {mine.length} workouts today</span>}
                    </p>
                    <p className="text-sm text-muted">
                      {w.data.title} · {w.data.exercises.length} exercises{w.data.minutes ? ` · ${w.data.minutes} min` : ""}{" "}
                      {w.data.feel ? ["", "😫", "😕", "🙂", "💪", "🔥"][w.data.feel] : ""}
                    </p>
                  </div>
                  <Wa href={waText(s.phone, TEMPLATES.win(first(s)))} label="Hype them" />
                </div>
              </Card>
            );
          })}
        </ul>
      )}
    </main>
  );
}
