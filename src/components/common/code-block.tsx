import { CopyButton } from "@/components/optic";

/**
 * Text to paste somewhere else (a tag, a command): Optic's command well, the
 * text as it is and a Copy button on its centre line. The text is shown and
 * copied unchanged.
 */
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
    <div className="o-ws-cmd">
      <pre
        // Optic's well scrolls a line; a wrapped value breaks anywhere.
        style={
          wrap
            ? { whiteSpace: "pre-wrap", overflowWrap: "anywhere" }
            : undefined
        }
      >
        <code>{value}</code>
      </pre>
      <CopyButton
        value={value}
        label={copyLabel}
        ariaLabel={copyLabel}
        successMessage={copiedLabel}
        variant="quiet"
        iconOnly
      />
    </div>
  );
}
