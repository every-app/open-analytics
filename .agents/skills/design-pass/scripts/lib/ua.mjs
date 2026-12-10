// OpenAnalytics only. /api/public/* (the shared dashboard's data and the
// map's basemap) refuses bot user agents, and Playwright's headless one
// ("HeadlessChrome") is one: pages would render without that data. Every
// context here passes a real browser's user agent instead.
const DESKTOP =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const PHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

export const userAgent = (phone) => (phone ? PHONE : DESKTOP);
