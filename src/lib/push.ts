import "server-only";
import * as webpush from "web-push";
import { insert, remove, select } from "./db";

// Web push notifications (no app store needed). Phones that said yes are kept
// in push_subs; a dead subscription (uninstalled, permission removed) is deleted.

export type PushSub = {
  id: string;
  endpoint: string;
  who: "coach" | "client";
  client_id: string | null;
  sub: webpush.PushSubscription;
};
export type Note = { title: string; body: string; url?: string; tag?: string };

const PUB = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const PRIV = process.env.VAPID_PRIVATE_KEY;
export const pushReady = Boolean(PUB && PRIV);
if (pushReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:coach@example.com", PUB!, PRIV!);

export async function saveSub(who: PushSub["who"], clientId: string | null, sub: webpush.PushSubscription) {
  await remove("push_subs", { endpoint: sub.endpoint });
  await insert("push_subs", { endpoint: sub.endpoint, who, client_id: clientId, sub });
}

export async function dropSub(endpoint: string) {
  await remove("push_subs", { endpoint });
}

async function send(subs: PushSub[], note: Note): Promise<number> {
  if (!pushReady || !subs.length) return 0;
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(s.sub, JSON.stringify(note), { TTL: 60 * 60 * 12 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await dropSub(s.endpoint);
        else console.error("push failed", code ?? e);
      }
    }),
  );
  return sent;
}

/** Never throws: a notification must not break the action that sent it. */
export async function pushCoach(note: Note): Promise<number> {
  try {
    return await send(await select<PushSub>("push_subs", { eq: { who: "coach" } }), { url: "/coach", ...note });
  } catch (e) {
    console.error("pushCoach", e);
    return 0;
  }
}

export async function pushClient(clientId: string, note: Note): Promise<number> {
  try {
    return await send(await select<PushSub>("push_subs", { eq: { who: "client", client_id: clientId } }), { url: "/app", ...note });
  } catch (e) {
    console.error("pushClient", e);
    return 0;
  }
}
