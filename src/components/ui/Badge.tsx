import { cn } from "@/lib/cn";

const STATUS_STYLES: Record<string, string> = {
  requested: "bg-surface-sunken text-ink-muted ring-1 ring-border-strong",
  confirmed: "bg-brand-soft text-brand ring-1 ring-brand/20",
  in_consultation: "bg-accent-soft text-accent-ink ring-1 ring-accent/20",
  completed: "bg-success-soft text-success ring-1 ring-success/20",
  cancelled: "bg-danger-soft text-danger ring-1 ring-danger/20",
  payment_pending: "bg-warning-soft text-warning ring-1 ring-warning/20",
  draft: "bg-surface-sunken text-ink-muted ring-1 ring-border-strong",
  verified: "bg-success-soft text-success ring-1 ring-success/20",
  pending: "bg-warning-soft text-warning ring-1 ring-warning/20",
  rejected: "bg-danger-soft text-danger ring-1 ring-danger/20",
  active: "bg-success-soft text-success ring-1 ring-success/20",
  inactive: "bg-danger-soft text-danger ring-1 ring-danger/20",
  admin: "bg-brand-soft text-brand ring-1 ring-brand/20",
  doctor: "bg-surface-sunken text-ink-muted ring-1 ring-border-strong",
};

const STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  in_consultation: "In Consultation",
  completed: "Completed",
  cancelled: "Cancelled",
  payment_pending: "Awaiting Payment",
  draft: "Draft",
  verified: "Verified",
  pending: "Pending",
  rejected: "Rejected",
  active: "Active",
  inactive: "Inactive",
  admin: "Admin",
  doctor: "Doctor",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("badge", STATUS_STYLES[status] ?? "bg-surface-sunken text-ink-muted")}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
