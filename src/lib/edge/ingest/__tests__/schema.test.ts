import { DatabaseSync } from "node:sqlite";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  INGEST_SCHEMA_VERSION,
  initializeIngestSqlSchema,
} from "@/lib/edge/ingest/schema";
import type { SqlBinding } from "@/lib/edge/ingest/sql";

const NOW = Date.UTC(2026, 4, 25, 12, 0, 0);

type SqlRow = Record<string, unknown>;

class SqliteSqlStorage {
  readonly db = new DatabaseSync(":memory:");
  readonly updateCalls: Array<{ query: string; changes: number }> = [];

  exec(
    query: string,
    ...bindings: SqlBinding[]
  ): {
    rowsWritten: number;
    toArray(): unknown[];
  } {
    const statement = this.db.prepare(query);
    const normalized = query.trim().toUpperCase();
    if (
      normalized.startsWith("SELECT") ||
      normalized.startsWith("PRAGMA") ||
      normalized.startsWith("WITH") ||
      normalized.startsWith("EXPLAIN")
    ) {
      return {
        rowsWritten: 0,
        toArray: () =>
          statement.all(...bindings).map((row) => ({ ...row }) as SqlRow),
      };
    }

    const changes = Number(statement.run(...bindings).changes ?? 0);
    if (/^UPDATE\s+buffered_/i.test(query.trim())) {
      this.updateCalls.push({ query, changes });
    }
    return { rowsWritten: changes, toArray: () => [] };
  }

  close(): void {
    this.db.close();
  }
}

const CURRENT_BUFFER_INDEXES = [
  "idx_buffered_custom_events_dirty",
  "idx_buffered_custom_events_occurred",
  "idx_buffered_visits_session_started",
  "idx_buffered_visits_visitor",
];

/** The page view indexes a Worker from before schema version 1 creates. */
const VERSION_0_BUFFERED_VISIT_INDEXES_SQL = `
  CREATE INDEX IF NOT EXISTS idx_buffered_visits_dirty
    ON buffered_visits(dirty, flush_attempts, started_at);
  CREATE INDEX IF NOT EXISTS idx_buffered_visits_status_activity
    ON buffered_visits(status, last_activity_at);
  CREATE INDEX IF NOT EXISTS idx_buffered_visits_status_hidden_at
    ON buffered_visits(status, hidden_at);
  CREATE INDEX IF NOT EXISTS idx_buffered_visits_site_session_status_started
    ON buffered_visits(site_id, session_id, status, started_at);
  CREATE INDEX IF NOT EXISTS idx_buffered_visits_site_visitor_status
    ON buffered_visits(site_id, visitor_id, status);
`;

function rows<T extends SqlRow = SqlRow>(
  sql: SqliteSqlStorage,
  query: string,
  ...bindings: SqlBinding[]
): T[] {
  return sql.exec(query, ...bindings).toArray() as T[];
}

/**
 * A buffer as the per-row deadline version left it: each row's flush and
 * lifecycle deadline, their indexes, the web vitals columns, per-session
 * page counts and the deadline bookkeeping.
 */
