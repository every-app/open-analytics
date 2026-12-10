import { useRef } from "react";

/**
 * Runs a menu item's action once its menu has gone, for an item that opens
 * a dialog. Opened while the menu was still closing, the dialog lost focus to
 * the menu and closed again. Pass `onCloseAutoFocus` to the menu's content
 * and wrap the item's action in `after`.
 */
export function useAfterMenu() {
  const next = useRef<(() => void) | null>(null);
  return {
    after: (action: () => void) => () => {
      next.current = action;
    },
    onCloseAutoFocus: (event: Event) => {
      const action = next.current;
      if (!action) return;
      next.current = null;
      // The dialog takes focus, not the menu's trigger.
      event.preventDefault();
      action();
    },
  };
}
