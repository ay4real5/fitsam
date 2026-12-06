import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { STEPS, isShown, labelFor } from "./questions";
import { libraryNames } from "./starter";
import type { CheckinData, Log, Message, Program, Stats, WorkoutData } from "./app";
import type { Submission } from "./store";

// Claude drafts, the coach decides. Nothing here reaches a client by itself:
// a drafted plan lands in the plan editor unsaved, and a drafted reply lands in
// the reply box. Needs ANTHROPIC_API_KEY on the server.

const MODEL = "claude-opus-5-5";
export const aiReady = Boolean(process.env.ANTHROPIC_API_KEY);
let client: Anthropic | null = null;
const claude = () => (client ??= new Anthropic());

export type AiResult<T> = { ok: true; value: T } | { ok: false; error: string };

// Contact details never go to the model: it doesn't need them.
const PRIVATE = new Set(["firstName", "lastName", "email", "phone", "instagram", "consentHealth", "consentPrivacy", "consentMarketing"]);

function assessmentText(sub: Submission): string {
  const lines: string[] = [];
  for (const step of STEPS) {
    const rows = step.fields
      .filter((f) => !PRIVATE.has(f.id) && f.type !== "consent" && isShown(f, sub.answers))
      .map((f) => {
        const v = sub.answers[f.id];
        if (v === undefined || v === "") return null;
        const unit = f.type === "height" || f.type === "length" ? " cm" : f.type === "weight" ? " kg" : "";
        return `- ${f.label}: ${labelFor(f, v)}${typeof v === "number" ? unit : ""}`;
      })
      .filter(Boolean);
    if (rows.length) lines.push(`## ${step.title}`, ...(rows as string[]));
  }
  return lines.join("\n");
}

function why(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "The AI key isn't valid. Check ANTHROPIC_API_KEY in Vercel.";
  if (e instanceof Anthropic.RateLimitError) return "The AI is busy. Try again in a minute.";
  if (e instanceof Anthropic.APIError) return `The AI had a problem (${e.status ?? "network"}). Try again.`;
  return "The AI draft failed. Try again.";
}

const PlanSchema = z.object({
  sessions: z
    .array(
      z.object({
        title: z.string().describe("Short name, e.g. 'Day 1' or 'Lower A'"),
        focus: z.string().describe("One line, e.g. 'Full body: legs & push'"),
        exercises: z.array(z.object({ name: z.string(), dose: z.string().describe("Sets x reps or time, e.g. '3 × 10' or '3 × 30s'") })),
        finisher: z.string().describe("Optional short finisher or empty string"),
      }),
    )
    .describe("One entry per training day in the weekly rotation"),
  targets: z.object({ calories: z.number(), protein: z.number(), steps: z.number(), waterL: z.number() }),
  note: z.string().describe("A short, warm note shown on the client's Today screen (max 2 sentences)"),
  coach_notes: z.string().describe("For the coach only: why this plan, what to watch, anything to check first"),
});
export type PlanDraft = { program: Program; coachNotes: string };

