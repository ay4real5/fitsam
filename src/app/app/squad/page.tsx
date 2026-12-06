import Link from "next/link";
import { requireClient } from "@/lib/clientauth";
import { listSubmissions } from "@/lib/store";
import { getSquad, squadBoard } from "@/lib/social";
import CheerButton from "@/components/CheerButton";

export const instant = false;

export default async function SquadPage() {
  const { client } = await requireClient();
  const squad = client.squad_id ? await getSquad(client.squad_id) : null;
  if (!squad) {
    return (
      <main className="mx-auto w-full max-w-xl px-4">
        <h1 className="font-display text-4xl">Squad</h1>
        <p className="mt-2 text-muted">You&rsquo;re not in a squad yet. Ask your coach to add you: training with others keeps you going.</p>
        <Link href="/app" className="btn btn-ghost mt-6">Back to today</Link>
      </main>
    );
  }
  const subs = new Map((await listSubmissions()).map((s) => [s.id, s]));
  const board = await squadBoard(squad, subs);
  const cheered = board.cheeredToday(client.id);
  const pct = Math.min(100, Math.round((board.total / squad.goal) * 100));
  const me = board.rows.findIndex((r) => r.id === client.id);

  return (
    <main className="mx-auto w-full max-w-xl space-y-5 px-4">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">Your squad</p>
        <h1 className="font-display text-4xl">{squad.name}</h1>
        {me >= 0 && <p className="text-muted">You&rsquo;re #{me + 1} this week with {board.rows[me].points} point{board.rows[me].points === 1 ? "" : "s"}</p>}
      </header>

      <section className="rounded-3xl border border-line bg-surface p-5">
        <p className="text-sm text-muted">Team goal this week</p>
        <p className="font-display text-3xl">
          <span className="text-accent">{board.total}</span>/{squad.goal} workouts
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted">{pct >= 100 ? "Goal smashed 🎉" : "Every workout you log moves the bar."}</p>
      </section>

      <section>
        <h2 className="font-display text-2xl">Leaderboard</h2>
        <p className="text-xs text-muted">Workout 10 · check-in 5 · form check 3 · habit tick 1. Resets every Monday.</p>
        <ol className="mt-2 space-y-2">
          {board.rows.map((r, i) => (
            <li key={r.id} className={`flex items-center gap-3 rounded-2xl border p-3 ${r.id === client.id ? "border-accent bg-accent/10" : "border-line bg-surface"}`}>
              <span className="font-display w-8 text-center text-2xl">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <span className="min-w-0 flex-1">
                <b>{r.id === client.id ? "You" : r.name}</b>
                <span className="block text-xs text-muted">
                  {r.workouts} workout{r.workouts === 1 ? "" : "s"} · 👏 {r.cheers}
                </span>
              </span>
              <span className="font-display text-2xl text-accent">{r.points}</span>
              {r.id !== client.id && <CheerButton to={r.id} name={r.name} done={cheered.has(r.id)} />}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
