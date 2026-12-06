"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/app", "Today", "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"],
  ["/app/workout", "Train", "M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"],
  ["/app/progress", "Progress", "M4 19V5M4 19h16M8 15l4-4 3 3 5-6"],
  ["/app/chat", "Coach", "M4 5h16v11H8l-4 4z"],
] as const;

export default function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {TABS.map(([href, label, d]) => {
          const on = href === "/app" ? path === "/app" : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2.5 text-xs ${on ? "text-accent" : "text-muted"}`}
              >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={d} />
                </svg>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
