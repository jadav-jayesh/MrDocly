import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { Card, CardContent } from "@/components/ui/Card";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import { AdminProfileForm } from "./AdminProfileForm";

export const metadata: Metadata = { title: "My Profile — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const admin = await requireAdmin();

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">My Profile</h1>
        <p className="text-[13.5px] text-ink-muted">Your own admin account details.</p>
      </div>

      {/* Same shape as the doctor's own profile (ProfileForm): main column
          plus a fixed side column, filling the page width. A centred
          max-w-3xl column left the cards floating away from the heading on
          anything wider than a laptop. */}
      <div className="lg:grid lg:grid-cols-[1fr_21rem] lg:items-start lg:gap-6">
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Account details</h2>
          </div>
          <CardContent>
            <AdminProfileForm defaultValues={{ name: admin.name, email: admin.email }} />
          </CardContent>
        </Card>

        <Card className="mt-5 lg:mt-0">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Security</h2>
          </div>
          {/* Stacked, not the side-by-side row this was: in a 21rem column the
              button had nowhere to sit beside the text and wrapped anyway. */}
          <CardContent>
            <div className="flex items-start gap-3">
              <span className="icon-plate icon-plate-brand size-9 shrink-0">
                <ShieldCheck className="size-[18px]" aria-hidden strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-ink">Password</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
                  Changing it signs out every other device you&apos;re logged in on.
                </p>
              </div>
            </div>
            <div className="mt-4">
              <ChangePasswordDialog />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
