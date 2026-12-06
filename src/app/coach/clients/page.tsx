import type { Metadata } from "next";
import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { listSubmissions, type Submission } from "@/lib/store";
import { allLogs, listClients, statsFrom, type Log } from "@/lib/app";
import { when } from "@/lib/contact";
import CoachHeader from "@/components/CoachHeader";

export const instant = false;
export const metadata: Metadata = { title: "Clients", robots: { index: false } };

function Spark({ points }: { points: { kg: number }[] }) {
  if (points.length < 2) return <span className="text-xs text-muted">no check-ins yet</span>;
  const kgs = points.map((p) => p.kg);
  const lo = Math.min(...kgs), hi = Math.max(...kgs) || lo + 1;
  const d = kgs.map((k, n) => `${n ? "L" : "M"}${(n / (kgs.length - 1)) * 60},${20 - ((k - lo) / (hi - lo || 1)) * 18}`).join(" ");
  return (
    <svg viewBox="0 0 60 22" width="60" height="22" aria-hidden="true">
      <path d={d} fill="none" stroke="var(--brand-accent)" strokeWidth="2" />
    </svg>
  );
}

export default async function Clients() {
  await requireCoach();
  const [subs, clients, logs] = await Promise.all([listSubmissions(), listClients(), allLogs()]);
  const subById = new Map(subs.map((s) => [s.id, s]));
  const logsBy = new Map<string, Log[]>();
  for (const l of logs) logsBy.set(l.client_id, [...(logsBy.get(l.client_id) ?? []), l]);
  const rows = clients
    .map((c) => ({ c, sub: subById.get(c.id) }))
    .filter((x): x is { c: (typeof clients)[number]; sub: Submission } => Boolean(x.sub))
    .map((x) => ({ ...x, s: statsFrom(x.sub, logsBy.get(x.c.id) ?? []) }))
    .sort((a, b) => a.s.adherence - b.s.adherence); // who needs help first

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-5">
      <CoachHeader />
      <h1 className="font-display mt-6 text-3xl">Clients · {rows.length}</h1>
      <p className="text-sm text-muted">Lowest on-plan first, so you see who needs you.</p>
      {rows.length === 0 && (
        <p className="mt-4 rounded-2xl border border-line bg-surface p-5 text-center text-muted">
          No clients in the app yet. Open a lead and tap <b>Give app access</b>.
        </p>
      )}
      <ul className="mt-4 space-y-2">
        {rows.map(({ c, sub, s }) => {
          const change = s.startKg !== null && s.nowKg !== null ? Math.round((s.nowKg - s.startKg) * 10) / 10 : null;
          const tone = s.adherence >= 75 ? "bg-accent" : s.adherence >= 40 ? "bg-warn" : "bg-red-400";
          return (
            <li key={c.id}>
              <Link href={`/coach/${c.id}`} className="block rounded-2xl border border-line bg-surface p-4 hover:border-accent/60">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {sub.name} {s.streak > 1 && <span className="text-sm">🔥{s.streak}</span>}
                    </p>
                    <p className="text-xs text-muted">
                      {s.workoutsThisWeek}/{s.weeklyTarget} this week ·{" "}
                      {c.last_seen ? `last seen ${when(c.last_seen)}` : "hasn't opened the app yet"}
                    </p>
                  </div>
                  <div className="text-right">
                    <Spark points={s.weights} />
                    {change !== null && change !== 0 && (
                      <p className="text-xs font-semibold">
                        {change > 0 ? "+" : ""}
                        {change} kg
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                    <div className={`h-full ${tone}`} style={{ width: `${s.adherence}%` }} />
                  </div>
                  <span className="w-12 text-right text-xs font-semibold">{s.adherence}%</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
