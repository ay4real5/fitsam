import { brand } from "@/lib/brand";

/** Placeholder mark: two peaks. Swap this SVG for the coach's real logo. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--brand-accent)" />
        <path d="M5 24 L13 10 L18 18 L21 14 L27 24 Z" fill="var(--brand-accent-text)" />
      </svg>
      <span className="font-display text-xl tracking-wide">{brand.name}</span>
    </span>
  );
}
