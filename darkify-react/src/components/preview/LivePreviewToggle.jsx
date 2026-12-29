import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { __ } from "@/lib/i18n";

/** "Show/Hide Preview" button — reused wherever a page renders the Live Preview column. */
export default function LivePreviewToggle({
  visible,
  onToggle,
  className,
  variant = "default",
  size,
}) {
  return (
    <Button
      type="button"
      onClick={onToggle}
      variant={variant}
      size={size}
      className={className}
      aria-pressed={visible}
    >
      {visible ? <EyeOff /> : <Eye />}
      <span className="hidden sm:inline">
        {visible
          ? __("Hide Preview", "darkify")
          : __("Show Preview", "darkify")}
      </span>
    </Button>
  );
}
