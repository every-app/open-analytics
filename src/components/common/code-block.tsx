import { CopyButton } from "@/components/common/copy-button";
import { cn } from "@/lib/utils";

/** Text to paste somewhere else (a tag, a command), with its Copy button. */
export function CodeBlock({
  value,
  copyLabel,
  copiedLabel,
  wrap = true,
}: {
  value: string;
  copyLabel: string;
  copiedLabel: string;
  /** Wrap long lines; off for multi-line snippets that scroll instead. */
  wrap?: boolean;
}) {
  return (
    // On phones the text takes the card's width and Copy sits under it.
    <div className="flex w-full min-w-0 items-start gap-2 max-sm:flex-col max-sm:items-end">
      <pre
        className={cn(
          "min-w-0 flex-1 rounded-lg border border-border bg-muted/60 px-3 py-2 font-mono text-xs leading-5 max-sm:w-full max-sm:flex-none",
          wrap ? "wrap-anywhere whitespace-pre-wrap" : "overflow-x-auto",
        )}
      >
        {value}
      </pre>
      <CopyButton
        value={value}
        label={copyLabel}
        copiedLabel={copiedLabel}
        className="mt-1 max-sm:mt-0 max-sm:h-10 max-sm:px-3.5"
      />
    </div>
  );
}
