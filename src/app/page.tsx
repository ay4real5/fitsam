import Link from "next/link";
import { brand } from "@/lib/brand";
import { Logo } from "@/components/Logo";

const STEPS = [
  ["Tell us about you", "Five minutes: your goal, your body, your week."],
  ["Your coach reviews it", `A real person reads every answer and gets back to you ${brand.replyTime}.`],
  ["Start training", "A plan built for you, with video workouts and real support."],
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pb-10">
      <header className="flex items-center justify-between py-5">
        <Logo />
        {brand.instagram && (
          <a href={`https://instagram.com/${brand.instagram}`} className="text-sm text-muted">
            @{brand.instagram}
          </a>
        )}
      </header>

      {/* Coach photo slot: swap the gradient for <img src="/coach.jpg"> when you have one. */}
      <section
        className="relative mt-2 overflow-hidden rounded-3xl border border-line"
        style={{
          background:
            "radial-gradient(120% 80% at 80% 0%, color-mix(in srgb, var(--brand-accent) 35%, transparent), transparent 60%), linear-gradient(160deg, #1d2026, #0e0f11)",
        }}
      >
        <div className="px-6 pb-8 pt-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">Free assessment</p>
          <h1 className="font-display mt-3 text-5xl leading-[0.95] sm:text-6xl">
            Your body.
            <br />
            Your plan.
            <br />
            <span className="text-accent">Your coach.</span>
          </h1>
          <p className="mt-4 max-w-sm text-base text-muted">{brand.tagline}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {brand.promise.map((p) => (
              <li key={p} className="rounded-full border border-line bg-bg/60 px-3 py-1 text-sm">
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Link href="/start" className="btn mt-6 w-full text-lg">
        Start your free assessment →
      </Link>
      <p className="mt-2 text-center text-sm text-muted">Takes about 5 minutes · No payment</p>

      <section className="mt-10">
        <h2 className="font-display text-2xl">How it works</h2>
        <ol className="mt-4 space-y-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="flex gap-4 rounded-2xl border border-line bg-surface p-4">
              <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-lg text-on-accent">
                {i + 1}
              </span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Link href="/app" className="mt-8 block rounded-2xl border border-line bg-surface p-4 text-center text-sm">
        Already a client? <b className="text-accent">Open your app →</b>
      </Link>

      <footer className="mt-auto pt-12 text-center text-xs text-muted">
        © {brand.name} ·{" "}
        <Link href="/privacy" className="underline">
          Privacy
        </Link>
      </footer>
    </main>
  );
}
