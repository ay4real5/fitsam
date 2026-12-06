import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Coach login", robots: { index: false } };

export default function CoachLogin() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6">
      <Logo />
      <LoginForm />
    </main>
  );
}
