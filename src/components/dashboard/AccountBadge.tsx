import { initials } from "@/lib/initials";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/auth/roles";

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  doctor: "Doctor",
};

/**
 * Decorative in every use — the name it abbreviates is always rendered as
 * text right next to it, or supplied as a `title` when the sidebar is
 * collapsed.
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
 * Who you are signed in as — the mobile fallback only.
 *
 * On desktop this lives at the bottom of the sidebar (see SidebarAccount).
 * The sidebar is `hidden lg:flex`, so below `lg` there'd be nothing at all
 * telling you which account you're in; this keeps that answer on screen at
 * the one breakpoint the sidebar can't.
 *
 * Everything here comes from the session the guard already loaded, so it
 * costs no extra query.
 */
export function AccountBadge({
  name,
  email,
  role,
  className,
}: {
  name: string;
  email: string;
  role: string;
  className?: string;
}) {
  const roleLabel = ROLE_LABEL[role as Role] ?? role;

  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <InitialsAvatar name={name} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-[14.5px] font-semibold leading-tight text-ink">{name}</p>
          {/* Same reason as the email below: on a 390px header the two
              action buttons leave barely enough room for the name itself,
              and the pill was truncating it to a single letter. The nav
              already makes which side of the app you're in obvious there. */}
          <span
            className="hidden shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold uppercase tracking-wide sm:inline-block"
            style={{ backgroundColor: "var(--surface-sunken)", color: "var(--ink-muted)" }}
          >
            {roleLabel}
          </span>
        </div>
        <p className="hidden truncate text-[12px] leading-tight text-ink-muted sm:block">{email}</p>
      </div>
    </div>
  );
}
