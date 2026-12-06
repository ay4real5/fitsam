import { brand } from "@/lib/brand";
import { linkOk, planPath } from "@/lib/linktoken";
import { addMeta, getSubmission } from "@/lib/store";
import { createCheckout, stripeReady } from "@/lib/stripe";

// "Choose this package" on the plan page posts here.
// With Stripe set up: off to Stripe Checkout. Without: we note the pick and the coach follows up.
export async function POST(req: Request) {
  const form = await req.formData();
  const id = String(form.get("id") ?? "");
  const token = String(form.get("t") ?? "");
  const pkg = brand.packages.find((p) => p.id === String(form.get("pkg") ?? ""));
  if (!linkOk(id, token) || !pkg) return new Response("Link not valid", { status: 400 });
  const sub = await getSubmission(id);
  if (!sub) return new Response("Not found", { status: 404 });

  await addMeta(id, { _package: pkg.id, _pickedAt: new Date().toISOString() });
  const site = process.env.SITE_URL?.replace(/\/$/, "") || new URL(req.url).origin;

  if (stripeReady()) {
    try {
      const url = await createCheckout({
        submissionId: id,
        email: sub.email,
        packageId: pkg.id,
        packageName: pkg.name,
        priceGBP: pkg.price,
        successUrl: `${site}/welcome?p=${pkg.id}`,
        cancelUrl: `${site}${planPath(id)}#packages`,
      });
      return Response.redirect(url, 303);
    } catch (e) {
      console.error("[checkout]", e);
    }
  }
  return Response.redirect(`${site}${planPath(id)}&picked=${pkg.id}#packages`, 303);
}
