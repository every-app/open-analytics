import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as SiteSettingsStoreModule from "@/lib/edge/sites/settings-store";
import { readSiteTrackingConfig } from "@/lib/edge/sites/settings-store";
import {
  clearSiteTrackingConfigMemo,
  readMemoizedSiteTrackingConfig,
  SITE_TRACKING_CONFIG_MEMO_TTL_MS,
} from "@/lib/edge/sites/tracking-config-memo";
import type { Env } from "@/lib/edge/types";
import { normalizeSiteTrackingConfig } from "@/lib/site-settings";

vi.mock("@/lib/edge/sites/settings-store", async () => {
  const actual = await vi.importActual<typeof SiteSettingsStoreModule>(
    "@/lib/edge/sites/settings-store",
  );
  return { ...actual, readSiteTrackingConfig: vi.fn() };
});

const readMock = vi.mocked(readSiteTrackingConfig);
const env = {} as Env;
const config = normalizeSiteTrackingConfig({
  siteId: "site-1",
  siteDomain: "example.com",
});

describe("site tracking config memo", () => {
  beforeEach(() => {
    clearSiteTrackingConfigMemo();
    readMock.mockReset();
  });

  it("reads a site once a minute per isolate", async () => {
    readMock.mockResolvedValue(config);

    await expect(
      readMemoizedSiteTrackingConfig(env, "site-1", 0),
    ).resolves.toBe(config);
    await expect(
      readMemoizedSiteTrackingConfig(
        env,
        "site-1",
        SITE_TRACKING_CONFIG_MEMO_TTL_MS - 1,
      ),
    ).resolves.toBe(config);
    expect(readMock).toHaveBeenCalledTimes(1);
    expect(readMock).toHaveBeenCalledWith(env, "site-1");

    await readMemoizedSiteTrackingConfig(
      env,
      "site-1",
      SITE_TRACKING_CONFIG_MEMO_TTL_MS,
    );
    expect(readMock).toHaveBeenCalledTimes(2);
  });

  it("reads a missing site again, and leaves failures to the caller", async () => {
    readMock.mockResolvedValueOnce(null).mockResolvedValueOnce(config);

    await expect(
      readMemoizedSiteTrackingConfig(env, "site-1", 0),
    ).resolves.toBe(null);
    await expect(
      readMemoizedSiteTrackingConfig(env, "site-1", 1),
    ).resolves.toBe(config);

    readMock.mockRejectedValueOnce(new Error("KV down"));
    await expect(
      readMemoizedSiteTrackingConfig(env, "site-2", 2),
    ).rejects.toThrow("KV down");
  });

  it("passes an invalid site id through without keeping it", async () => {
    readMock.mockResolvedValue(null);

    await expect(readMemoizedSiteTrackingConfig(env, "", 0)).resolves.toBe(
      null,
    );
    await readMemoizedSiteTrackingConfig(env, "", 1);
    expect(readMock).toHaveBeenCalledTimes(2);
  });
});
