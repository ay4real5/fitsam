import Link from "next/link";
import { brand } from "@/lib/brand";
import { Logo } from "@/components/Logo";

export default function SignedOut() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6 text-center">
      <Logo />
      <h1 className="font-display mt-8 text-4xl">Open your link</h1>
      <p className="mt-3 text-muted">
        Your app opens from the personal link your coach sent you on WhatsApp. Tap it again on this phone. If it
        doesn&rsquo;t work, ask your coach for a new one.
      </p>
      <Link href="/" className="mt-8 text-sm text-muted underline">
        New here? Take the free assessment
      </Link>
      <p className="mt-2 text-xs text-muted">{brand.name}</p>
    </main>
  );
}