export async function draftPlan(sub: Submission, current: Program, videoNames: string[]): Promise<AiResult<PlanDraft>> {
  if (!aiReady) return { ok: false, error: "Add ANTHROPIC_API_KEY in Vercel to turn on AI drafts." };
  const library = [...new Set([...libraryNames(), ...videoNames])].sort();
  const prompt = `Draft a weekly training plan for one of my clients. I'm a UK personal trainer; I'll check and edit your draft before the client sees it.

<assessment>
${assessmentText(sub)}
</assessment>
${sub.health_flag ? "\nIMPORTANT: they answered YES to a health-screen (PAR-Q+) question. Keep the plan gentle and low-impact, and say in coach_notes what to clear with their GP first.\n" : ""}
<current_plan>
${JSON.stringify({ sessions: current.sessions, targets: current.targets }, null, 1)}
</current_plan>

<exercises_with_my_demo_videos>
${videoNames.join(", ") || "(none yet)"}
</exercises_with_my_demo_videos>

<exercise_library>
${library.join(", ")}
</exercise_library>

Rules:
- One session per training day they said they have (the "days per week" answer), each fitting their session length.
- Only use equipment they have and where they train. Respect injuries, health notes and experience level.
- Prefer exercises that have my demo videos, then the library; another exercise is fine when clearly better, using its common UK gym name.
- 4-7 exercises per session, ordered big lifts first. Doses as "3 × 10", "4 × 6-8" or "3 × 30s".
- Targets: daily calories (sensible for their goal, never a crash diet, no deficit for under-18s), protein in grams, daily steps, water in litres.
- British English. No medical claims.`;

  try {
    const res = await claude().messages.parse({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium", format: zodOutputFormat(PlanSchema) },
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "The AI declined to draft this plan. Build it by hand." };
    if (res.stop_reason === "max_tokens" || !res.parsed_output) return { ok: false, error: "The AI draft came back incomplete. Try again." };
    const p = res.parsed_output;
    return {
      ok: true,
      value: {
        program: {
          sessions: p.sessions.map((s) => ({ title: s.title, focus: s.focus, exercises: s.exercises, finisher: s.finisher || undefined })),
          targets: p.targets,
          note: p.note,
        },
        coachNotes: p.coach_notes,
      },
    };
  } catch (e) {
    console.error("[ai plan]", e);
    return { ok: false, error: why(e) };
  }
}

export async function draftReply(
  sub: Submission,
  checkin: Log<CheckinData>,
  stats: Stats,
  workouts: Log<WorkoutData>[],
  chat: Message[],
): Promise<AiResult<string>> {
  if (!aiReady) return { ok: false, error: "Add ANTHROPIC_API_KEY in Vercel to turn on AI drafts." };
  const first = String(sub.answers.firstName ?? "");
  const d = checkin.data;
  const change = stats.startKg !== null && stats.nowKg !== null ? Math.round((stats.nowKg - stats.startKg) * 10) / 10 : null;
  const scale = (n?: number) => (n ? `${n}/5` : "not given");
  const prompt = `Draft my reply to a client's weekly check-in. I'm their UK personal trainer; I'll edit it before sending it in our app chat.

Client first name: ${first}
Goal: ${labelFor(STEPS[1].fields.find((f) => f.id === "goal")!, sub.goal)}

<checkin>
Weight: ${d.weight ? `${d.weight} kg` : "not given"}${change !== null ? ` (change since start: ${change > 0 ? "+" : ""}${change} kg)` : ""}
Energy: ${scale(d.energy)} · Sleep: ${scale(d.sleep)} · Hunger: ${scale(d.hunger)}
Wins: ${d.wins || "-"}
Struggles: ${d.struggles || "-"}
</checkin>

<this_week>
Workouts: ${stats.workoutsThisWeek}/${stats.weeklyTarget} · streak ${stats.streak} days · ${stats.adherence}% on plan over 4 weeks
Recent sessions: ${workouts.slice(0, 4).map((w) => `${w.day} ${w.data.title}${w.data.feel ? ` (felt ${w.data.feel}/5)` : ""}`).join("; ") || "none"}
</this_week>

<recent_chat>
${chat.slice(-6).map((m) => `${m.sender === "coach" ? "Me" : first}: ${m.body}`).join("\n") || "(none)"}
</recent_chat>

Write 3-5 short sentences, warm and direct, like a WhatsApp message from a coach: name one specific win, respond to the struggle with one practical tip, and give one clear focus for next week. British English, no emojis overload (one at most), no medical advice: if something sounds medical, suggest they speak to their GP. Reply with the message text only.`;

  try {
    const res = await claude().messages.create({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "The AI declined to draft this reply." };
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
    return text ? { ok: true, value: text.slice(0, 2000) } : { ok: false, error: "The AI draft came back empty. Try again." };
  } catch (e) {
    console.error("[ai reply]", e);
    return { ok: false, error: why(e) };
  }
}
