import Link from "next/link";
import { requireClient } from "@/lib/clientauth";
import { lastTimes, logsFor, nextSession, videoMap, type WorkoutData } from "@/lib/app";
import WorkoutPlayer from "@/components/WorkoutLoader";

export const instant = false;

export default async function WorkoutPage() {
  const { client } = await requireClient();
  const workouts = await logsFor<WorkoutData>(client.id, "workout");
  const session = nextSession(client.program, workouts.length);
  if (!session) {
    return (
      <main className="mx-auto w-full max-w-xl px-4">
        <h1 className="font-display text-4xl">Train</h1>
        <p className="mt-2 text-muted">{client.program.note || "Your coach is building your plan."}</p>
        <Link href="/app" className="btn btn-ghost mt-6">Back to today</Link>
      </main>
    );
  }
  return <WorkoutPlayer session={session} last={lastTimes(workouts)} videos={await videoMap()} />;
}
