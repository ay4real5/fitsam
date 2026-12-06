import { ImageResponse } from "next/og";
import { IconArt } from "@/lib/iconArt";

// Home-screen icons for the manifest: /pwa-icon/192, /pwa-icon/512, /pwa-icon/maskable.
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  const maskable = size === "maskable";
  const px = maskable ? 512 : size === "192" ? 192 : 512;
  return new ImageResponse(<IconArt size={px} pad={maskable ? 0 : 0} />, {
    width: px,
    height: px,
    headers: { "Cache-Control": "public, max-age=86400" },
  });
}
