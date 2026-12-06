import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: `Privacy · ${brand.name}` };

// Plain-English UK GDPR notice. Have the coach check the details
// (name, contact, how long to keep data) before going live.
export default function PrivacyPage() {
  const { controller, contactEmail } = brand.legal;
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10 leading-relaxed">
      <Link href="/" className="text-sm text-muted">
        ← Back
      </Link>
      <h1 className="font-display mt-4 text-4xl">Privacy notice</h1>
      <div className="mt-6 space-y-5 text-[15px] text-ink/90 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold">
        <p>
          This notice explains what happens to the answers you give in the {brand.name} assessment. The data
          controller is <b>{controller}</b>. Contact: <a className="underline" href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>

        <h2>What we collect</h2>
        <p>
          Your name, contact details, age and gender. Your goals, training, lifestyle and diet answers. Body
          measurements and, if you add them, progress photos. Your health-screen answers (PAR-Q+), injuries and
          medications.
        </p>

        <h2>Why, and on what basis</h2>
        <p>
          To assess you and decide with you whether and how we can coach you. Health and body information is
          &ldquo;special category&rdquo; data, so we only use it with your <b>explicit consent</b> (UK GDPR
          Article 9(2)(a)), which you give with the tick box. The rest we use to take the steps you asked for
          before a coaching agreement (Article 6(1)(b)). Marketing emails are only sent if you opt in.
        </p>

        <h2>Who sees it</h2>
        <p>
          Only your coach. We use trusted providers to run the site: hosting (Vercel), a secure database and
          private photo storage (Supabase, EU servers) and email delivery (Resend). They process data only for us.
          We never sell your data.
        </p>

        <h2>How long we keep it</h2>
        <p>
          If you don&rsquo;t become a client, we delete your assessment within 12 months. If you do, we keep it
          while you&rsquo;re coached and for up to 2 years after.
        </p>

        <h2>Your rights</h2>
        <p>
          You can ask to see, correct or delete your data, or withdraw consent, at any time. Just email us. If
          you&rsquo;re unhappy with how we handle your data you can complain to the ICO (ico.org.uk).
        </p>

        <h2>Not medical advice</h2>
        <p>
          The health questions help keep training safe. They aren&rsquo;t a diagnosis. If you answer
          &ldquo;yes&rdquo; to any of them, please speak to your GP before starting.
        </p>
      </div>
    </main>
  );
}
