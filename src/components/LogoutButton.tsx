"use client";

import { LogOut } from "lucide-react";
import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/**
 * Icon-only below `sm`, icon+label above it — same button at every
 * breakpoint, never `hidden` on mobile. (An earlier version shipped a
 * `hidden sm:inline-flex` sign-out button and, for a while, had no
 * sign-out path on mobile at all as a result — not repeating that here.)
 */
export function LogoutButton({ className }: { className?: string }) {
  return (
    <ConfirmDialog
      trigger={
        <Button variant="secondary" size="sm" className={className} aria-label="Sign out">
          <LogOut className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      }
      title="Sign out?"
      description="You'll need to log in again to get back to your dashboard."
      confirmLabel="Sign out"
      confirmVariant="danger"
      onConfirm={() => logoutAction()}
    />
  );
}
