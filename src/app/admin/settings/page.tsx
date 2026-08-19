import type { Metadata } from "next";
import { SlidersHorizontal, UserRound, Stethoscope } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getPlatformSettings } from "@/lib/data/settings";
import { getBusinessDisplayNumber } from "@/lib/whatsapp-api";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { SettingsForm } from "./SettingsForm";
import { AdminAccountPanel } from "./AdminAccountPanel";
import { SpecialtiesPanel } from "./SpecialtiesPanel";
import { getSpecialtyAdminRows } from "@/lib/data/specialties";

const SETTINGS_TABS = [
  { value: "platform", label: "Platform", icon: SlidersHorizontal },
  { value: "specialties", label: "Specialties", icon: Stethoscope },
  { value: "account", label: "My account", icon: UserRound },
] as const;

export const metadata: Metadata = { title: "Settings — MrDocly Admin" };
export const dynamic = "force-dynamic";

/** Shared by both tabs, so the heading and switch don't get written twice. */
function SettingsShell({ tab, children }: { tab: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Settings</h1>
        <p className="text-[13.5px] text-ink-muted">
          {tab === "account"
            ? "Your own admin account details."
            : tab === "specialties"
              ? "The list every doctor picks from, and every patient filters by."
              : "Platform-wide configuration."}
        </p>
      </div>

      <SegmentedTabs
        label="Settings section"
        value={tab}
        options={SETTINGS_TABS}
        hrefFor={(next) => (next === "platform" ? "/admin/settings" : `/admin/settings?tab=${next}`)}
      />

      {children}
    </div>
  );
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const admin = await requireAdmin();
  const { tab: tabParam } = await searchParams;

  // Returned early rather than branching inside one render: the platform tab
  // needs a network call to Meta, and nobody opening another tab should be
  // waiting on it.
  if (tabParam === "specialties") {
    return (
      <SettingsShell tab="specialties">
        <SpecialtiesPanel specialties={await getSpecialtyAdminRows()} />
      </SettingsShell>
    );
  }

  if (tabParam === "account") {
    return (
      <SettingsShell tab="account">
        <AdminAccountPanel admin={{ name: admin.name, email: admin.email }} />
      </SettingsShell>
    );
  }

  const [settings, detectedWhatsapp] = await Promise.all([
    getPlatformSettings(),
    // Null when Meta is unreachable — the form then just omits the hint
    // rather than claiming anything about the saved number.
    getBusinessDisplayNumber(),
  ]);

  return (
    <SettingsShell tab="platform">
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
    </SettingsShell>
  );
}
