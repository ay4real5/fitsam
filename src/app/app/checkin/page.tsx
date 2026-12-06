import { requireClient } from "@/lib/clientauth";
import { logsFor, statsFrom } from "@/lib/app";
import { submitCheckin } from "../actions";

export const instant = false;

const SCALES: [string, string, string[]][] = [
  ["energy", "Energy this week", ["😴", "😕", "🙂", "😃", "⚡"]],
  ["sleep", "Sleep quality", ["😫", "😕", "🙂", "😌", "💤"]],
  ["hunger", "Hunger", ["🍽️", "😋", "🙂", "😐", "🥱"]],
];

export default async function Checkin() {
  const { client, sub } = await requireClient();
  const s = statsFrom(sub, await logsFor(client.id));
  return (
    <main className="mx-auto w-full max-w-xl px-4">
      <h1 className="font-display text-4xl">Weekly check-in</h1>
      <p className="mt-1 text-muted">Two minutes. Be honest: it&rsquo;s how your coach tunes your plan.</p>
      <form action={submitCheckin} className="mt-6 space-y-6">
        <div className="space-y-2">
          <label htmlFor="weight" className="block font-medium">
            Weight this morning <span className="text-sm font-normal text-muted">(kg, optional)</span>
          </label>
          <input id="weight" name="weight" inputMode="decimal" className="field" placeholder={s.nowKg ? `Last: ${s.nowKg}` : "e.g. 72.4"} />
          <p className="text-xs text-muted">Same time, same scale, before breakfast.</p>
        </div>
        {SCALES.map(([name, label, faces]) => (
          <fieldset key={name} className="space-y-2">
            <legend className="font-medium">{label}</legend>
            <div className="grid grid-cols-5 gap-2">
              {faces.map((f, n) => (
                <label key={n} className="cursor-pointer">
                  <input type="radio" name={name} value={n + 1} className="peer sr-only" defaultChecked={n === 2} />
                  <span className="chip block !py-3 text-center text-2xl peer-checked:border-accent peer-checked:bg-accent/15 peer-focus-visible:outline-2">
                    {f}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="space-y-2">
          <label htmlFor="wins" className="block font-medium">A win this week</label>
          <textarea id="wins" name="wins" className="field min-h-20" maxLength={600} placeholder="Big or small. Hit 4 workouts, said no to the biscuits…" />
        </div>
        <div className="space-y-2">
          <label htmlFor="struggles" className="block font-medium">What was hard?</label>
          <textarea id="struggles" name="struggles" className="field min-h-20" maxLength={600} placeholder="Busy week, sore knee, weekend eating…" />
        </div>
        <button className="btn w-full">Send to my coach</button>
      </form>
    </main>
  );
}
