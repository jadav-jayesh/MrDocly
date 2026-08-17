import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getPlatformSettings } from "@/lib/data/settings";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Settings — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getPlatformSettings();

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Settings</h1>
        <p className="text-[13.5px] text-ink-muted">Platform-wide configuration.</p>
      </div>

      <div className="mx-auto max-w-3xl">
        <SettingsForm
          defaultValues={{
            supportEmail: settings.supportEmail,
            supportWhatsapp: settings.supportWhatsapp,
            bookingWhatsapp: settings.bookingWhatsapp,
            commissionEnabled: settings.commissionEnabled,
            defaultCommissionPercent: settings.defaultCommissionPercent,
            payoutHoldDays: settings.payoutHoldDays,
            minPayoutRupees: settings.minPayoutPaise / 100,
          }}
        />
      </div>
    </div>
  );
}
