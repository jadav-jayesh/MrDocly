import { requireDoctor } from "@/lib/auth/guards";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";
import { LogoutButton } from "@/components/LogoutButton";
import { ToastProvider } from "@/components/ui/Toast";

// Every route under /dashboard carries patient-adjacent data — never let
// the framework's default caching serve a stale or cross-request-cached
// copy of it.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireDoctor();

  return (
    <ToastProvider>
      <div className="flex min-h-dvh bg-bg">
        <Sidebar role="doctor" />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-surface px-4 py-3 sm:px-6">
            <div>
              <p className="text-[13px] text-ink-muted">Welcome back,</p>
              <p className="text-[15px] font-semibold text-ink">{user.name}</p>
            </div>
            <LogoutButton />
          </header>
          <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-6">{children}</main>
        </div>
        <MobileNav role="doctor" />
      </div>
    </ToastProvider>
  );
}
