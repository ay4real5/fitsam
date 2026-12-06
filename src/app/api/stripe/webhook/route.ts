import { addMeta } from "@/lib/store";
import { verifyWebhook } from "@/lib/stripe";

// Stripe calls this when someone pays. In Stripe: Developers > Webhooks >
// add endpoint <site>/api/stripe/webhook, event checkout.session.completed.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("stripe-signature"))) {
    return new Response("Bad signature", { status: 400 });
  }
  const event = JSON.parse(raw) as {
    type: string;
    data: { object: { id: string; client_reference_id?: string; metadata?: Record<string, string> } };
  };
  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    const id = s.client_reference_id || s.metadata?.submission_id;
    if (id) {
      await addMeta(
        id,
        { _paid: { package: s.metadata?.package ?? "", at: new Date().toISOString(), session: s.id } },
        "client",
      );
    }
  }
  return Response.json({ received: true });
}
