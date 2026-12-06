import type { Metadata } from "next";
import Link from "next/link";
import { requireCoach } from "@/lib/auth";
import { listSubmissions, metaOf, STATUSES, STATUS_LABEL, usingSupabase, type Status } from "@/lib/store";
import { STEPS, labelFor } from "@/lib/questions";
import { when } from "@/lib/contact";
import { Logo } from "@/components/Logo";
import { logout } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Coach dashboard", robots: { index: false } };

const goalField = STEPS[1].fields.find((f) => f.id === "goal")!;

export default async function CoachHome({ searchParams }: PageProps<"/coach">) {
  await requireCoach();
  const { status } = await searchParams;
  const filter = STATUSES.includes(status as Status) ? (status as Status) : null;
  const all = await listSubmissions();
  const rows = filter ? all.filter((s) => s.status === filter) : all;
  const count = (s: Status) => all.filter((x) => x.status === s).length;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-5">
      <header className="flex items-center justify-between">
        <Logo />
        <form action={logout}>
          <button className="text-sm text-muted underline">Log out</button>
        </form>
      </header>

      <h1 className="font-display mt-6 text-3xl">Assessments</h1>
      {!usingSupabase && (
        <p className="mt-2 rounded-lg bg-warn/15 p-2 text-xs text-warn">
          Test mode: saving to a local file. Add Supabase keys before going live.
        </p>
      )}

      <nav className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link href="/coach" className="chip !py-1.5" aria-pressed={!filter}>
          All · {all.length}
        </Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/coach?status=${s}`} className="chip !py-1.5" aria-pressed={filter === s}>
            {STATUS_LABEL[s]} · {count(s)}
          </Link>
        ))}
      </nav>

      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {rows.length === 0 && <li className="p-6 text-center text-muted">Nothing here yet.</li>}
        {rows.map((s) => (
          <li key={s.id}>
            <Link href={`/coach/${s.id}`} className="flex items-center gap-3 p-4 hover:bg-line/40">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.status === "new" ? "bg-accent" : "bg-line"}`}
                aria-label={STATUS_LABEL[s.status]}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {s.name} {s.health_flag && <span title="Health check: a yes answer" className="text-warn">⚠</span>}
                </p>
                <p className="truncate text-sm text-muted">{labelFor(goalField, s.goal)}</p>
              </div>
              <div className="text-right text-xs text-muted">
                <p>{when(s.created_at)}</p>
                <p>
                  {metaOf(s)._paid ? <span className="font-semibold text-accent">Paid · </span> : metaOf(s)._package ? "Picked a plan · " : ""}
                  {STATUS_LABEL[s.status]}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
