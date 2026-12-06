import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { getSubmission, metaOf, STATUSES, STATUS_LABEL } from "@/lib/store";
import { brand } from "@/lib/brand";
import { planPath } from "@/lib/linktoken";
import { STEPS, isShown, labelFor, type Field, type Answers } from "@/lib/questions";
import { showHeight, showLength, showWeight } from "@/lib/units";
import { when, whatsappLink } from "@/lib/contact";
import { updateStatus } from "../actions";
import DeleteButton from "../DeleteButton";
import AppSection from "./AppSection";

export const instant = false;
export const maxDuration = 120; // AI drafts can take ~30-60 s
export const metadata: Metadata = { title: "Assessment", robots: { index: false } };

function show(f: Field, a: Answers): string {
  const v = a[f.id];
  if (typeof v === "number") {
    if (f.type === "height") return showHeight(v);
    if (f.type === "weight") return showWeight(v);
    if (f.type === "length") return showLength(v);
    if (f.type === "scale") return `${v} / ${f.max}`;
  }
  return labelFor(f, v);
}

export default async function Assessment({ params }: PageProps<"/coach/[id]">) {
  await requireCoach();
  const { id } = await params;
  const s = await getSubmission(id);
  if (!s) notFound();
  const a = s.answers;
  const wa = whatsappLink(s.phone);
  const meta = metaOf(s);
  const pkgName = (pid?: string) => brand.packages.find((p) => p.id === pid)?.name ?? pid;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-5">
      <Link href="/coach" className="text-sm text-muted">
        ← Coach home
      </Link>

      <h1 className="font-display mt-4 text-4xl">{s.name}</h1>
      <p className="text-sm text-muted">Sent {when(s.created_at)}</p>

      {s.health_flag && (
        <div className="mt-4 rounded-2xl border border-warn/50 bg-warn/10 p-4 text-sm">
          <b className="text-warn">⚠ Health check.</b> They answered &ldquo;yes&rdquo; to a health question. Read the
          Health check section and ask them to check with their GP before training.
        </div>
      )}

      {(meta._paid || meta._package) && (
        <div className="mt-4 rounded-2xl border border-accent/60 bg-accent/10 p-4 text-sm">
          {meta._paid ? (
            <p>
              <b className="text-accent">Paid ✓</b> {pkgName(meta._paid.package)} on {when(meta._paid.at)}
            </p>
          ) : (
            <p>
              <b>Picked {pkgName(meta._package)}</b>{meta._pickedAt ? ` on ${when(meta._pickedAt)}` : ""}, not paid yet. Send
              them a payment link or follow up.
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className="btn !py-2.5">
            WhatsApp
          </a>
        )}
        <a href={`mailto:${s.email}`} className="btn btn-ghost !py-2.5">
          Email
        </a>
        <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="btn btn-ghost !py-2.5">
          Call
        </a>
        <a href={planPath(s.id)} target="_blank" rel="noreferrer" className="btn btn-ghost !py-2.5">
          Their starter week
        </a>
      </div>

      <form action={updateStatus} className="mt-5 flex flex-wrap items-center gap-2 text-sm">
        <input type="hidden" name="id" value={s.id} />
        <span className="text-muted">Status:</span>
        {STATUSES.map((st) => (
          <button key={st} name="status" value={st} className="chip !py-1.5" aria-pressed={s.status === st}>
            {STATUS_LABEL[st]}
          </button>
        ))}
      </form>

      <AppSection sub={s} />

      <h2 className="font-display mt-10 text-3xl">Assessment</h2>

      {s.photos.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-xl">Photos</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {s.photos.map((slot) => (
              <a key={slot} href={`/api/coach/photo/${s.id}/${slot}`} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/coach/photo/${s.id}/${slot}`}
                  alt={`${slot} photo`}
                  className="aspect-[3/4] w-full rounded-xl object-cover"
                />
                <p className="mt-1 text-center text-xs capitalize text-muted">{slot}</p>
              </a>
            ))}
          </div>
        </section>
      )}

      {STEPS.map((step) => {
        const fields = step.fields.filter((f) => isShown(f, a) && f.type !== "consent");
        if (!fields.length) return null;
        return (
          <section key={step.id} className="mt-6">
            <h2 className="font-display text-xl">{step.title}</h2>
            <dl className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface">
              {fields.map((f) => {
                const val = show(f, a);
                const flagged = (f.type === "yesno" && a[f.id] === "yes") || (f.id === "pregnant" && a[f.id] === "yes");
                return (
                  <div key={f.id} className="grid gap-1 p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
                    <dt className="text-sm text-muted">{f.label}</dt>
                    <dd className={`whitespace-pre-wrap break-words ${flagged ? "font-bold text-warn" : ""}`}>{val}</dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}

      <section className="mt-6 text-sm text-muted">
        <p>
          Consent: health data {a.consentHealth ? "✓" : "✗"} · privacy {a.consentPrivacy ? "✓" : "✗"} · marketing{" "}
          {a.consentMarketing ? "✓" : "✗"}
        </p>
      </section>

      <div className="mt-10 border-t border-line pt-4">
        <DeleteButton id={s.id} name={s.name} />
      </div>
    </main>
  );
}
