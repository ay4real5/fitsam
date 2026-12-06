import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brand } from "@/lib/brand";
import { Logo } from "@/components/Logo";
import { linkOk } from "@/lib/linktoken";
import { getSubmission, metaOf } from "@/lib/store";
import { buildStarter } from "@/lib/starter";
import { stripeReady } from "@/lib/stripe";

export const instant = false;
export const metadata: Metadata = { title: `Your starter week · ${brand.name}`, robots: { index: false } };

export default async function PlanPage({ params, searchParams }: PageProps<"/plan/[id]">) {
  const { id } = await params;
  const { t, picked } = await searchParams;
  if (!linkOk(id, typeof t === "string" ? t : null)) notFound();
  const sub = await getSubmission(id);
  if (!sub) notFound();

  const a = sub.answers;
  const meta = metaOf(sub);
  const plan = buildStarter(a);
  const first = String(a.firstName ?? "");
  const want = String(a.want ?? "unsure");
  const recommended = brand.packages.find((p) => (p.for as readonly string[]).includes(want))?.id ?? "coached";
  const pickedPkg = brand.packages.find((p) => p.id === (typeof picked === "string" ? picked : meta._package));
  const payOnline = stripeReady();

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-16">
      <header className="py-5">
        <Logo />
      </header>

      <p className="text-sm font-semibold uppercase tracking-widest text-accent">Assessment received ✓</p>
      <h1 className="font-display mt-2 text-5xl leading-[0.95]">
        {first ? `${first}, here's` : "Here's"} your starter week
      </h1>
      <p className="mt-3 text-muted">
        Built from your answers. Your coach will review everything and message you {brand.replyTime}.
      </p>

      {plan.kind === "none" ? (
        <div className="mt-6 rounded-2xl border border-warn/50 bg-warn/10 p-5">
          <p className="font-semibold text-warn">Your plan comes from your coach</p>
          <p className="mt-1">{plan.reason}</p>
        </div>
      ) : (
        <>
          <section className="mt-6 grid grid-cols-2 gap-2">
            {[
              ["Calories", `${plan.calories.toLocaleString("en-GB")}`, "a day"],
              ["Protein", `${plan.protein} g`, "a day"],
              ["Steps", plan.steps.toLocaleString("en-GB"), "a day"],
              ["Water", `${plan.waterL} L`, "a day"],
            ].map(([k, v, s]) => (
              <div key={k} className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-xs uppercase tracking-wider text-muted">{k}</p>
                <p className="font-display mt-1 text-3xl text-accent">{v}</p>
                <p className="text-xs text-muted">{s}</p>
              </div>
            ))}
          </section>
          <p className="mt-2 text-sm text-muted">{plan.goalNote}</p>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-2xl">Your 3 workouts</h2>
            {plan.sessions.map((s) => (
              <details key={s.title} className="group rounded-2xl border border-line bg-surface p-4" open={s.title === "Day 1"}>
                <summary className="flex cursor-pointer list-none items-center justify-between">
                  <span>
                    <span className="font-display text-xl">{s.title}</span>
                    <span className="ml-2 text-sm text-muted">{s.focus}</span>
                  </span>
                  <span className="text-muted transition group-open:rotate-180">⌄</span>
                </summary>
                <ol className="mt-3 divide-y divide-line">
                  {s.exercises.map((e, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span>{e.name}</span>
                      <span className="shrink-0 font-semibold">{e.dose}</span>
                    </li>
                  ))}
                </ol>
                {s.finisher && <p className="mt-2 text-sm text-muted">Finish with: {s.finisher}</p>}
              </details>
            ))}
          </section>

          <section className="mt-6 rounded-2xl border border-line bg-surface p-4 text-sm">
            <p className="font-semibold">Coach&rsquo;s tips for week one</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              {plan.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section id="packages" className="mt-12 scroll-mt-4">
        <h2 className="font-display text-3xl">Keep going with your coach</h2>
        <p className="mt-1 text-muted">
          This week is a taster. Pick how you want to be coached and your full plan is built around you.
        </p>

        {pickedPkg && (
          <div role="status" className="mt-4 rounded-2xl border border-accent/60 bg-accent/10 p-4">
            <p className="font-semibold">
              {meta._paid ? "You're in. Payment received." : `You picked ${pickedPkg.name}.`}
            </p>
            {!meta._paid && (
              <p className="mt-1 text-sm">
                {payOnline
                  ? "Finish payment to lock in your place, or your coach will follow up."
                  : `Your coach will message you ${brand.replyTime} to get you started.`}
              </p>
            )}
          </div>
        )}

        <div className={`mt-5 space-y-3 ${meta._paid ? "hidden" : ""}`}>
          {brand.packages.map((p) => {
            const rec = p.id === recommended;
            return (
              <form
                key={p.id}
                action="/api/checkout"
                method="post"
                className={`rounded-2xl border p-5 ${rec ? "border-accent bg-accent/5" : "border-line bg-surface"}`}
              >
                <input type="hidden" name="id" value={sub.id} />
                <input type="hidden" name="t" value={String(t)} />
                <input type="hidden" name="pkg" value={p.id} />
                <div className="flex items-baseline justify-between">
                  <p className="font-display text-2xl">{p.name}</p>
                  <p>
                    <span className="font-display text-3xl">£{p.price}</span>
                    <span className="text-sm text-muted">/month</span>
                  </p>
                </div>
                {rec && (
                  <p className="mt-1 inline-block rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-on-accent">
                    Best match for you
                  </p>
                )}
                <p className="mt-2 text-sm text-muted">{p.blurb}</p>
                <ul className="mt-3 space-y-1 text-sm">
                  {p.features.map((f) => (
                    <li key={f}>✓ {f}</li>
                  ))}
                </ul>
                <button className={`btn mt-4 w-full ${rec ? "" : "btn-ghost"}`}>
                  {payOnline ? `Start ${p.name}` : `Choose ${p.name}`}
                </button>
              </form>
            );
          })}
        </div>
        <p className={`mt-3 text-center text-xs text-muted ${meta._paid ? "hidden" : ""}`}>
          {payOnline ? "Secure payment by Stripe · Cancel any time" : "No payment now: your coach confirms everything first."}
        </p>
      </section>

      <p className="mt-12 text-center text-xs text-muted">
        General guidance, not medical advice. Stop and seek help if anything hurts or feels wrong.
        <br />
        Keep this page: bookmark it to come back to your starter week.
      </p>
    </main>
  );
}
