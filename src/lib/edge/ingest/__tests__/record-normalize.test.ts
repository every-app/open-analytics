import { describe, expect, it } from "vitest";

import { normalizeIngestRecord } from "@/lib/edge/ingest/record-normalize";
import type {
  RecentVisitorSession,
  StoredOpenVisit,
} from "@/lib/edge/ingest/types";
import type {
  IngestEnvelopePayload,
  TrackerClientPayload,
} from "@/lib/edge/types";
import { deriveVisitorId } from "@/lib/edge/utils";
const receivedAt = 1_700_000_000_000;
function makeEnvelope(
  client: Record<string, unknown>,
  request?: Partial<IngestEnvelopePayload["request"]>,
): IngestEnvelopePayload {
  return {
    trace: {
      id: "trace-1",
      source: "test",
      acceptedAt: receivedAt,
    },
    request: {
      method: "POST",
      url: "https://collector.example/ingest",
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
        "cf-connecting-ip": "203.0.113.10",
      },
      cf: {
        country: "US",
        region: "California",
        regionCode: "CA",
        city: "San Francisco",
        continent: "NA",
        latitude: "bad",
        longitude: Number.POSITIVE_INFINITY,
        postalCode: "94105",
        metroCode: "807",
        timezone: "America/Los_Angeles",
        asOrganization: "Example ISP",
      },
      body: "",
      receivedAt,
      ...request,
    },
    client: {
      siteId: "site-1",
      timestamp: receivedAt - 1_000,
      startedAt: receivedAt - 2_000,
      ...client,
    } as TrackerClientPayload,
  };
}
function makeVisit(overrides: Partial<StoredOpenVisit> = {}): StoredOpenVisit {
  return {
    siteId: "site-1",
    visitId: "visit-1",
    visitorId: 101,
    sessionId: 201,
    startedAt: receivedAt - 5_000,
    lastActivityAt: receivedAt - 100,
    pathname: "/from-visit",
    queryString: "utm_source=visit",
    hashFragment: "#visit",
    hostname: "example.com",
    title: "Visit title",
    referrerUrl: "https://ref.example/start",
    referrerHost: "ref.example",
    utmSource: "visit",
    utmMedium: "",
    utmCampaign: "",
    utmTerm: "",
    utmContent: "",
    isEU: false,
    country: "US",
    region: "CA",
    regionCode: "CA",
    city: "San Francisco",
    continent: "NA",
    latitude: 37.7,
    longitude: -122.4,
    timezone: "America/Los_Angeles",
    browser: "Chrome",
    browserVersion: "120",
    os: "Windows",
    osVersion: "11",
    deviceType: "desktop",
    screenWidth: 1440,
    screenHeight: 900,
    language: "en-US",
    ...overrides,
  };
}
function makeRecentSession(
  overrides: Partial<RecentVisitorSession> = {},
): RecentVisitorSession {
  return {
    sessionId: 301,
    visitId: "visit-1",
    status: "open",
    routeMatch: 1,
    startedAt: receivedAt - 10_000,
    lastActivityAt: receivedAt - 5_000,
    referrerUrl: "",
    referrerHost: "",
    utmSource: "",
    utmMedium: "",
    utmCampaign: "",
    utmTerm: "",
    utmContent: "",
    ...overrides,
  };
}
function testSalt(day: string): string {
  return `salt-${day}`;
}
function saltOn(eventAtMs: number): string {
  return testSalt(new Date(eventAtMs).toISOString().slice(0, 10));
}
function makeContext(
  options: {
    visit?: StoredOpenVisit | null;
    recentSession?: RecentVisitorSession | null;
    inserted?: boolean;
  } = {},
) {
  const buffered: unknown[] = [];
  let alarmCount = 0;

  return {
    context: {
      visitorSalt: testSalt,
      getVisitContext: async () => options.visit ?? null,
      findRecentVisitorSession: () => options.recentSession ?? null,
      insertBufferedCustomEvent: (record: never) => {
        buffered.push(record);
        return options.inserted ?? true;
      },
      ensureAlarm: async () => {
        alarmCount += 1;
      },
    },
    buffered,
    get alarmCount() {
      return alarmCount;
    },
  };
}
describe("normalizeIngestRecord rejection reasons", () => {
  it("rejects records missing required site, visit, hostname, or event fields", async () => {
    const { context } = makeContext();

    await expect(
      normalizeIngestRecord(
        makeEnvelope({ siteId: "", kind: "pageview" }),
        context,
      ),
    ).resolves.toMatchObject({ record: null, reason: "missing_site_id" });
    await expect(
      normalizeIngestRecord(
        makeEnvelope({ kind: "pageview", visitId: "" }),
        context,
      ),
    ).resolves.toMatchObject({ record: null, reason: "missing_visit_id" });
    await expect(
      normalizeIngestRecord(
        makeEnvelope({ kind: "pageview", visitId: "visit-1", hostname: "" }),
        context,
      ),
    ).resolves.toMatchObject({ record: null, reason: "missing_hostname" });
    await expect(
      normalizeIngestRecord(
        makeEnvelope({
          kind: "custom_event",
          visitId: "visit-1",
          eventName: "",
        }),
        context,
      ),
    ).resolves.toMatchObject({ record: null, reason: "missing_event_name" });
    await expect(
      normalizeIngestRecord(makeEnvelope({ kind: "not_real" }), context),
    ).resolves.toMatchObject({
      record: null,
      reason: "unsupported_kind",
      detail: { kind: "not_real" },
    });
  });

  it("handles a missing client payload as a missing site id", async () => {
    const { context } = makeContext();
    const envelope = makeEnvelope({ kind: "pageview" });
    delete (envelope as { client?: unknown }).client;

    await expect(normalizeIngestRecord(envelope, context)).resolves.toEqual({
      record: null,
      reason: "missing_site_id",
    });
  });
});
describe("normalizeIngestRecord pageview records", () => {
  it("normalizes pageview URL, UTM, geo, viewport, and EU visitor fields", async () => {
    const { context } = makeContext();
    const envelope = makeEnvelope(
      {
        kind: "pageview",
        visitId: "visit-1",
        sessionId: "",
        hostname: "EXAMPLE.COM",
        pathname: "",
        query:
          "utm_source=newsletter&utm_medium=email&utm_campaign=launch&utm_term=term&utm_content=hero",
        utmSource: "newsletter",
        utmMedium: "email",
        utmCampaign: "launch",
        utmTerm: "term",
        utmContent: "hero",
        hash: "#section",
        title: "Hello",
        referrerUrl: "https://example.com/previous",
        screenWidth: "wide",
        screenHeight: Number.NaN,
        language: "en-US",
      },
      {
        cf: {
          isEUCountry: true,
          country: "DE",
          latitude: "bad",
          longitude: "also-bad",
        },
      },
    );
    const expectedVisitorId = await deriveVisitorId({
      salt: saltOn(receivedAt - 1_000),
      siteId: "site-1",
      ip: "203.0.113.10",
      ua: envelope.request.headers["user-agent"]!,
    });

    const result = await normalizeIngestRecord(envelope, context);

    expect(result.record).toMatchObject({
      kind: "pageview",
      traceId: "trace-1",
      siteId: "site-1",
      visitId: "visit-1",
      visitorId: expectedVisitorId,
      startedAt: receivedAt - 2_000,
      pathname: "/",
      hostname: "example.com",
      queryString:
        "utm_source=newsletter&utm_medium=email&utm_campaign=launch&utm_term=term&utm_content=hero",
      hashFragment: "#section",
      title: "Hello",
      referrerUrl: "",
      referrerHost: "",
      utmSource: "newsletter",
      utmMedium: "email",
      utmCampaign: "launch",
      utmTerm: "term",
      utmContent: "hero",
      screenWidth: null,
      screenHeight: null,
      language: "en-US",
      isEU: true,
      country: "DE",
      latitude: null,
      longitude: null,
    });
    if (result.record?.kind !== "pageview") {
      throw new Error("Expected a pageview record");
    }
    expect(Number.isSafeInteger(result.record.sessionId)).toBe(true);
    expect(result.record.previousVisitId).toBe("");
    expect(result.record.previousVisitStartedAt).toBeNull();
    expect(result.record.previousScrollDepth).toBeNull();
    expect(result.record.properties).toEqual({});
  });

  it("gives a pageview its normalized custom properties", async () => {
    const { context } = makeContext();

    const result = await normalizeIngestRecord(
      makeEnvelope({
        kind: "pageview",
        visitId: "visit-1",
        hostname: "example.com",
        props: { author: " Jane ", seats: 5, "": "x" },
      }),
      context,
    );

    expect(result.record).toMatchObject({
      kind: "pageview",
      properties: { author: "Jane" },
    });
  });

  it("stores the source's canonical host and keeps the full referrer URL", async () => {
    const { context } = makeContext();
    const pageview = (hostname: string, referrerUrl: string) =>
      normalizeIngestRecord(
        makeEnvelope({
          kind: "pageview",
          visitId: "visit-1",
          hostname,
          referrerUrl,
        }),
        context,
      );

    await expect(
      pageview("example.com", "https://www.google.co.uk/search?q=docs"),
    ).resolves.toMatchObject({
      record: {
        referrerUrl: "https://www.google.co.uk/search?q=docs",
        referrerHost: "google.com",
      },
    });
    await expect(
      pageview(
        "example.com",
        "android-app://com.google.android.googlequicksearchbox/",
      ),
    ).resolves.toMatchObject({
      record: {
        referrerUrl: "android-app://com.google.android.googlequicksearchbox/",
        referrerHost: "google.com",
      },
    });
    // The site's own pages are compared before the host is canonicalized.
    await expect(
      pageview("www.example.com", "https://www.example.com/previous"),
    ).resolves.toMatchObject({
      record: { referrerUrl: "", referrerHost: "" },
    });
  });

  it("rotates the visitor id with the UTC day the page view is filed under", async () => {
    const { context } = makeContext();
    const midnight = Date.UTC(2026, 10, 6);
    // Started a second before midnight, sent a second after.
    const envelope = makeEnvelope(
      {
        kind: "pageview",
        visitId: "visit-1",
        hostname: "example.com",
        timestamp: midnight + 1_000,
        startedAt: midnight - 1_000,
      },
      { receivedAt: midnight + 2_000 },
    );
    const visitorOn = async (eventAtMs: number) =>
      deriveVisitorId({
        salt: saltOn(eventAtMs),
        siteId: "site-1",
        ip: "203.0.113.10",
        ua: envelope.request.headers["user-agent"]!,
      });

    const result = await normalizeIngestRecord(envelope, context);

    expect(result.record).toMatchObject({
      startedAt: midnight - 1_000,
      visitorId: await visitorOn(midnight - 1_000),
    });
    expect(await visitorOn(midnight - 1_000)).not.toBe(
      await visitorOn(midnight + 1_000),
    );
  });

  it("gives the same browser a different visitor id on each site", async () => {
    const { context } = makeContext();
    const pageviewOn = (siteId: string) =>
      normalizeIngestRecord(
        makeEnvelope({
          kind: "pageview",
          siteId,
          visitId: "visit-1",
          hostname: "example.com",
        }),
        context,
      );

    const first = await pageviewOn("site-1");
    const second = await pageviewOn("site-2");

    if (
      first.record?.kind !== "pageview" ||
      second.record?.kind !== "pageview"
    ) {
      throw new Error("Expected pageview records");
    }
    expect(first.record.visitorId).not.toBe(second.record.visitorId);
  });

  it("ignores client visitor ids, parses cross-site referrers, and prefers client timezone", async () => {
    const { context } = makeContext();
    const expectedVisitorId = await deriveVisitorId({
      salt: saltOn(receivedAt - 1_000),
      siteId: "site-1",
      ip: "203.0.113.10",
      ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
    });

    const result = await normalizeIngestRecord(
      makeEnvelope(
        {
          kind: "pageview",
          visitId: "visit-1",
          visitorId: "visitor-1",
          previousVisitId: "previous-visit-1",
          hostname: "Blog.Example.COM",
          pathname: "/docs",
          query: "",
          referrerUrl: "https://search.example/results?q=docs",
          timezone: "Europe/Paris",
          screenWidth: 1440,
          screenHeight: "900",
          uaClientHints: {
            brands: [{ brand: "Chromium", version: "120" }],
            fullVersionList: [{ brand: "Chromium", version: "120.0.0.0" }],
            mobile: false,
            platform: "Windows",
            platformVersion: "15.0.0",
            formFactors: ["Desktop"],
          },
        },
        {
          cf: {
            isEUCountry: false,
            country: "FR",
            region: "Ile-de-France",
            regionCode: "IDF",
            city: "Paris",
            continent: "EU",
            latitude: "48.8566",
            longitude: "2.3522",
            postalCode: "75001",
            metroCode: 0,
            timezone: "Europe/London",
            asOrganization: "Transit ISP",
          },
        },
      ),
      context,
    );

    expect(result.record).toMatchObject({
      kind: "pageview",
      visitorId: expectedVisitorId,
      previousVisitId: "",
      previousVisitStartedAt: null,
      pathname: "/docs",
      hostname: "blog.example.com",
      referrerUrl: "https://search.example/results?q=docs",
      referrerHost: "search.example",
      utmSource: "",
      utmMedium: "",
      utmCampaign: "",
      utmTerm: "",
      utmContent: "",
      isEU: false,
      country: "FR",
      region: "Ile-de-France",
      regionCode: "IDF",
      city: "Paris",
      continent: "EU",
      latitude: 48.9,
      longitude: 2.4,
      timezone: "Europe/Paris",
      screenWidth: 1440,
      screenHeight: 900,
      browser: "Chromium",
      os: "Windows",
    });
    if (result.record?.kind !== "pageview") {
      throw new Error("Expected a pageview record");
    }
    expect(Number.isSafeInteger(result.record.sessionId)).toBe(true);
  });

  it("keeps a city-level location and no raw user agent, postal or metro code or network organization", async () => {
    const { context } = makeContext();
    const pageview = (latitude: unknown, longitude: unknown) =>
      normalizeIngestRecord(
        makeEnvelope(
          { kind: "pageview", visitId: "visit-1", hostname: "example.com" },
          {
            cf: {
              country: "US",
              city: "New York",
              latitude,
              longitude,
              postalCode: "10001",
              metroCode: "501",
              asOrganization: "Example ISP",
            },
          },
        ),
        context,
      );

    const result = await pageview("40.71427", "-73.95");
    if (result.record?.kind !== "pageview") {
      throw new Error("Expected a pageview record");
    }
    expect(result.record).toMatchObject({
      latitude: 40.7,
      longitude: -74,
      browser: "Chrome",
      os: "Windows",
      deviceType: "desktop",
    });
    for (const key of [
      "uaRaw",
      "postalCode",
      "metroCode",
      "asOrganization",
      "organization",
    ]) {
      expect(result.record).not.toHaveProperty(key);
    }
    expect(JSON.stringify(result.record)).not.toMatch(
      /Mozilla|10001|501|Example ISP/,
    );

    // Rounded half away from zero, as SQLite's ROUND rounds migrated rows.
    await expect(pageview(-33.25, 151.25)).resolves.toMatchObject({
      record: { latitude: -33.3, longitude: 151.3 },
    });
    await expect(pageview(null, undefined)).resolves.toMatchObject({
      record: { latitude: null, longitude: null },
    });
  });

  it("reuses a recent server-side visitor session", async () => {
    const { context } = makeContext({ recentSession: makeRecentSession() });

    await expect(
      normalizeIngestRecord(
        makeEnvelope({
          kind: "pageview",
          visitId: "visit-2",
          previousVisitId: "visit-1",
          navigation: "route",
          previousScrollDepth: 42,
          referrerUrl: "https://example.com/previous",
          hostname: "example.com",
        }),
        context,
      ),
    ).resolves.toMatchObject({
      record: {
        kind: "pageview",
        sessionId: 301,
        previousVisitId: "visit-1",
        previousVisitStartedAt: receivedAt - 10_000,
        previousScrollDepth: 42,
      },
    });
  });

  it("gives a pageview that continues a session the session's referrer and UTM tags", async () => {
    const { context } = makeContext({
      recentSession: makeRecentSession({
        referrerUrl: "https://news.example/story",
        referrerHost: "news.example",
        utmSource: "newsletter",
        utmMedium: "email",
        utmCampaign: "launch",
      }),
    });

    const result = await normalizeIngestRecord(
      makeEnvelope({
        kind: "pageview",
        visitId: "visit-2",
        navigation: "route",
        referrerUrl: "https://example.com/previous",
        hostname: "example.com",
        utmSource: "twitter",
      }),
      context,
    );

    expect(result.record).toMatchObject({
      kind: "pageview",
      sessionId: 301,
      referrerUrl: "https://news.example/story",
      referrerHost: "news.example",
      utmSource: "newsletter",
      utmMedium: "email",
      utmCampaign: "launch",
      utmTerm: "",
      utmContent: "",
    });
  });

  it("gives a pageview that starts a session its own referrer and the payload's UTM tags", async () => {
    const { context } = makeContext();

    const result = await normalizeIngestRecord(
      makeEnvelope({
        kind: "pageview",
        visitId: "visit-1",
        hostname: "example.com",
        query: "utm_source=query&utm_medium=query",
        referrerUrl: "https://search.example/results",
        utmSource: "payload",
        utmCampaign: "launch",
      }),
      context,
    );

    expect(result.record).toMatchObject({
      kind: "pageview",
      referrerUrl: "https://search.example/results",
      referrerHost: "search.example",
      utmSource: "payload",
      utmMedium: "",
      utmCampaign: "launch",
      utmTerm: "",
      utmContent: "",
    });
  });

  it("derives visitor ids from the forwarded IP and clamps long payload fields", async () => {
    const { context } = makeContext();
    const long = "x".repeat(3000);
    const longUtm = "u".repeat(300);
    const envelope = makeEnvelope(
      {
        kind: "pageview",
        siteId: "s".repeat(140),
        visitId: "v".repeat(160),
        previousVisitId: "previous-visit-1",
        hostname: `${"h".repeat(260)}.EXAMPLE.COM`,
        pathname: long,
        query: `pad=${long}`,
        utmSource: longUtm,
        utmMedium: longUtm,
        hash: long,
        title: long,
        referrerUrl: "not a url",
        language: long,
      },
      {
        headers: {
          "user-agent": "TestAgent/1.0",
          "x-forwarded-for": "198.51.100.42",
        },
        cf: null,
        receivedAt: receivedAt + 0.8,
      },
    );
    const expectedVisitorId = await deriveVisitorId({
      salt: saltOn(receivedAt - 1_000),
      siteId: "s".repeat(120),
      ip: "198.51.100.42",
      ua: "TestAgent/1.0",
    });

    const result = await normalizeIngestRecord(envelope, context);

    expect(result.record).toMatchObject({
      kind: "pageview",
      receivedAt,
      siteId: "s".repeat(120),
      visitId: "v".repeat(128),
      visitorId: expectedVisitorId,
      previousVisitId: "",
      previousVisitStartedAt: null,
      referrerUrl: "not a url",
      referrerHost: "",
      utmSource: longUtm.slice(0, 255),
      utmMedium: longUtm.slice(0, 255),
      country: "",
      region: "",
      timezone: "",
    });
    if (result.record?.kind !== "pageview") {
      throw new Error("Expected a pageview record");
    }
    expect(result.record.pathname).toHaveLength(2048);
    expect(Number.isSafeInteger(result.record.sessionId)).toBe(true);
    expect(result.record.queryString).toHaveLength(2048);
    expect(result.record.hashFragment).toHaveLength(1024);
    expect(result.record.title).toHaveLength(1024);
    expect(result.record.hostname).toHaveLength(255);
    expect(result.record.language).toHaveLength(120);
  });

  it("clamps stale, future, and out-of-order pageview timestamps to trusted bounds", async () => {
    const { context } = makeContext();

    const staleResult = await normalizeIngestRecord(
      makeEnvelope({
        kind: "pageview",
        visitId: "visit-1",
        hostname: "example.com",
        timestamp: receivedAt - 31_000,
        startedAt: receivedAt + 10_000,
      }),
      context,
    );
    const futureResult = await normalizeIngestRecord(
      makeEnvelope({
        kind: "pageview",
        visitId: "visit-1",
        hostname: "example.com",
        timestamp: receivedAt + 10_000,
        startedAt: receivedAt - 5_000,
      }),
      context,
    );
    const startedAfterEventResult = await normalizeIngestRecord(
      makeEnvelope({
        kind: "pageview",
        visitId: "visit-1",
        hostname: "example.com",
        timestamp: receivedAt - 2_000,
        startedAt: receivedAt - 1_000,
      }),
      context,
    );

    expect(staleResult.record).toMatchObject({
      kind: "pageview",
      startedAt: receivedAt,
    });
    expect(futureResult.record).toMatchObject({
      kind: "pageview",
      startedAt: receivedAt - 5_000,
    });
    expect(startedAfterEventResult.record).toMatchObject({
      kind: "pageview",
      startedAt: receivedAt - 2_000,
    });
  });
});
describe("normalizeIngestRecord leave and visibility records", () => {
  it("rejects leave and visibility records missing visit ids", async () => {
    const { context } = makeContext();

    await expect(
      normalizeIngestRecord(makeEnvelope({ kind: "leave" }), context),
    ).resolves.toMatchObject({ record: null, reason: "missing_visit_id" });
    await expect(
      normalizeIngestRecord(
        makeEnvelope({ kind: "visibility", visibilityState: "hidden" }),
        context,
      ),
    ).resolves.toMatchObject({ record: null, reason: "missing_visit_id" });
  });

  it("normalizes leave records", async () => {
    const { context } = makeContext();

    const result = await normalizeIngestRecord(
      makeEnvelope({ kind: "leave", visitId: "visit-1", scrollDepth: 74.6 }),
      context,
    );

    expect(result.record).toEqual({
      kind: "leave",
      traceId: "trace-1",
      siteId: "site-1",
      visitId: "visit-1",
      receivedAt,
      leaveAt: receivedAt - 1_000,
      exitReason: "pagehide",
      scrollDepth: 75,
    });
  });

  it("keeps scroll depths whole percents from 0 to 100 and drops unusable ones", async () => {
    const { context } = makeContext();
    const depthOf = async (scrollDepth: unknown) => {
      const result = await normalizeIngestRecord(
        makeEnvelope({ kind: "leave", visitId: "visit-1", scrollDepth }),
        context,
      );
      return result.record?.kind === "leave" ? result.record.scrollDepth : -1;
    };

    expect(await depthOf(140)).toBe(100);
    expect(await depthOf(-3)).toBe(0);
    expect(await depthOf(0)).toBe(0);
    expect(await depthOf(undefined)).toBeNull();
    expect(await depthOf(Number.NaN)).toBeNull();
    expect(await depthOf(Number.POSITIVE_INFINITY)).toBeNull();
    expect(await depthOf("deep")).toBeNull();
  });

  it("normalizes visibility records", async () => {
    const { context } = makeContext();

    await expect(
      normalizeIngestRecord(
        makeEnvelope({
          kind: "visibility",
          visitId: "visit-1",
          visibilityState: "hidden",
          scrollDepth: 30,
        }),
        context,
      ),
    ).resolves.toEqual({
      record: {
        kind: "visibility",
        traceId: "trace-1",
        siteId: "site-1",
        visitId: "visit-1",
        visibilityState: "hidden",
        receivedAt,
        eventAt: receivedAt - 1_000,
        scrollDepth: 30,
      },
    });

    await expect(
      normalizeIngestRecord(
        makeEnvelope({
          kind: "visibility",
          visitId: "visit-1",
          visibilityState: "minimized",
        }),
        context,
      ),
    ).resolves.toMatchObject({
      record: null,
      reason: "invalid_visibility_state",
    });
  });

  it("reads no visitor salt for anything but a page view", async () => {
    const { context } = makeContext({ visit: makeVisit() });
    const salts: string[] = [];
    const counting = {
      ...context,
      visitorSalt: (day: string) => {
        salts.push(day);
        return testSalt(day);
      },
    };

    for (const client of [
      { kind: "leave", visitId: "visit-1" },
      { kind: "visibility", visitId: "visit-1", visibilityState: "hidden" },
      { kind: "custom_event", visitId: "visit-1", eventName: "Signup" },
    ]) {
      const { record } = await normalizeIngestRecord(
        makeEnvelope(client),
        counting,
      );
      expect(record?.kind).toBe(client.kind);
    }
    expect(salts).toEqual([]);

    await normalizeIngestRecord(
      makeEnvelope({
        kind: "pageview",
        visitId: "visit-2",
        hostname: "example.com",
      }),
      counting,
    );
    expect(salts).toHaveLength(1);
  });
});
describe("normalizeIngestRecord custom event records", () => {
  it("rejects custom events missing visit ids", async () => {
    const { context } = makeContext();

    await expect(
      normalizeIngestRecord(
        makeEnvelope({
          kind: "custom_event",
          eventName: "signup",
          eventData: {},
        }),
        context,
      ),
    ).resolves.toMatchObject({ record: null, reason: "missing_visit_id" });
  });

  it("keeps a custom event's flat properties, as Plausible does, and drops nested ones", async () => {
    const { context } = makeContext({ visit: makeVisit() });

    for (const [eventData, properties] of [
      [undefined, {}],
      [[], {}],
      ["plan=pro", {}],
      [
        {
          plan: " pro ",
          seats: 3,
          trial: false,
          team: { size: 4 },
          tags: ["new"],
          coupon: null,
        },
        { plan: "pro", seats: "3", trial: "false" },
      ],
    ] as const) {
      const result = await normalizeIngestRecord(
        makeEnvelope({
          kind: "custom_event",
          visitId: "visit-1",
          eventName: "signup",
          eventData,
        }),
        context,
      );
      expect(result.record).toMatchObject({ kind: "custom_event", properties });
    }
  });

  it("reports duplicate buffered custom events without scheduling an alarm", async () => {
    const state = makeContext({ inserted: false });

    const result = await normalizeIngestRecord(
      makeEnvelope({
        kind: "custom_event",
        visitId: "visit-1",
        eventId: "event-1",
        sequence: 1,
        eventName: "signup",
        eventData: { plan: "pro" },
      }),
      state.context,
    );

    expect(result).toMatchObject({
      record: null,
      reason: "waiting_for_visit",
      detail: {
        eventId: "event-1",
        eventName: "signup",
        buffered: false,
      },
    });
    expect(state.alarmCount).toBe(0);
    expect(state.buffered).toEqual([
      {
        eventId: "event-1",
        siteId: "site-1",
        visitId: "visit-1",
        occurredAt: receivedAt - 1_000,
        receivedAt,
        sequence: 0,
        eventName: "signup",
        propertiesJson: '{"plan":"pro"}',
        revenueAmount: null,
        revenueCurrency: null,
      },
    ]);
  });

  it("buffers valid custom events until the visit is available", async () => {
    const state = makeContext({ inserted: true });

    const result = await normalizeIngestRecord(
      makeEnvelope({
        kind: "custom_event",
        visitId: "visit-1",
        eventId: "event-1",
        sequence: -5,
        eventName: "signup",
        eventData: { plan: "pro", nested: { ok: true } },
        revenue: { amount: 15.99, currency: "usd" },
      }),
      state.context,
    );

    expect(result).toMatchObject({
      record: null,
      reason: "waiting_for_visit",
      detail: {
        eventId: "event-1",
        eventName: "signup",
        buffered: true,
      },
    });
    expect(state.alarmCount).toBe(0);
    expect(state.buffered).toEqual([
      {
        eventId: "event-1",
        siteId: "site-1",
        visitId: "visit-1",
        occurredAt: receivedAt - 1_000,
        receivedAt,
        sequence: 0,
        eventName: "signup",
        propertiesJson: '{"plan":"pro"}',
        revenueAmount: 15.99,
        revenueCurrency: "USD",
      },
    ]);
  });

  it("maps custom events from stored visit context", async () => {
    const { context } = makeContext({ visit: makeVisit() });

    const result = await normalizeIngestRecord(
      makeEnvelope({
        kind: "custom_event",
        visitId: "visit-1",
        eventId: "event-1",
        sequence: 2.9,
        eventName: "signup",
        eventData: { amount: 12, tags: ["new"] },
        revenue: { amount: "9.50", currency: "EUR" },
      }),
      context,
    );

    expect(result.record).toMatchObject({
      kind: "custom_event",
      eventId: "event-1",
      sequence: 0,
      eventAt: receivedAt - 1_000,
      eventName: "signup",
      properties: { amount: "12" },
      revenueAmount: 9.5,
      revenueCurrency: "EUR",
      siteId: "site-1",
      visitId: "visit-1",
      visitorId: 101,
      sessionId: 201,
      pathname: "/from-visit",
      hostname: "example.com",
    });
  });

  it("carries the stored visit's UTM tags and generates missing event ids", async () => {
    const { context } = makeContext({
      visit: makeVisit({
        utmMedium: "email",
        utmCampaign: "launch",
      }),
    });

    const result = await normalizeIngestRecord(
      makeEnvelope({
        kind: "custom_event",
        visitId: "visit-1",
        eventId: "",
        sequence: Number.NaN,
        eventName: "purchase",
        eventData: { amount: 20 },
        // An invalid revenue is dropped; the event is kept.
        revenue: { amount: "twenty", currency: "USD" },
      }),
      context,
    );

    expect(result.record).toMatchObject({
      kind: "custom_event",
      sequence: 0,
      eventName: "purchase",
      properties: { amount: "20" },
      revenueAmount: null,
      revenueCurrency: null,
      utmSource: "visit",
      utmMedium: "email",
      utmCampaign: "launch",
    });
    if (result.record?.kind !== "custom_event") {
      throw new Error("Expected a custom event record");
    }
    expect(result.record.eventId).toEqual(expect.any(String));
    expect(result.record.eventId).not.toBe("");
  });
});
