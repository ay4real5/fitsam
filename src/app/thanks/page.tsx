import Link from "next/link";
import { brand } from "@/lib/brand";
import { Logo } from "@/components/Logo";

// Test version: answers go to the coach. Later this page becomes
// "pick your plan and pay" (Stripe Checkout).
export default function ThanksPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      <Logo />
      <div className="mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-accent text-4xl text-on-accent">
        ✓
      </div>
      <h1 className="font-display mt-6 text-5xl">You&rsquo;re in.</h1>
      <p className="mt-3 max-w-sm text-lg text-muted">
        Your coach has your assessment and will message you {brand.replyTime} with the next step.
      </p>
      <div className="mt-8 w-full rounded-2xl border border-line bg-surface p-5 text-left text-sm">
        <p className="font-semibold">While you wait</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>Keep an eye on WhatsApp and your email (check spam).</li>
          <li>Drink some water and get a walk in. Day one starts now.</li>
        </ul>
      </div>
      {brand.instagram && (
        <a href={`https://instagram.com/${brand.instagram}`} className="btn btn-ghost mt-6">
          Back to Instagram
        </a>
      )}
      <Link href="/" className="mt-6 text-sm text-muted underline">
        Home
      </Link>
    </main>
  );
}
