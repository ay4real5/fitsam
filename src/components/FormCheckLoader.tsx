"use client";

import dynamic from "next/dynamic";

// Camera + pose model only exist in the browser.
const FormCheck = dynamic(() => import("./FormCheck"), {
  ssr: false,
  loading: () => <div className="flex flex-1 items-center justify-center text-muted">Loading…</div>,
});

export default function FormCheckLoader() {
  return <FormCheck />;
}
