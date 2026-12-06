import type { Metadata } from "next";
import { requireCoach } from "@/lib/auth";
import { listSquads, liveWhen, upcomingLive } from "@/lib/social";
import CoachHeader from "@/components/CoachHeader";
import LiveForm from "@/components/LiveForm";
import { removeLive } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Live sessions", robots: { index: false } };

export default async function LivePage() {
  await requireCoach();
  const [lives, squads] = await Promise.all([upcomingLive(), listSquads()]);
  const squadName = new Map(squads.map((s) => [s.id, s.name]));

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-5">
      <CoachHeader />
      <h1 className="font-display mt-6 text-3xl">Live sessions</h1>
      <p className="text-sm text-muted">
        Schedule a class. Clients see it on their Today screen with a Join button and get a notification now and on the day.
        Leave the link empty for a free video room (Jitsi, no account needed), or paste your own Zoom / Google Meet link.
      </p>

      <LiveForm squads={squads.map((s) => ({ id: s.id, name: s.name }))} />

      <h2 className="font-display mt-8 text-2xl">Coming up</h2>
      {lives.length === 0 && <p className="mt-1 text-sm text-muted">Nothing scheduled.</p>}
      <ul className="mt-2 space-y-2">
        {lives.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{l.title}</p>
              <p className="text-sm text-muted">
                {liveWhen(l.starts_at)} · {l.minutes} min · {l.audience === "all" ? "everyone" : (squadName.get(l.audience) ?? "a squad")}
              </p>
            </div>
            <a href={l.link} target="_blank" rel="noreferrer" className="btn !px-4 !py-2 text-sm">
              Open room
            </a>
            <form action={removeLive}>
              <input type="hidden" name="live" value={l.id} />
              <button className="btn btn-ghost !px-4 !py-2 text-sm">Cancel</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
