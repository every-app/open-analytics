import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@insightflare/ui/dropdown-menu";
import {
  DotsThreeIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import { useAfterMenu } from "@/components/common/use-after-menu";
import { btnClass } from "@/components/optic";
import { cn } from "@/lib/utils";

/**
 * A detail's actions: Edit, and Delete behind ⋯, which opens a
 * confirmation that names the thing (Ben's rule for destructive actions).
 */
export function EditDeleteActions({
  labels,
  disabled = false,
  onEdit,
  onDelete,
  className,
}: {
  readonly labels: {
    readonly edit: string;
    readonly delete: string;
    readonly moreActions: string;
  };
  readonly disabled?: boolean;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
  readonly className?: string;
}) {
  const menu = useAfterMenu();
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-1 self-start",
        className,
      )}
    >
      <button
        type="button"
        className={btnClass("secondary")}
        disabled={disabled}
        onClick={onEdit}
      >
        <PencilSimpleIcon aria-hidden />
        {labels.edit}
      </button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={labels.moreActions}
            disabled={disabled}
            className={cn(btnClass("quiet"), "o-icon-btn")}
          >
            <DotsThreeIcon aria-hidden weight="bold" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-40"
          onCloseAutoFocus={menu.onCloseAutoFocus}
        >
          <DropdownMenuItem
            variant="destructive"
            onSelect={menu.after(onDelete)}
          >
            <TrashIcon aria-hidden />
            {labels.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
