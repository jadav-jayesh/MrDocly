import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getPlatformSettings } from "@/lib/data/settings";
import { getBusinessDisplayNumber } from "@/lib/whatsapp-api";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Settings — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdmin();
  const [settings, detectedWhatsapp] = await Promise.all([
    getPlatformSettings(),
    // Null when Meta is unreachable — the form then just omits the hint
    // rather than claiming anything about the saved number.
    getBusinessDisplayNumber(),
  ]);

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Settings</h1>
        <p className="text-[13.5px] text-ink-muted">Platform-wide configuration.</p>
      </div>

      <div>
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
          detectedWhatsapp={detectedWhatsapp}
        />
      </div>
    </div>
  );
}
