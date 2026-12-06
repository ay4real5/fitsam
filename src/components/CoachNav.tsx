"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/coach", "Today"],
  ["/coach/leads", "Leads"],
  ["/coach/clients", "Clients"],
  ["/coach/squads", "Squads"],
  ["/coach/live", "Live"],
  ["/coach/videos", "Videos"],
] as const;

export default function CoachNav({ badges = {} }: { badges?: Partial<Record<string, number>> }) {
  const path = usePathname();
  return (
    <nav className="mt-4 flex gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 text-sm">
      {TABS.map(([href, label]) => {
        const on = href === "/coach" ? path === "/coach" : path.startsWith(href);
        const n = badges[href];
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex-1 whitespace-nowrap rounded-full px-3 py-2 text-center ${on ? "bg-accent font-semibold text-on-accent" : "text-muted"}`}
          >
            {label}
            {n ? <span className={`ml-1 rounded-full px-1.5 text-xs ${on ? "bg-bg/20" : "bg-accent text-on-accent"}`}>{n}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
