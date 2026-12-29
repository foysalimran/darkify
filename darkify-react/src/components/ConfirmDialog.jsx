import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertTriangle, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";

/**
 * A styled confirmation modal — replaces the browser's native `window.confirm`
 * for destructive actions (Reset this section / Reset all settings), matching
 * the look of the reference plugin's own reset-confirmation dialog: a warning
 * icon in a tinted circle, bold title, centered description, Cancel + a
 * destructive confirm button. Built on `@radix-ui/react-dialog` (already a
 * dependency via the Sheet component) rather than adding
 * `@radix-ui/react-alert-dialog` for what both of this admin's uses treat as a
 * dismissible dialog anyway (closable via the X or the backdrop, same as the
 * reference).
 */
export default function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = true,
  onConfirm,
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          )}
        />
        <DialogPrimitive.Content
          className={cn(
            "fixed top-1/2 left-1/2 z-50 w-full max-w-[420px] -translate-x-1/2 -translate-y-1/2",
            "rounded-xl border bg-popover p-6 text-popover-foreground shadow-2xl outline-none",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          )}
        >
          <DialogPrimitive.Close
            className="absolute top-4 right-4 cursor-pointer rounded-md text-muted-foreground transition-colors hover:text-foreground focus:outline-none"
            aria-label={__("Close", "darkify")}
          >
            <X className="size-4" />
          </DialogPrimitive.Close>

          <div className="flex flex-col items-center gap-3 text-center">
            <span
              className={cn(
                "flex size-12 items-center justify-center rounded-full",
                destructive
                  ? "bg-destructive/10 text-destructive"
                  : "bg-muted text-foreground",
              )}
            >
              <AlertTriangle className="size-6" />
            </span>
            {/* `m-0`: Radix renders Title/Description as plain <h2>/<p>, whose
                browser-default margins stack on top of the flex `gap-3` above
                — without it the gaps read much bigger than the 12px intended. */}
            <DialogPrimitive.Title className="m-0 text-lg font-semibold text-foreground">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="m-0 text-sm text-muted-foreground">
              {description}
            </DialogPrimitive.Description>
          </div>

          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              {cancelLabel || __("Cancel", "darkify")}
            </Button>
            <Button
              type="button"
              variant={destructive ? "destructive" : "default"}
              className="flex-1"
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
