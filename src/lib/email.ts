import "server-only";
import { brand } from "./brand";
import type { Submission } from "./store";
import { STEPS, labelFor } from "./questions";

// Tells the coach a new assessment came in (Resend: https://resend.com).
// The email holds contact details and the goal only. Health answers stay
// behind the dashboard login, not in an inbox.

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function notifyCoach(sub: Submission, siteUrl: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.COACH_EMAIL;
  if (!key || !to) {
    console.log(`[notify] new assessment ${sub.id} from ${sub.name} (email not set up)`);
    return;
  }
  const goalField = STEPS.find((s) => s.id === "goal")!.fields.find((f) => f.id === "goal")!;
  const link = `${siteUrl}/coach/${sub.id}`;
  const html = `
    <div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
      <h2 style="margin:0 0 12px">New assessment: ${esc(sub.name)}</h2>
      <p style="margin:0 0 4px"><b>Goal:</b> ${esc(labelFor(goalField, sub.goal))}</p>
      <p style="margin:0 0 4px"><b>Email:</b> ${esc(sub.email)}</p>
      <p style="margin:0 0 4px"><b>Phone:</b> ${esc(sub.phone)}</p>
      ${sub.health_flag ? `<p style="margin:12px 0;color:#b45309"><b>⚠ Health check: a "yes" answer. Read it before training them.</b></p>` : ""}
      <p style="margin:16px 0"><a href="${link}" style="background:#111;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Open in dashboard</a></p>
    </div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || `${brand.name} <onboarding@resend.dev>`,
      to: to.split(",").map((s) => s.trim()),
      subject: `New assessment: ${sub.name}${sub.health_flag ? " ⚠" : ""}`,
      html,
      reply_to: sub.email,
    }),
  });
  if (!res.ok) console.error(`[notify] Resend failed ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
