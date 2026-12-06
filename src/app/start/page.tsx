import type { Metadata } from "next";
import AssessmentLoader from "@/components/AssessmentLoader";
import { brand } from "@/lib/brand";

export const metadata: Metadata = { title: `Your assessment · ${brand.name}` };

export default function StartPage() {
  return (
    <main className="flex flex-1 flex-col">
      <AssessmentLoader />
    </main>
  );
}
