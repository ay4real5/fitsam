import Link from "next/link";
import { brand } from "@/lib/brand";
import { Logo } from "@/components/Logo";

// Stripe sends people here after paying.
export default function WelcomePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      <Logo />
      <div className="mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-accent text-4xl text-on-accent">✓</div>
      <h1 className="font-display mt-6 text-5xl">Welcome to the team.</h1>
      <p className="mt-3 max-w-sm text-lg text-muted">
        Payment done. Your coach will message you {brand.replyTime} to build your full plan and get you set up.
      </p>
      <p className="mt-6 text-sm text-muted">You&rsquo;ll get a receipt from Stripe by email.</p>
      <Link href="/" className="mt-8 text-sm text-muted underline">
        Home
      </Link>
    </main>
  );
}
