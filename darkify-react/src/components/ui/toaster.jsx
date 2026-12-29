import { Info, TriangleAlert } from "lucide-react"

import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"
import { useToast } from "@/hooks/use-toast"

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, open, variant, ...props }) {
        // Leading status icon inside a subtle ring, matching the dark-pill
        // design — a warning triangle for the destructive variant, info circle
        // otherwise.
        const Icon = variant === "destructive" ? TriangleAlert : Info
        return (
          <Toast key={id} open={open} variant={variant} {...props}>
            <span className="grid size-7 shrink-0 place-items-center rounded-full ring-1 ring-white/20">
              <Icon className="size-4" />
            </span>
            <div className="grid min-w-0 flex-1 gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
