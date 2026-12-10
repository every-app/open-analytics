import { useDetailDrawerClose } from "@insightflare/product-ui/detail-drawer";
import { XIcon } from "@phosphor-icons/react";

import { btnClass } from "@/components/optic";
import { cn } from "@/lib/utils";

/**
 * A detail drawer's ×, as Optic's dialogs and sheets have one. Escape, a tap
 * above the drawer and a swipe down still close it too.
 */
export function DetailCloseButton({ label }: { readonly label: string }) {
  const close = useDetailDrawerClose();
  if (!close) return null;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={close}
      className={cn(btnClass("quiet"), "o-icon-btn shrink-0 self-start")}
    >
      <XIcon aria-hidden />
    </button>
  );
}
