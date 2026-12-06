import { getClient } from "@/lib/app";
import { joinOk, startClientSession } from "@/lib/clientauth";
import { isId } from "@/lib/store";

// The personal link from the coach: checks it, logs the phone in, opens the app.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const client = isId(id) ? await getClient(id) : null;
  if (!client || !joinOk(client, url.searchParams.get("k"))) {
    return Response.redirect(new URL("/open?bad=1", url), 303);
  }
  await startClientSession(client);
  return Response.redirect(new URL("/app?welcome=1", url), 303);
}
