import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import InstallBanner from "@/components/InstallBanner";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: brand.name,
  robots: { index: false },
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "black-translucent" },
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex flex-1 flex-col pb-24 pt-[env(safe-area-inset-top)]">
      <div className="pt-4">
        <InstallBanner />
      </div>
      {children}
      <BottomNav />
    </div>
  );
}
