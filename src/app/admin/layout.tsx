import { requireAdmin } from "@/lib/auth/guards";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";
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
        <Sidebar role="admin" />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-surface px-4 py-3 sm:px-6">
            <div>
              <p className="text-[13px] text-ink-muted">Signed in as,</p>
              <p className="text-[15px] font-semibold text-ink">{user.name}</p>
            </div>
            <div className="flex items-center gap-2">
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
