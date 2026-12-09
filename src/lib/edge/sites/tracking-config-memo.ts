import {
  normalizeSiteSettingsKey,
  readSiteTrackingConfig,
} from "@/lib/edge/sites/settings-store";
import type { Env } from "@/lib/edge/types";
import type { SiteTrackingConfig } from "@/lib/site-settings";

/**
 * How long an isolate keeps a site's tracking settings. The collector and
 * `/script.js` read them on every request; the Cache API behind
 * `readSiteTrackingConfig` already serves them up to an hour old in other
 * colos, so a minute more here changes nothing anyone sees.
 */
export const SITE_TRACKING_CONFIG_MEMO_TTL_MS = 60 * 1000;
const SITE_TRACKING_CONFIG_MEMO_MAX_SITES = 1000;

interface MemoEntry {
  config: SiteTrackingConfig;
  expiresAt: number;
}

const memo = new Map<string, MemoEntry>();

/**
 * A site's tracking settings, from this isolate's memory while they are under
 * a minute old. Only found settings are kept, so a site added a moment ago is
 * read again on its next request.
 */
export async function readMemoizedSiteTrackingConfig(
  env: Env,
  siteId: string,
  now: number = Date.now(),
): Promise<SiteTrackingConfig | null> {
  const key = normalizeSiteSettingsKey(siteId);
  const hit = key ? memo.get(key) : undefined;
  if (hit && hit.expiresAt > now) return hit.config;

  const config = await readSiteTrackingConfig(env, siteId);
  if (!key) return config;
  memo.delete(key);
  if (config) {
    if (memo.size >= SITE_TRACKING_CONFIG_MEMO_MAX_SITES) {
      const oldest = memo.keys().next();
      if (!oldest.done) memo.delete(oldest.value);
    }
    memo.set(key, {
      config,
      expiresAt: now + SITE_TRACKING_CONFIG_MEMO_TTL_MS,
    });
  }
  return config;
}

/** Forgets every memoized site. Tests call it between cases. */
export function clearSiteTrackingConfigMemo(): void {
  memo.clear();
}
