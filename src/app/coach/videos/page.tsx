import type { Metadata } from "next";
import { requireCoach } from "@/lib/auth";
import { listClients, videoMap } from "@/lib/app";
import { libraryNames } from "@/lib/starter";
import CoachHeader from "@/components/CoachHeader";
import VideoLibrary from "@/components/VideoLibrary";

export const instant = false;
export const metadata: Metadata = { title: "Exercise videos", robots: { index: false } };

export default async function Videos() {
  await requireCoach();
  const [clients, have] = await Promise.all([listClients(), videoMap()]);
  const used = clients.flatMap((c) => (c.program.sessions ?? []).flatMap((s) => s.exercises.map((e) => e.name)));
  const names = [...new Set([...used, ...libraryNames(), ...Object.keys(have)])].filter(Boolean).sort();
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-5">
      <CoachHeader />
      <h1 className="font-display mt-6 text-3xl">Exercise videos</h1>
      <p className="mt-1 text-sm text-muted">
        Film each exercise once (10–20 seconds, side-on, phone sideways). It plays in every client&rsquo;s workout, so
        your clients train with <i>you</i>, not a stranger on YouTube.
      </p>
      <div className="mt-5">
        <VideoLibrary names={names} have={have} />
      </div>
    </main>
  );
}
