import { CalendarDays, ClipboardList, ScrollText } from "lucide-react";
import { OVERSIGHT_TYPES, type OversightType } from "@/lib/constants/oversight";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";

const ICONS: Record<OversightType, typeof CalendarDays> = {
  appointments: CalendarDays,
  consultations: ClipboardList,
  audit: ScrollText,
};

/**
 * Segmented switch between the two oversight record types.
 *
 * `q` rides along because a name someone typed is meaningful against both
 * tables; `status` and `page` are deliberately dropped, since neither survives
 * the switch in a way the reader would expect.
 */
export function RecordTypeTabs({ type, q }: { type: OversightType; q: string }) {
  return (
    <SegmentedTabs
      label="Record type"
      value={type}
      options={OVERSIGHT_TYPES.map((option) => ({ ...option, icon: ICONS[option.value] }))}
      hrefFor={(next) => {
        const params = new URLSearchParams({ type: next });
        if (q) params.set("q", q);
        return `/admin/oversight?${params.toString()}`;
      }}
    />
  );
}
