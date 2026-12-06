import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { Anton, Geist } from "next/font/google";
import { brand } from "@/lib/brand";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const display = Anton({ variable: "--font-display", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${brand.name}: free fitness assessment`,
  description: `${brand.tagline} Take the free 5-minute assessment.`,
  openGraph: {
    title: `${brand.name}: free fitness assessment`,
    description: brand.tagline,
  },
};

export const viewport: Viewport = { themeColor: brand.colors.bg };

const vars = {
  "--brand-bg": brand.colors.bg,
  "--brand-surface": brand.colors.surface,
  "--brand-line": brand.colors.line,
  "--brand-text": brand.colors.text,
  "--brand-muted": brand.colors.muted,
  "--brand-accent": brand.colors.accent,
  "--brand-accent-text": brand.colors.accentText,
  "--brand-warn": brand.colors.warn,
} as CSSProperties;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" style={vars} className={`${geistSans.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-bg text-ink">{children}</body>
    </html>
  );
}
