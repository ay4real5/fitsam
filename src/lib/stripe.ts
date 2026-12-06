import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Stripe through its REST API (no SDK needed).
// STRIPE_SECRET_KEY: sk_test_... while testing, sk_live_... when real.
// STRIPE_WEBHOOK_SECRET: whsec_... from the webhook endpoint you add in Stripe.

export const stripeReady = () => Boolean(process.env.STRIPE_SECRET_KEY);

function form(obj: Record<string, string | number>): string {
  return Object.entries(obj)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
}

export async function createCheckout(opts: {
  submissionId: string;
  email: string;
  packageId: string;
  packageName: string;
  priceGBP: number;
  successUrl: string;
  cancelUrl: string;
}): Promise<string> {
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form({
      mode: "subscription",
      customer_email: opts.email,
      client_reference_id: opts.submissionId,
      "line_items[0][quantity]": 1,
      "line_items[0][price_data][currency]": "gbp",
      "line_items[0][price_data][unit_amount]": Math.round(opts.priceGBP * 100),
      "line_items[0][price_data][recurring][interval]": "month",
      "line_items[0][price_data][product_data][name]": `${opts.packageName} coaching`,
      "metadata[submission_id]": opts.submissionId,
      "metadata[package]": opts.packageId,
      "subscription_data[metadata][submission_id]": opts.submissionId,
      "subscription_data[metadata][package]": opts.packageId,
      allow_promotion_codes: "true",
      success_url: opts.successUrl,
      cancel_url: opts.cancelUrl,
    }),
  });
  const data = (await res.json()) as { url?: string; error?: { message?: string } };
  if (!res.ok || !data.url) throw new Error(`Stripe: ${data.error?.message ?? res.status}`);
  return data.url;
}

/** Checks the Stripe-Signature header (v1 scheme, 5-minute window). */
export function verifyWebhook(raw: string, header: string | null): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)];
    }),
  );
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  const sigs = header
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
