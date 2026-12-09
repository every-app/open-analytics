-- Two indexes on page views that cost more to write than they save to
-- read. D1 bills each index entry a write touches, and every page view
-- ingest writes adds one entry to each:
-- - site_pk_pathname_started_at: a page filter's page views. Every query
--   that filters on a page also bounds the site and the window, so it reads
--   through site_pk_started_at and tests the page on each page view of the
--   window instead.
-- - site_pk_session_started_at: a custom event's session, for the entry and
--   exit pages of the events' context. The window's page views are read
--   through site_pk_started_at and joined to the events' sessions there.
-- Neither query scans the whole table without them.
DROP INDEX idx_visits_site_pk_pathname_started_at;
DROP INDEX idx_visits_site_pk_session_started_at;
