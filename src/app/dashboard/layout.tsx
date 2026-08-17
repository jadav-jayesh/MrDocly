import { requireDoctor } from "@/lib/auth/guards";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileNav } from "@/components/dashboard/MobileNav";
import { Topbar } from "@/components/dashboard/Topbar";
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
          <Topbar home="/dashboard" profileHref="/dashboard/profile" user={{ name: user.name, email: user.email }} />
          <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-6">{children}</main>
        </div>
        <MobileNav role="doctor" />
      </div>
    </ToastProvider>
  );
}