function createPerRowDeadlineSchema(sql: SqliteSqlStorage): void {
  sql.db.exec(`
    CREATE TABLE buffered_visits (
      visit_id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      visitor_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      status TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      last_activity_at INTEGER NOT NULL,
      hidden_at INTEGER,
      hidden_ms INTEGER NOT NULL DEFAULT 0,
      ended_at INTEGER,
      finalized_at INTEGER,
      duration_ms INTEGER,
      scroll_depth INTEGER,
      duration_source TEXT,
      exit_reason TEXT,
      pathname TEXT NOT NULL,
      hostname TEXT NOT NULL,
      referrer_host TEXT NOT NULL DEFAULT '',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      latitude REAL,
      longitude REAL,
      perf_ttfb_ms REAL,
      perf_fcp_ms REAL,
      perf_lcp_ms REAL,
      perf_cls REAL,
      perf_inp_ms REAL,
      properties_json TEXT,
      dirty INTEGER NOT NULL DEFAULT 1,
      flush_attempts INTEGER NOT NULL DEFAULT 0,
      last_flush_error TEXT,
      next_due_at INTEGER,
      flush_due_at INTEGER,
      buffer_revision INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX idx_buffered_visits_next_due
      ON buffered_visits(next_due_at, visit_id);
    CREATE INDEX idx_buffered_visits_dirty_flush_due
      ON buffered_visits(dirty, flush_due_at, flush_attempts);
    CREATE TABLE buffered_custom_events (
      event_id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL,
      visit_id TEXT NOT NULL,
      occurred_at INTEGER NOT NULL,
      received_at INTEGER NOT NULL,
      sequence INTEGER NOT NULL DEFAULT 0,
      event_name TEXT NOT NULL,
      event_data_json TEXT NOT NULL DEFAULT '{}',
      revenue_amount REAL,
      revenue_currency TEXT,
      dirty INTEGER NOT NULL DEFAULT 1,
      flush_attempts INTEGER NOT NULL DEFAULT 0,
      last_flush_error TEXT,
      next_due_at INTEGER,
      flush_due_at INTEGER,
      buffer_revision INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX idx_buffered_custom_events_next_due
      ON buffered_custom_events(next_due_at, event_id);
    CREATE INDEX idx_buffered_custom_events_dirty_flush_due
      ON buffered_custom_events(dirty, flush_due_at, created_at, flush_attempts);
    CREATE TABLE analytics_sessions (
      site_id TEXT NOT NULL,
      session_id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      last_activity_at INTEGER NOT NULL,
      page_count INTEGER NOT NULL,
      entry_path TEXT NOT NULL,
      last_path TEXT NOT NULL,
      last_visit_id TEXT NOT NULL,
      next_due_at INTEGER NOT NULL
    );
    CREATE INDEX idx_analytics_sessions_next_due
      ON analytics_sessions(next_due_at, session_id);
    CREATE TABLE ingest_schema_metadata (
      metadata_key TEXT PRIMARY KEY,
      version INTEGER NOT NULL,
      metadata_value INTEGER
    );
    INSERT INTO ingest_schema_metadata VALUES
      ('buffered_visits_cleanup_due_at', 1, ${NOW});
    INSERT INTO buffered_visits (
      visit_id, site_id, visitor_id, session_id, status, started_at,
      last_activity_at, pathname, hostname, referrer_host, utm_source,
      utm_medium, perf_ttfb_ms, dirty, flush_attempts, next_due_at,
      flush_due_at, created_at, updated_at
    ) VALUES
      ('dirty-complete', 'site-1', '7fce38c63fcf1dbb90f809bb4ecdb1458fed45780d367f3ab4032f3c73e5f86b', '84097828fc31a8c8d29210df48901a85de7fd013f686b17be77d1be29cb7a98b', 'complete',
        ${NOW - 2_000}, ${NOW - 1_000}, '/complete', 'example.com',
        'www.google.com', '', '', 120, 1, 2, ${NOW + 240_000},
        ${NOW + 240_000}, ${NOW}, ${NOW}),
      ('clean-open', 'site-1', 'c5bea83e1b8ecb5e422fd3272bbd1480c9cd4cce216d010c3daac036c1e6e8a5', '5d9061408048c12d053925aed45333a142997f26a2cd1e0c4a87678c53a1e3ae', 'open',
        ${NOW - 2_000}, ${NOW - 1_000}, '/open', 'example.com', '',
        'newsletter', 'email', NULL, 0, 0, ${NOW + 1_000}, NULL, ${NOW},
        ${NOW});
    INSERT INTO buffered_custom_events (
      event_id, site_id, visit_id, occurred_at, received_at, event_name,
      dirty, next_due_at, flush_due_at, created_at
    ) VALUES
      ('dirty-event', 'site-1', 'dirty-complete', ${NOW - 1_000}, ${NOW},
        'Dirty', 1, ${NOW + 60_000}, ${NOW + 60_000}, ${NOW});
  `);
}

/**
 * A buffer as the last Worker before schema version 1 left it: today's
 * columns in a rowid table, its five page view indexes and no version.
 */
