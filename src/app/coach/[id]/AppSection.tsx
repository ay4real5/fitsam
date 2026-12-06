import { getClient, logsFor, markRead, messagesFor, statsFrom, type CheckinData, type Log, type WorkoutData } from "@/lib/app";
import { joinPath } from "@/lib/clientauth";
import { siteOrigin } from "@/lib/site";
import { libraryNames } from "@/lib/starter";
import { TEMPLATES, waText } from "@/lib/templates";
import { when } from "@/lib/contact";
import type { Submission } from "@/lib/store";
import ProgramEditor from "@/components/ProgramEditor";
import ChatThread from "@/components/ChatThread";
import AutoRefresh from "@/components/AutoRefresh";
import CheckinReply from "@/components/CheckinReply";
import { aiReady } from "@/lib/ai";
import { coachSend, giveAccess, newLink, reviewCheckin } from "../actions";

const FACE = ["", "😫", "😕", "🙂", "😃", "⚡"];
const FEEL = ["", "😫", "😕", "🙂", "💪", "🔥"];

export default async function AppSection({ sub }: { sub: Submission }) {
  const client = await getClient(sub.id);
  const first = String(sub.answers.firstName ?? sub.name.split(" ")[0]);

  if (!client) {
    return (
      <section className="mt-6 rounded-2xl border border-accent/60 bg-accent/5 p-5">
        <h2 className="font-display text-2xl">Client app</h2>
        <p className="mt-1 text-sm text-muted">
          Gives {first} their own app: today&rsquo;s workout with your videos, habit ticks, weekly check-ins and chat with
          you. It starts from their starter plan, and you can edit everything.
          {sub.health_flag && <b className="text-warn"> Wait for their GP&rsquo;s OK first.</b>}
        </p>
        <form action={giveAccess} className="mt-4">
          <input type="hidden" name="id" value={sub.id} />
          <button className="btn">Give app access</button>
        </form>
      </section>
    );
  }

  const [logs, messages, origin] = await Promise.all([logsFor(sub.id), messagesFor(sub.id), siteOrigin()]);
  if (messages.some((m) => m.sender === "client" && !m.read)) await markRead(sub.id, "client");
  const s = statsFrom(sub, logs);
  const link = `${origin}${joinPath(client)}`;
  const checkins = logs.filter((l) => l.kind === "checkin") as Log<CheckinData>[];
  const workouts = logs.filter((l) => l.kind === "workout") as Log<WorkoutData>[];
  const change = s.startKg !== null && s.nowKg !== null ? Math.round((s.nowKg - s.startKg) * 10) / 10 : null;
  const names = [...new Set([...libraryNames(), ...client.program.sessions.flatMap((x) => x.exercises.map((e) => e.name))])].sort();

  return (
    <>
      <section className="mt-6 rounded-2xl border border-accent/60 bg-surface p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl">Client app</h2>
          <span className="text-xs text-muted">{client.last_seen ? `last seen ${when(client.last_seen)}` : "not opened yet"}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [`${s.adherence}%`, "on plan (4 wks)"],
            [`${s.workoutsThisWeek}/${s.weeklyTarget}`, "this week"],
            [`🔥${s.streak}`, "day streak"],
            [change === null ? "–" : `${change > 0 ? "+" : ""}${change} kg`, "weight change"],
          ].map(([v, k]) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <p className="font-display text-2xl text-accent">{v}</p>
              <p className="text-xs text-muted">{k}</p>
            </div>
          ))}
        </div>

        <p className="mt-5 text-sm font-semibold">Their personal app link</p>
        <input readOnly value={link} className="field mt-1 !py-2 text-xs" aria-label="App link" />
        <div className="mt-2 flex flex-wrap gap-2">
          {waText(sub.phone, TEMPLATES.access(first, link)) && (
            <a href={waText(sub.phone, TEMPLATES.access(first, link))!} target="_blank" rel="noreferrer" className="btn !px-4 !py-2 text-sm">
              Send link on WhatsApp
            </a>
          )}
          <form action={newLink}>
            <input type="hidden" name="id" value={sub.id} />
            <button className="btn btn-ghost !px-4 !py-2 text-sm" title="Use if a phone is lost: old links stop working">
              New link (logs out old)
            </button>
          </form>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-display text-2xl">Their plan</h2>
        <p className="text-sm text-muted">Changes show in their app straight away.</p>
        <div className="mt-3">
          <ProgramEditor id={sub.id} initial={client.program} names={names} ai={aiReady} />
        </div>
      </section>

      <section id="checkins" className="mt-8 scroll-mt-4">
        <h2 className="font-display text-2xl">Check-ins</h2>
        {checkins.length === 0 && <p className="mt-1 text-sm text-muted">None yet. The app asks them every 7 days.</p>}
        <ul className="mt-2 space-y-2">
          {checkins.slice(0, 8).map((c) => (
            <li key={c.id} className={`rounded-2xl border p-4 ${c.reviewed ? "border-line" : "border-warn/50"} bg-surface`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {when(c.created_at)} {c.data.weight ? `· ${c.data.weight} kg` : ""}
                </p>
                <p>
                  energy {FACE[c.data.energy ?? 0]} sleep {FACE[c.data.sleep ?? 0]} hunger {FACE[c.data.hunger ?? 0]}
                </p>
              </div>
              {c.data.wins && <p className="mt-1 text-sm">✓ {c.data.wins}</p>}
              {c.data.struggles && <p className="text-sm text-muted">✗ {c.data.struggles}</p>}
              {!c.reviewed && (
                <>
                  <CheckinReply id={sub.id} logId={c.id} first={first} ai={aiReady} />
                  <form action={reviewCheckin} className="mt-2">
                    <input type="hidden" name="log" value={c.id} />
                    <input type="hidden" name="id" value={sub.id} />
                    <button className="text-sm text-muted underline">Mark reviewed without replying</button>
                  </form>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-2xl">Workouts · {workouts.length}</h2>
        {workouts.length === 0 && <p className="mt-1 text-sm text-muted">No workouts logged yet.</p>}
        <ul className="mt-2 space-y-2">
          {workouts.slice(0, 6).map((w) => (
            <li key={w.id} className="rounded-2xl border border-line bg-surface p-4">
              <details>
                <summary className="flex cursor-pointer list-none justify-between">
                  <span>
                    <b>{w.data.title}</b> <span className="text-sm text-muted">{w.data.focus}</span>
                  </span>
                  <span className="text-sm text-muted">
                    {when(w.created_at)} {w.data.minutes ? `· ${w.data.minutes} min` : ""} {FEEL[w.data.feel ?? 0]}
                  </span>
                </summary>
                <ul className="mt-2 space-y-1 text-sm">
                  {w.data.exercises.map((e, n) => (
                    <li key={n} className="flex justify-between gap-2">
                      <span>{e.name}</span>
                      <span className="text-muted">
                        {e.sets.filter((x) => x.reps).map((x) => (x.kg ? `${x.kg}×${x.reps}` : `${x.reps}`)).join(", ") || "skipped"}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section id="chat" className="mt-8 scroll-mt-4">
        <h2 className="font-display text-2xl">Chat</h2>
        <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
          <ChatThread messages={messages} me="coach" empty={`No messages yet. Say hi to ${first}!`} />
        </div>
        <form action={coachSend} className="mt-2 flex gap-2">
          <input type="hidden" name="id" value={sub.id} />
          <input name="body" className="field flex-1" placeholder={`Message ${first}…`} maxLength={2000} required autoComplete="off" />
          <button className="btn !px-5">Send</button>
        </form>
        <AutoRefresh seconds={20} />
      </section>
    </>
  );
}
