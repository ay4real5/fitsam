import { Logo } from "./Logo";
import CoachNav from "./CoachNav";
import { logout } from "@/app/coach/actions";

export default function CoachHeader({ badges }: { badges?: Partial<Record<string, number>> }) {
  return (
    <header>
      <div className="flex items-center justify-between">
        <Logo />
        <form action={logout}>
          <button className="text-sm text-muted underline">Log out</button>
        </form>
      </div>
      <CoachNav badges={badges} />
    </header>
  );
}
