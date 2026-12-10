// Copied from OpenSEO (every-app/private-open-seo) at
// bc69d61b17e9894445cfccedd7fc14d402431b32,
// src/client/components/optic/Favicon.tsx; keep in step with it.
// OpenAnalytics changes are marked "OpenAnalytics:".
import { useEffect, useRef, useState } from "react";

type Status = "loading" | "loaded" | "failed";

/**
 * A site's favicon. Its first letter (or `letter`) stands in while the icon
 * loads and when there is none; once the icon loads, the letter and its tile go.
 */
export function Favicon({
  domain,
  letter,
  src,
}: {
  domain: string;
  letter?: string;
  /** OpenAnalytics: a site's own icon, when it has one, instead of its favicon. */
  src?: string;
}) {
  const host = domain.replace(/^https?:\/\//, "").split("/")[0] ?? "";
  const [status, setStatus] = useState<Status>(
    src || host ? "loading" : "failed",
  );
  // OpenAnalytics: the sidebar renders on the server, so the icon can load
  // or fail before React attaches its handlers; read where it got to once.
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (el?.complete) setStatus(el.naturalWidth > 0 ? "loaded" : "failed");
  }, []);
  return (
    <span
      className="o-favi"
      data-loaded={status === "loaded" ? "" : undefined}
      aria-hidden
    >
      {status === "loaded" ? null : (letter ?? host.charAt(0))}
      {status === "failed" ? null : (
        <img
          ref={img}
          // OpenAnalytics: the icon comes from the site itself, as everywhere
          // else in the app, not from a favicon service, so no site's domain
          // goes to a third party. There is no size to ask for.
          src={src || `https://${host}/favicon.ico`}
          alt=""
          loading="lazy"
          onError={() => setStatus("failed")}
          onLoad={() => setStatus("loaded")}
        />
      )}
    </span>
  );
}
