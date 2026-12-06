import type { Message } from "@/lib/app";
import { when } from "@/lib/contact";

/** Shared by the client chat and the coach's client page. `me` = whose bubbles go right. */
export default function ChatThread({ messages, me, empty }: { messages: Message[]; me: Message["sender"]; empty: string }) {
  if (!messages.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {messages.map((m) => {
        const mine = m.sender === me;
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "rounded-br-md bg-accent text-on-accent" : "rounded-bl-md border border-line bg-surface"}`}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-0.5 text-[10px] ${mine ? "text-on-accent/70" : "text-muted"}`}>{when(m.created_at)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
