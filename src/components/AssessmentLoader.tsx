"use client";

import dynamic from "next/dynamic";

// The form reads saved answers from this phone's storage, so it only renders
// in the browser (no server HTML to mismatch with).
const AssessmentForm = dynamic(() => import("./AssessmentForm"), {
  ssr: false,
  loading: () => <div className="flex flex-1 items-center justify-center text-muted">Loading…</div>,
});

export default function AssessmentLoader() {
  return <AssessmentForm />;
}