function createVersion0Buffer(sql: SqliteSqlStorage): void {
  const current = new SqliteSqlStorage();
  initializeIngestSqlSchema(current);
  const tables = rows<{ name: string; sql: string }>(
    current,
    "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name LIKE 'buffered_%'",
  );
  current.close();
  for (const table of tables) {
    sql.db.exec(table.sql.replace(/\s*WITHOUT ROWID\s*$/i, ""));
  }
  sql.db.exec(VERSION_0_BUFFERED_VISIT_INDEXES_SQL);
  sql.db.exec(`
    INSERT INTO buffered_visits (
      visit_id, site_id, visitor_id, session_id, status, started_at,
      last_activity_at, hidden_at, pathname, hostname, channel, dirty,
      flush_attempts, last_flush_error, duration_ms, created_at, updated_at
    ) VALUES
      ('open-dirty', 'site-1', 11, 21, 'open', ${NOW - 5_000}, ${NOW - 1_000},
        NULL, '/pricing', 'example.com', 'direct', 1, 0, NULL, NULL,
        ${NOW - 5_000}, ${NOW - 1_000}),
      ('hidden-clean', 'site-1', 12, 22, 'open', ${NOW - 9_000},
        ${NOW - 4_000}, ${NOW - 4_000}, '/', 'example.com', 'organic_search',
        0, 0, NULL, NULL, ${NOW - 9_000}, ${NOW - 4_000}),
      ('complete-failing', 'site-1', 11, 21, 'complete', ${NOW - 60_000},
        ${NOW - 30_000}, NULL, '/blog', 'example.com', 'direct', 1, 3,
        'D1 busy', 30000, ${NOW - 60_000}, ${NOW - 30_000});
  `);
}

function isWithoutRowid(sql: SqliteSqlStorage, table: string): boolean {
  return rows<{ name: string; wr: number }>(sql, "PRAGMA table_list").some(
    (row) => row.name === table && row.wr === 1,
  );
}

