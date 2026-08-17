import Link from "next/link";
import { initials } from "@/lib/initials";
import { cn } from "@/lib/cn";

/**
 * Decorative in every use — the name it abbreviates is always rendered as
 * text right next to it, or supplied as the link's `aria-label` when the
 * text itself is hidden at narrow widths.
 */
export function InitialsAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full text-[12.5px] font-bold",
        className,
      )}
      style={{ backgroundColor: "var(--brand-soft)", color: "var(--brand)" }}
    >
      {initials(name)}
    </span>
  );
}

/**
 * Who you are signed in as, in the header — at every breakpoint, and the way
 * into your own profile. It sat at the bottom of the sidebar before, which
 * hid it entirely below `lg` (the sidebar is `hidden lg:flex`) and put the
 * account in a different place depending on window width.
 *
 * No role pill: the nav beside it is already either the Admin Console or the
 * Doctor Portal, and a chip repeating that inside a compact control was the
 * one element with nothing left to say.
 *
 * Everything here comes from the session the guard already loaded, so it
 * costs no extra query.
 */
export function AccountBadge({
  name,
  email,
  href,
  className,
}: {
  name: string;
  email: string;
  /** Profile page for this role — the account block is the only way there. */
  href: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      // The name/email pair is hidden below `sm`, where the header can't
      // spare the width, so the accessible name has to come from here.
      aria-label={`${name} — account settings`}
      title={name}
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-full border border-transparent py-1 pl-1 pr-1 transition-colors hover:border-border hover:bg-surface-sunken sm:pr-3",
        className,
      )}
    >
      <InitialsAvatar name={name} className="size-8" />
      <div className="hidden min-w-0 sm:block">
        <p className="truncate text-[13px] font-semibold leading-tight text-ink">{name}</p>
        <p className="truncate text-[11.5px] leading-tight text-ink-muted">{email}</p>
      </div>
    </Link>
  );
}
