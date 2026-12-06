import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

// Makes the site installable ("Add to Home Screen"). It opens straight into the client app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${brand.name} Coaching`,
    short_name: brand.name,
    description: brand.tagline,
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: brand.colors.bg,
    theme_color: brand.colors.bg,
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