function indexNames(sql: SqliteSqlStorage): string[] {
  return rows<{ name: string }>(
    sql,
    "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_buffered%' ORDER BY name",
  ).map((index) => index.name);
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("initializeIngestSqlSchema", () => {
  it("upgrades a buffer kept under per-row deadlines and keeps its dirty rows", () => {
    const sql = new SqliteSqlStorage();
    createPerRowDeadlineSchema(sql);
    const columnsOf = (table: string) =>
      rows<{ name: string }>(sql, `PRAGMA table_info(${table})`).map(
        (column) => column.name,
      );

    initializeIngestSqlSchema(sql);
    initializeIngestSqlSchema(sql);

    for (const column of [
      "next_due_at",
      "flush_due_at",
      "perf_ttfb_ms",
      "perf_fcp_ms",
      "perf_lcp_ms",
      "perf_cls",
      "perf_inp_ms",
    ]) {
      expect(columnsOf("buffered_visits")).not.toContain(column);
    }
    for (const column of ["next_due_at", "flush_due_at", "buffer_revision"]) {
      expect(columnsOf("buffered_custom_events")).not.toContain(column);
    }
    expect(
      rows(
        sql,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('analytics_sessions', 'ingest_schema_metadata')",
      ),
    ).toEqual([]);
    expect(
      rows<{ name: string }>(
        sql,
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_buffered%' ORDER BY name",
      ).map((index) => index.name),
    ).toEqual(CURRENT_BUFFER_INDEXES);
    // The rows waiting for D1 still wait for it, their failures counted.
    // Each takes its channel and waits for D1 again, as the previous Worker
    // may have written it there without one.
    expect(
      rows(
        sql,
        "SELECT visit_id, channel, dirty, flush_attempts FROM buffered_visits ORDER BY visit_id",
      ),
    ).toEqual([
      { visit_id: "clean-open", channel: "email", dirty: 1, flush_attempts: 0 },
      {
        visit_id: "dirty-complete",
        channel: "organic_search",
        dirty: 1,
        flush_attempts: 2,
      },
    ]);
    expect(
      rows(sql, "SELECT event_id, dirty FROM buffered_custom_events"),
    ).toEqual([{ event_id: "dirty-event", dirty: 1 }]);
    sql.close();
  });

  it("moves a version 0 buffer's page views to a table without rowids, every row as it was", () => {
    const sql = new SqliteSqlStorage();
    createVersion0Buffer(sql);
    const before = rows(sql, "SELECT * FROM buffered_visits ORDER BY visit_id");
    expect(before).toHaveLength(3);
    expect(isWithoutRowid(sql, "buffered_visits")).toBe(false);
    const transaction = vi.fn((migrate: () => void) => migrate());

    initializeIngestSqlSchema(sql, transaction);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(isWithoutRowid(sql, "buffered_visits")).toBe(true);
    // Dirty or not, failing or not, open or hidden: each row comes across
    // unchanged, so the alarm writes and deletes exactly what it would have.
    expect(
      rows(sql, "SELECT * FROM buffered_visits ORDER BY visit_id"),
    ).toEqual(before);
    expect(indexNames(sql)).toEqual(CURRENT_BUFFER_INDEXES);
    expect(rows(sql, "SELECT version FROM ingest_schema_version")).toEqual([
      { version: INGEST_SCHEMA_VERSION },
    ]);
    sql.close();
  });

  it("skips the migrations on a buffer at the current version", () => {
    const sql = new SqliteSqlStorage();
    createVersion0Buffer(sql);
    initializeIngestSqlSchema(sql);
    const transaction = vi.fn((migrate: () => void) => migrate());
    const exec = vi.spyOn(sql, "exec");

    initializeIngestSqlSchema(sql, transaction);

    expect(transaction).not.toHaveBeenCalled();
    expect(exec.mock.calls.map(([query]) => query.trim())).toEqual([
      expect.stringMatching(/^SELECT name FROM sqlite_master/),
      "SELECT version FROM ingest_schema_version",
    ]);
    sql.close();
  });

  it("migrates again after an older Worker ran on the buffer", () => {
    const sql = new SqliteSqlStorage();
    createVersion0Buffer(sql);
    initializeIngestSqlSchema(sql);
    // A rollback: the previous Worker creates its indexes again, on the
    // table without rowids, and leaves the version table as it found it.
    sql.db.exec(VERSION_0_BUFFERED_VISIT_INDEXES_SQL);
    const before = rows(sql, "SELECT * FROM buffered_visits ORDER BY visit_id");
    const transaction = vi.fn((migrate: () => void) => migrate());

    initializeIngestSqlSchema(sql, transaction);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(indexNames(sql)).toEqual(CURRENT_BUFFER_INDEXES);
    expect(isWithoutRowid(sql, "buffered_visits")).toBe(true);
    expect(
      rows(sql, "SELECT * FROM buffered_visits ORDER BY visit_id"),
    ).toEqual(before);
    sql.close();
  });

  it("leaves a version 0 buffer as it was when its migration fails", () => {
    const sql = new SqliteSqlStorage();
    createVersion0Buffer(sql);
    const before = rows(sql, "SELECT * FROM buffered_visits ORDER BY visit_id");
    // A transaction as Durable Object storage runs one: a throw rolls back
    // every statement before it.
    const transaction = (migrate: () => void) => {
      sql.db.exec("SAVEPOINT migrate");
      try {
        migrate();
        throw new Error("interrupted");
      } catch (error) {
        sql.db.exec("ROLLBACK TO migrate");
        sql.db.exec("RELEASE migrate");
        throw error;
      }
    };

    expect(() => initializeIngestSqlSchema(sql, transaction)).toThrow(
      "interrupted",
    );

    expect(isWithoutRowid(sql, "buffered_visits")).toBe(false);
    expect(
      rows(sql, "SELECT * FROM buffered_visits ORDER BY visit_id"),
    ).toEqual(before);
    expect(indexNames(sql)).toContain("idx_buffered_visits_dirty");
    initializeIngestSqlSchema(sql);
    expect(isWithoutRowid(sql, "buffered_visits")).toBe(true);
    expect(
      rows(sql, "SELECT * FROM buffered_visits ORDER BY visit_id"),
    ).toEqual(before);
    sql.close();
  });

  it("drops the columns page views no longer store and keeps the buffered rows", () => {
    const sql = new SqliteSqlStorage();
    sql.db.exec(`
      CREATE TABLE buffered_visits (
        visit_id TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        visitor_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        last_activity_at INTEGER NOT NULL,
        pathname TEXT NOT NULL,
        hostname TEXT NOT NULL,
        referrer_host TEXT NOT NULL DEFAULT '',
        utm_source TEXT NOT NULL DEFAULT '',
        utm_medium TEXT NOT NULL DEFAULT '',
        utm_campaign TEXT NOT NULL DEFAULT '',
        latitude REAL,
        longitude REAL,
        postal_code TEXT NOT NULL DEFAULT '',
        metro_code TEXT NOT NULL DEFAULT '',
        as_organization TEXT NOT NULL DEFAULT '',
        ua_raw TEXT NOT NULL DEFAULT '',
        user_id TEXT NOT NULL DEFAULT '',
        user_name TEXT NOT NULL DEFAULT '',
        dirty INTEGER NOT NULL DEFAULT 1,
        flush_attempts INTEGER NOT NULL DEFAULT 0,
        last_flush_error TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      INSERT INTO buffered_visits (
        visit_id, site_id, visitor_id, session_id, status, started_at,
        last_activity_at, pathname, hostname, latitude, longitude, postal_code,
        metro_code, as_organization, ua_raw, user_id, user_name, created_at,
        updated_at
      ) VALUES (
        'visit-1', 'site-1', '7fce38c63fcf1dbb90f809bb4ecdb1458fed45780d367f3ab4032f3c73e5f86b', '84097828fc31a8c8d29210df48901a85de7fd013f686b17be77d1be29cb7a98b', 'open', ${NOW},
        ${NOW}, '/', 'example.com', 37.48522, -122.23635, '94105',
        '807', 'Example ISP', 'Mozilla/5.0', 'user-1', 'Ada', ${NOW}, ${NOW}
      );
      CREATE TABLE buffered_custom_events (
        event_id TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        visit_id TEXT NOT NULL,
        occurred_at INTEGER NOT NULL,
        received_at INTEGER NOT NULL,
        sequence INTEGER NOT NULL DEFAULT 0,
        event_name TEXT NOT NULL,
        event_data_json TEXT NOT NULL DEFAULT '{}',
        user_id TEXT NOT NULL DEFAULT '',
        dirty INTEGER NOT NULL DEFAULT 1,
        flush_attempts INTEGER NOT NULL DEFAULT 0,
        last_flush_error TEXT,
        created_at INTEGER NOT NULL
      );
      INSERT INTO buffered_custom_events (
        event_id, site_id, visit_id, occurred_at, received_at, event_name,
        user_id, created_at
      ) VALUES (
        'event-1', 'site-1', 'visit-1', ${NOW}, ${NOW}, 'Signup',
        'user-1', ${NOW}
      );
    `);
    const columnsOf = (table: string) =>
      rows<{ name: string }>(sql, `PRAGMA table_info(${table})`).map(
        (column) => column.name,
      );

    initializeIngestSqlSchema(sql);
    initializeIngestSqlSchema(sql);

    for (const column of [
      "ua_raw",
      "postal_code",
      "metro_code",
      "as_organization",
      "user_id",
      "user_name",
    ]) {
      expect(columnsOf("buffered_visits")).not.toContain(column);
    }
    expect(columnsOf("buffered_custom_events")).not.toContain("user_id");
    // Its coordinates round as ingest now stores them, before anything reads
    // or flushes the row.
    expect(
      rows(
        sql,
        "SELECT visit_id, pathname, latitude, longitude FROM buffered_visits",
      ),
    ).toEqual([
      { visit_id: "visit-1", pathname: "/", latitude: 37.5, longitude: -122.2 },
    ]);
    expect(
      rows(sql, "SELECT event_id, event_name FROM buffered_custom_events"),
    ).toEqual([{ event_id: "event-1", event_name: "Signup" }]);
    sql.close();
  });

  it("keeps a buffered event's payload as flat properties and writes the event again", () => {
    const sql = new SqliteSqlStorage();
    sql.db.exec(`
      CREATE TABLE buffered_custom_events (
        event_id TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        visit_id TEXT NOT NULL,
        occurred_at INTEGER NOT NULL,
        received_at INTEGER NOT NULL,
        sequence INTEGER NOT NULL DEFAULT 0,
        event_name TEXT NOT NULL,
        event_data_json TEXT NOT NULL DEFAULT '{}',
        revenue_amount REAL,
        revenue_currency TEXT,
        dirty INTEGER NOT NULL DEFAULT 1,
        flush_attempts INTEGER NOT NULL DEFAULT 0,
        last_flush_error TEXT,
        created_at INTEGER NOT NULL
      );
      INSERT INTO buffered_custom_events (
        event_id, site_id, visit_id, occurred_at, received_at, event_name,
        event_data_json, dirty, created_at
      ) VALUES
        ('nested', 'site-1', 'visit-1', ${NOW}, ${NOW}, 'Signup',
          '{"plan":"pro","seats":3,"trial":true,"team":{"size":4},"tags":["a"],"none":null}',
          0, ${NOW}),
        ('empty', 'site-1', 'visit-1', ${NOW}, ${NOW}, 'Signup', '{}', 0,
          ${NOW});
    `);

    initializeIngestSqlSchema(sql);
    initializeIngestSqlSchema(sql);

    expect(
      rows<{ name: string }>(
        sql,
        "PRAGMA table_info(buffered_custom_events)",
      ).map((column) => column.name),
    ).not.toContain("event_data_json");
    expect(
      rows(
        sql,
        "SELECT event_id, properties_json, dirty FROM buffered_custom_events ORDER BY event_id",
      ),
    ).toEqual([
      { event_id: "empty", properties_json: null, dirty: 1 },
      {
        event_id: "nested",
        properties_json: '{"plan":"pro","seats":"3","trial":"true"}',
        dirty: 1,
      },
    ]);
    sql.close();
  });
});
