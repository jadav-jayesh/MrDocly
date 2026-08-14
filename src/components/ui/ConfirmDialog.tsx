"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button, type ButtonProps } from "@/components/ui/Button";

/**
 * Generic "are you sure?" dialog — trigger + confirm/cancel, built on the
 * shared `Dialog` primitive. Use this instead of a bare `confirm(...)` call
 * whenever the action deserves a real dialog (destructive/irreversible, or
 * worth a moment's pause); `confirm(...)` is still fine for quick low-stakes
 * guards elsewhere in the app.
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmVariant = "primary",
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ButtonProps["variant"];
  onConfirm: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const onConfirmClick = () => {
    startTransition(async () => {
      await onConfirm();
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description}>
        <div className="flex justify-end gap-2.5">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirmClick} disabled={isPending}>
            {isPending ? `${confirmLabel}…` : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
