import { isCoach } from "@/lib/auth";
import { readPhoto, type PhotoSlot } from "@/lib/store";

// Photos are private: they only come out through this route, after login.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string; slot: string }> }) {
  if (!(await isCoach())) return new Response("Not allowed", { status: 401 });
  const { id, slot } = await ctx.params;
  const bytes = await readPhoto(id, slot as PhotoSlot);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(bytes), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" },
  });
}
