import * as React from "react";
import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { cn } from "../../lib/utils";
import { useCurrentOverlayFrame } from "./layer/layer-context";
import { OverlayFrame, useOverlayStackState } from "./layer/layer-manager";
import { LayerPortal } from "./layer/layer-portal";
import { AppOverlay } from "./app-overlay";
import { Button } from "./button";

const DialogOpenContext = React.createContext(false);
const DialogOnOpenChangeContext = React.createContext<
  ((open: boolean) => void) | null
>(null);

function Dialog({
  defaultOpen = false,
  open,
  onOpenChange,
  ...rootProps
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isControlled = open !== undefined;
  const currentOpen = isControlled ? open : uncontrolledOpen;
  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) setUncontrolledOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange],
  );

  return (
    <DialogOnOpenChangeContext.Provider value={handleOpenChange}>
      <DialogOpenContext.Provider value={currentOpen}>
        <DialogPrimitive.Root
          data-slot="dialog"
          {...rootProps}
          open={currentOpen}
          onOpenChange={handleOpenChange}
          modal={false}
        />
      </DialogOpenContext.Provider>
    </DialogOnOpenChangeContext.Provider>
  );
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ children }: { children: React.ReactNode }) {
  const open = React.useContext(DialogOpenContext);
  const onOpenChange = React.useContext(DialogOnOpenChangeContext);

  return (
    <OverlayFrame kind="dialog" open={open}>
      <DialogOnOpenChangeContext.Provider value={onOpenChange}>
        <DialogOpenContext.Provider value={open}>
          {children}
        </DialogOpenContext.Provider>
      </DialogOnOpenChangeContext.Provider>
    </OverlayFrame>
  );
}

function DialogContentFrame({
  className,
  children,
  overlayClassName,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  overlayClassName?: string;
  showCloseButton?: boolean;
}) {
  const open = React.useContext(DialogOpenContext);
  const onOpenChange = React.useContext(DialogOnOpenChangeContext);
  const frame = useCurrentOverlayFrame();
  const { isTopmost } = useOverlayStackState(frame?.id ?? "");
  const {
    onEscapeKeyDown: onEscapeKeyDownProp,
    onFocusOutside: onFocusOutsideProp,
    onInteractOutside: onInteractOutsideProp,
    onKeyDown: onKeyDownProp,
    onPointerDownOutside: onPointerDownOutsideProp,
    ...contentProps
  } = props;

  const guardNonTopmost = (event: Event) => {
    if (isTopmost) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  React.useEffect(() => {
    if (!open || !frame || !isTopmost || !onOpenChange) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (
        event.target instanceof Node &&
        frame.floatingHost?.contains(event.target) &&
        frame.floatingHost.querySelector('[data-state="open"]')
      ) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      onOpenChange(false);
    };

    window.addEventListener("keydown", handleEscape, true);
    return () => window.removeEventListener("keydown", handleEscape, true);
  }, [frame, isTopmost, onOpenChange, open]);

  return (
    <>
      <LayerPortal slot="backdrop">
        <AppOverlay
          className={overlayClassName}
          layerId="dialog-overlay"
          open={open}
        />
      </LayerPortal>
      <LayerPortal slot="surface">
        <DialogPrimitive.Content
          data-slot="dialog-content"
          className={cn(
            "pointer-events-auto fixed top-1/2 left-1/2 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 rounded-xl border border-border bg-popover p-6 text-sm max-sm:p-5 text-popover-foreground shadow-xl duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className,
          )}
          {...contentProps}
          onEscapeKeyDown={(event) => {
            onEscapeKeyDownProp?.(event);
            if (!event.defaultPrevented) guardNonTopmost(event);
          }}
          onFocusOutside={(event) => {
            onFocusOutsideProp?.(event);
            if (!event.defaultPrevented) guardNonTopmost(event);
          }}
          onInteractOutside={(event) => {
            onInteractOutsideProp?.(event);
            if (!event.defaultPrevented) guardNonTopmost(event);
          }}
          onKeyDown={(event) => {
            onKeyDownProp?.(event);
            if (
              event.key !== "Escape" ||
              !isTopmost ||
              !onOpenChange ||
              (event.target instanceof Node &&
                frame?.floatingHost?.contains(event.target) &&
                frame.floatingHost.querySelector('[data-state="open"]'))
            ) {
              return;
            }

            event.preventDefault();
            onOpenChange(false);
          }}
          onPointerDownOutside={(event) => {
            onPointerDownOutsideProp?.(event);
            if (!event.defaultPrevented) guardNonTopmost(event);
          }}
        >
          {children}
          {showCloseButton && (
            <DialogPrimitive.Close data-slot="dialog-close" asChild>
              {/* Optic's corner ×, centred on the title's line. */}
              <Button
                variant="ghost"
                className="o-dialog-x absolute top-5 right-5"
                size="icon-sm"
              >
                <XIcon />
                <span className="sr-only">Close</span>
              </Button>
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Content>
      </LayerPortal>
    </>
  );
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogContent({
  className,
  children,
  overlayClassName,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  overlayClassName?: string;
  showCloseButton?: boolean;
}) {
  return (
    <DialogPortal>
      <DialogContentFrame
        className={className}
        overlayClassName={overlayClassName}
        showCloseButton={showCloseButton}
        {...props}
      >
        {children}
      </DialogContentFrame>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1 text-left", className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

/** A dialog's title: text only, as Optic's are. */
function DialogTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("min-w-0 text-base leading-5 font-semibold", className)}
      {...props}
    >
      {children}
    </DialogPrimitive.Title>
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};

export type DialogProps = React.ComponentPropsWithRef<typeof Dialog>;
export type DialogCloseProps = React.ComponentPropsWithRef<typeof DialogClose>;
export type DialogContentProps = React.ComponentPropsWithRef<
  typeof DialogContent
>;
export type DialogDescriptionProps = React.ComponentPropsWithRef<
  typeof DialogDescription
>;
export type DialogFooterProps = React.ComponentPropsWithRef<
  typeof DialogFooter
>;
export type DialogHeaderProps = React.ComponentPropsWithRef<
  typeof DialogHeader
>;
export type DialogPortalProps = React.ComponentPropsWithRef<
  typeof DialogPortal
>;
export type DialogTitleProps = React.ComponentPropsWithRef<typeof DialogTitle>;
export type DialogTriggerProps = React.ComponentPropsWithRef<
  typeof DialogTrigger
>;
