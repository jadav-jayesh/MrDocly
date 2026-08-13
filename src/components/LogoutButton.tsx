"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";

/**
 * Icon-only below `sm`, icon+label above it — same button at every
 * breakpoint, never `hidden` on mobile. (An earlier version shipped a
 * `hidden sm:inline-flex` sign-out button and, for a while, had no
 * sign-out path on mobile at all as a result — not repeating that here.)
 */
export function LogoutButton({ className }: { className?: string }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      size="sm"
      className={className}
      disabled={isPending}
      aria-label="Sign out"
      onClick={() => startTransition(() => logoutAction())}
    >
      <LogOut className="size-3.5" aria-hidden />
      <span className="hidden sm:inline">{isPending ? "Signing out…" : "Sign out"}</span>
    </Button>
  );
}
