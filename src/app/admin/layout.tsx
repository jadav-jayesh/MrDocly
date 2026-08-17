import { requireAdmin } from "@/lib/auth/guards";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";
import { AccountBadge } from "@/components/dashboard/AccountBadge";
import { LogoutButton } from "@/components/LogoutButton";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import { ToastProvider } from "@/components/ui/Toast";

// Every route under /admin carries doctor/user/audit data — never let the
// framework's default caching serve a stale or cross-request-cached copy.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();

  return (
    <ToastProvider>
      <div className="flex min-h-dvh bg-bg">
        <Sidebar role="admin" user={{ name: user.name, email: user.email }} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6">
            {/* Desktop shows this at the bottom of the sidebar instead;
                below `lg` the sidebar is hidden, so the header is the only
                place left to say which account you're in. The wrapper keeps
                its width at every breakpoint so the action buttons stay
                right-aligned once the badge itself drops out. */}
            <div className="min-w-0 flex-1">
              <AccountBadge
                name={user.name}
                email={user.email}
                role={user.role}
                className="lg:hidden"
              />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ChangePasswordDialog />
              <LogoutButton />
            </div>
          </header>
          <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-6">{children}</main>
        </div>
        <MobileNav role="admin" />
      </div>
    </ToastProvider>
  );
}
