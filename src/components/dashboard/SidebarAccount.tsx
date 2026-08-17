import Link from "next/link";
import { cn } from "@/lib/cn";
import { InitialsAvatar } from "@/components/dashboard/AccountBadge";

/**
 * The signed-in account, pinned to the bottom of the sidebar.
 *
 * Doubles as the way into the profile page. The admin profile used to have
 * its own "My Profile" nav entry; with that removed, this is how you reach
 * it — which is the usual arrangement anyway, since an account block is
 * where people look for their own settings.
 *
 * No role pill here, unlike the mobile header badge: the sidebar already
 * carries an "Admin Console" / "Doctor Portal" section label a few rows up,
 * so a pill would just repeat it.
 */
export function SidebarAccount({
  name,
  email,
  href,
  collapsed,
}: {
  name: string;
  email: string;
  href: string;
  collapsed: boolean;
}) {
  return (
    <div className={cn("mt-auto border-t border-border pt-2", collapsed ? "mx-0" : "mx-1")}>
      <Link
        href={href}
        // Collapsed leaves only the avatar, so the name has to reach the
        // user some other way — same `title` fallback the nav links use.
        title={collapsed ? name : undefined}
        aria-label={collapsed ? `${name} — account settings` : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-xl py-2 transition-colors hover:bg-surface",
          collapsed ? "justify-center px-0" : "px-2",
        )}
      >
        <InitialsAvatar name={name} />
        {collapsed ? null : (
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-ink">{name}</p>
            <p className="truncate text-[11.5px] leading-tight text-ink-muted">{email}</p>
          </div>
        )}
      </Link>
    </div>
  );
}
