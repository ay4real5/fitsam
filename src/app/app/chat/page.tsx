import { brand } from "@/lib/brand";
import { requireClient } from "@/lib/clientauth";
import { markRead, messagesFor } from "@/lib/app";
import ChatThread from "@/components/ChatThread";
import AutoRefresh from "@/components/AutoRefresh";
import { sendFromClient } from "../actions";

export const instant = false;

export default async function Chat() {
  const { client } = await requireClient();
  const messages = await messagesFor(client.id);
  if (messages.some((m) => m.sender === "coach" && !m.read)) await markRead(client.id, "coach");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4">
      <h1 className="font-display text-4xl">Your coach</h1>
      <p className="text-sm text-muted">Replies usually {brand.replyTime}.</p>
      <div className="mt-4 flex-1">
        <ChatThread messages={messages} me="client" empty="Say hi, ask anything: form, food, a tough week." />
      </div>
      <form action={sendFromClient} className="sticky bottom-20 mt-4 flex gap-2 bg-bg py-2">
        <input name="body" className="field flex-1" placeholder="Message your coach…" maxLength={2000} required autoComplete="off" />
        <button className="btn !px-5">Send</button>
      </form>
      <AutoRefresh />
    </main>
  );
}
