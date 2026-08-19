import { requireAdmin } from "@/lib/auth/guards";
import { getAdminNavCounts } from "@/lib/data/admin-dashboard";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";
import { Topbar } from "@/components/dashboard/Topbar";
import { ToastProvider } from "@/components/ui/Toast";

// Every route under /admin carries doctor/user/audit data — never let the
// framework's default caching serve a stale or cross-request-cached copy.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  // Counted here rather than per page so the badges are right on every screen,
  // including the ones that have nothing to do with the work they point at.
  const badges = await getAdminNavCounts();

  return (
    <ToastProvider>
      <div className="flex min-h-dvh bg-bg">
        <Sidebar role="admin" badges={badges} />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* The account lives in the header at every breakpoint now, not at
              the bottom of the sidebar — the sidebar is `hidden lg:flex`, so
              that put it in a different place (or nowhere) depending on window
              width. Changing your password moved with it, onto what is now the
              Settings page's own account tab. */}
          <Topbar
            home="/admin"
            profileHref="/admin/settings?tab=account"
            user={{ name: user.name, email: user.email }}
          />
          <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-6">{children}</main>
        </div>
        <MobileNav role="admin" badges={badges} />
      </div>
    </ToastProvider>
  );
}
