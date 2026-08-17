import Image from "next/image";
import Link from "next/link";
import { AccountBadge } from "@/components/dashboard/AccountBadge";
import { LogoutButton } from "@/components/LogoutButton";

/**
 * The app header, shared by both shells.
 *
 * Below `lg` the sidebar is `hidden`, so the brand lives here at those
 * widths — without it the header was an empty bar with two controls pushed
 * into one corner. Above `lg` the sidebar already carries the logo, so it
 * drops out and the account takes the whole right side.
 */
export function Topbar({
  home,
  profileHref,
  user,
}: {
  home: string;
  profileHref: string;
  user: { name: string; email: string };
}) {
  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-xl sm:px-6">
      <Link href={home} className="flex items-center lg:hidden" aria-label="MrDocly home">
        <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={112} height={30} priority />
      </Link>

      <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <AccountBadge name={user.name} email={user.email} href={profileHref} />
        {/* Separates identity from an action that ends the session — without
            it the two read as one control group. */}
        <span className="hidden h-7 w-px bg-border sm:block" aria-hidden />
        <LogoutButton />
      </div>
    </header>
  );
}
