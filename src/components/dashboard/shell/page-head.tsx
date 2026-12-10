import { createContext, type ReactNode, useContext } from "react";

import { PageHead } from "@/components/optic";

interface ShellHead {
  /** The date range, Compare, Filter and the live count, on report pages. */
  controls: ReactNode;
  /** The applied filters, under the title row. */
  below: ReactNode;
}

const ShellHeadContext = createContext<ShellHead>({
  controls: null,
  below: null,
});

/** Set by the shell: what a page's title row carries besides its own. */
export const ShellHeadProvider = ShellHeadContext.Provider;

/**
 * A page's title row in the app (Optic's `PageHead`): the title, then the
 * page's report controls and its own actions on the title's line, and the
 * applied filters under it. The row scrolls with the page, as in OpenSEO.
 */
export function AppPageHead({
  title,
  description,
  actions,
  oneRow = false,
  stack = false,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** The page's own actions, after the report controls: New, Add site. */
  actions?: ReactNode;
  /** Keep the title and the controls on one row on phones too. */
  oneRow?: boolean;
  /**
   * On phones, the controls always take their own row under the title, so
   * the head is the same height whether or not the page adds an action.
   */
  stack?: boolean;
}) {
  const { controls, below } = useContext(ShellHeadContext);
  return (
    <>
      <PageHead
        title={title}
        description={description}
        className={oneRow ? "o-head-row" : stack ? "o-head-stack" : undefined}
        actions={
          controls || actions ? (
            <>
              {controls}
              {actions}
            </>
          ) : undefined
        }
      />
      {below}
    </>
  );
}
