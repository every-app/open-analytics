import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@insightflare/ui/dropdown-menu";
import {
  CaretRightIcon,
  DotsThreeIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import { useAfterMenu } from "@/components/common/use-after-menu";
import { btnClass } from "@/components/optic";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

const ICON_BUTTON = cn(btnClass("quiet"), "o-icon-btn");
export function FunnelActions({
  labels,
  canManage,
  onOpen,
  onEdit,
  onDelete,
}: {
  readonly labels: AppMessages["funnels"];
  readonly canManage: boolean;
  readonly onOpen?: () => void;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
}) {
  const menu = useAfterMenu();

  return (
    <div
      className="flex shrink-0 items-center gap-1"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {canManage ? (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={labels.moreActions}
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              className={ICON_BUTTON}
            >
              <DotsThreeIcon aria-hidden weight="bold" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-40"
            onCloseAutoFocus={menu.onCloseAutoFocus}
          >
            <DropdownMenuItem onSelect={menu.after(onEdit)}>
              <PencilSimpleIcon aria-hidden /> {labels.edit}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={menu.after(onDelete)}
            >
              <TrashIcon aria-hidden /> {labels.delete}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {onOpen ? (
        <button
          type="button"
          aria-label={`${labels.open}: ${labels.title}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          className={ICON_BUTTON}
        >
          <CaretRightIcon aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
