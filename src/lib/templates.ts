import { brand } from "./brand";
import { whatsappLink } from "./contact";

// Ready-written WhatsApp messages: one tap opens WhatsApp with the text filled in.
// The coach can edit before sending.

const coach = () => (brand.coachName && brand.coachName !== "Coach" ? brand.coachName : `your coach at ${brand.name}`);

export const TEMPLATES = {
  lead: (first: string) =>
    `Hi ${first}! It's ${coach()} 👋 Thanks for doing the assessment, I've read every answer. When's a good time for a quick 10-minute chat about your goal?`,
  health: (first: string) =>
    `Hi ${first}, thanks for being honest on the health questions. Before we start training, could you check with your GP that you're OK to exercise? Then we'll get going 💪`,
  quiet: (first: string) =>
    `Hey ${first}, haven't seen a workout from you for a few days. Everything OK? Even a 20-minute session today keeps you moving forward 🔥`,
  access: (first: string, link: string) =>
    `Hi ${first}! Your ${brand.name} app is ready 🎉 Tap to open it: ${link}\n\nThen add it to your home screen so it's one tap away.`,
  checkin: (first: string) => `Thanks for your check-in ${first}! Here's what we'll tweak this week: `,
  win: (first: string) => `${first}! Saw your workout today. Proud of you, keep that streak going 🔥`,
};

export function waText(phone: string, text: string): string | null {
  const base = whatsappLink(phone);
  return base ? `${base}?text=${encodeURIComponent(text)}` : null;
}
