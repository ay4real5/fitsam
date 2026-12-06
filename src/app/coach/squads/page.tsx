import type { Metadata } from "next";
import { requireCoach } from "@/lib/auth";
import { listSubmissions } from "@/lib/store";
import { listClients } from "@/lib/app";
import { listSquads, squadBoard } from "@/lib/social";
import CoachHeader from "@/components/CoachHeader";
import { addSquad, assignSquad, removeSquad } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Squads", robots: { index: false } };

export default async function Squads() {
  await requireCoach();
  const [subs, clients, squads] = await Promise.all([listSubmissions(), listClients(), listSquads()]);
  const subById = new Map(subs.map((s) => [s.id, s]));
  const boards = await Promise.all(squads.map(async (sq) => ({ sq, board: await squadBoard(sq, subById) })));
  const people = clients.filter((c) => subById.has(c.id));

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-5">
      <CoachHeader />
      <h1 className="font-display mt-6 text-3xl">Squads</h1>
      <p className="text-sm text-muted">
        Small groups train better together. Members see a weekly leaderboard (first name + initial only), a shared goal, and can
        cheer each other 👏. Points: workout 10 · check-in 5 · form check 3 · each habit tick 1.
      </p>

      <form action={addSquad} className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-surface p-4">
        <label className="min-w-40 flex-1 text-xs text-muted">
          Squad name
          <input name="name" className="field mt-1 !py-2" placeholder="e.g. January Shred" maxLength={40} required />
        </label>
        <label className="w-36 text-xs text-muted">
          Team workouts / week
          <input name="goal" className="field mt-1 !py-2" inputMode="numeric" defaultValue={12} />
        </label>
        <button className="btn !py-2.5">Create squad</button>
      </form>

      <ul className="mt-6 space-y-4">
        {boards.map(({ sq, board }) => {
          const pct = Math.min(100, Math.round((board.total / sq.goal) * 100));
          return (
            <li key={sq.id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl">{sq.name}</h2>
                <form action={removeSquad}>
                  <input type="hidden" name="squad" value={sq.id} />
                  <button className="text-sm text-muted underline">Delete squad</button>
                </form>
              </div>
              <p className="mt-1 text-sm text-muted">
                Team goal: {board.total}/{sq.goal} workouts this week
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
              </div>
              {board.rows.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No members yet. Add clients below.</p>
              ) : (
                <ol className="mt-3 space-y-1 text-sm">
                  {board.rows.map((r, i) => (
                    <li key={r.id} className="flex justify-between">
                      <span>
                        {i + 1}. {subById.get(r.id)?.name}
                      </span>
                      <span className="text-muted">
                        {r.points} pts · {r.workouts} workouts · 👏{r.cheers}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ul>

      <h2 className="font-display mt-8 text-2xl">Who&rsquo;s in which squad</h2>
      {people.length === 0 && <p className="mt-1 text-sm text-muted">Give someone app access first.</p>}
      <ul className="mt-2 space-y-2">
        {people.map((c) => (
          <li key={c.id} className="rounded-2xl border border-line bg-surface p-3">
            <form action={assignSquad} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={c.id} />
              <span className="min-w-32 flex-1 font-semibold">{subById.get(c.id)!.name}</span>
              <select name="squad" defaultValue={c.squad_id ?? ""} className="field !w-auto !py-2" aria-label={`Squad for ${subById.get(c.id)!.name}`}>
                <option value="">No squad</option>
                {squads.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button className="btn btn-ghost !px-4 !py-2 text-sm">Save</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
