import Link from "next/link";
import { requireClient } from "@/lib/clientauth";
import { logsFor, statsFrom, type WorkoutData, type Log } from "@/lib/app";
import ShareCard from "@/components/ShareCard";
import { when } from "@/lib/contact";

export const instant = false;

const weeksSince = (iso: string) => Math.max(1, Math.ceil((Date.now() - Date.parse(iso)) / (7 * 86_400_000)));

function WeightChart({ points }: { points: { day: string; kg: number }[] }) {
  if (points.length < 2) {
    return <p className="text-sm text-muted">Your weight chart appears after your first check-in.</p>;
  }
  const W = 320, H = 120, pad = 8;
  const kgs = points.map((p) => p.kg);
  const lo = Math.min(...kgs) - 0.5, hi = Math.max(...kgs) + 0.5;
  const x = (n: number) => pad + (n / (points.length - 1)) * (W - pad * 2);
  const y = (kg: number) => pad + (1 - (kg - lo) / (hi - lo)) * (H - pad * 2);
  const d = points.map((p, n) => `${n ? "L" : "M"}${x(n).toFixed(1)},${y(p.kg).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Weight from ${kgs[0]} kg to ${kgs.at(-1)} kg`}>
      <path d={`${d} L${x(points.length - 1)},${H} L${x(0)},${H} Z`} fill="var(--brand-accent)" opacity="0.12" />
      <path d={d} fill="none" stroke="var(--brand-accent)" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, n) => (
        <circle key={n} cx={x(n)} cy={y(p.kg)} r="3" fill="var(--brand-accent)" />
      ))}
    </svg>
  );
}

export default async function Progress({ searchParams }: PageProps<"/app/progress">) {
  const { client, sub } = await requireClient();
  const { checkin } = await searchParams;
  const logs = await logsFor(client.id);
  const s = statsFrom(sub, logs);
  const workouts = logs.filter((l) => l.kind === "workout") as Log<WorkoutData>[];
  const change = s.startKg !== null && s.nowKg !== null ? Math.round((s.nowKg - s.startKg) * 10) / 10 : null;
  const weeks = weeksSince(client.created_at);

  return (
    <main className="mx-auto w-full max-w-xl space-y-6 px-4">
      {checkin && (
        <p role="status" className="rounded-2xl border border-accent/60 bg-accent/10 p-4 text-sm">
          Check-in sent ✓ Your coach will look at it and tune your plan.
        </p>
      )}
      <h1 className="font-display text-4xl">Progress</h1>

      <section className="grid grid-cols-3 gap-2 text-center">
        {[
          [String(s.workoutsTotal), "workouts"],
          [`🔥${s.streak}`, "day streak"],
          [`${s.adherence}%`, "on plan"],
        ].map(([v, k]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface p-3">
            <p className="font-display text-3xl text-accent">{v}</p>
            <p className="text-xs text-muted">{k}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl">Weight</h2>
          {change !== null && (
            <span className={`font-semibold ${change < 0 ? "text-accent" : ""}`}>
              {change > 0 ? "+" : ""}
              {change} kg
            </span>
          )}
        </div>
        <div className="mt-3">
          <WeightChart points={s.weights} />
        </div>
        <Link href="/app/checkin" className="btn btn-ghost mt-4 w-full">
          {s.checkinDue ? "Do this week's check-in" : "New check-in"}
        </Link>
      </section>

      <ShareCard name={String(sub.answers.firstName ?? "")} kgChange={change} workouts={s.workoutsTotal} streak={s.streak} weeks={weeks} />

      <section>
        <h2 className="font-display text-2xl">Recent workouts</h2>
        {workouts.length === 0 && <p className="mt-2 text-sm text-muted">Your first one is waiting on the Train tab.</p>}
        <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface">
          {workouts.slice(0, 10).map((w) => (
            <li key={w.id} className="flex items-center justify-between p-3">
              <span>
                <b>{w.data.title}</b>
                <span className="block text-xs text-muted">{w.data.focus}</span>
              </span>
              <span className="text-right text-xs text-muted">
                {when(w.created_at)}
                {w.data.minutes ? <span className="block">{w.data.minutes} min</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
