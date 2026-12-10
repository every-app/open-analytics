// Every page and its states once: menus, dialogs, drawers, first-run, empty
// and error states. Seeded sites (see SKILL.md, step 0):
//   {site}                           ridgeline-example: traffic, goals, funnels, shared
//   help-ridgeline-example           traffic, no goals or funnels
//   wholesale-harborandfinch-example a very long name, little traffic
//   docs-northwind-example           no traffic yet (first run)
const MAIN = [1280, 1800, 390];
const p = (name, path, extra = {}) => ({ name, path, ...extra });
const click = (name, opts) => async (page) => {
  await page
    .getByRole("button", { name, ...opts })
    .first()
    .click();
  await page.waitForTimeout(500);
};
const clickText = (text) => async (page) => {
  await page.getByText(text, { exact: true }).first().click();
  await page.waitForTimeout(600);
};
// On phones the sidebar is a drawer behind the top bar's toggle.
const drawer = async (page, { width }) => {
  if (width < 600) {
    await page.getByRole("button", { name: "Toggle sidebar" }).first().click();
    await page.waitForTimeout(500);
  }
};
const GOAL = "591e55ed-cc3a-4e44-8e43-3efb4777bb02"; // Purchase
const FUNNEL = "efee45d9-51c7-4dad-9c17-010ae017e367"; // Checkout

export default [
  // All sites
  p("sites", "/", { widths: MAIN, full: true }),
  p("sites-add-site", "/", { run: click("Add site") }),
  p("sites-switcher", "/", {
    run: async (page, ctx) => {
      await drawer(page, ctx);
      await click("Switch site")(page);
    },
  }),
  // On a site: its settings are the first of the menu's actions.
  p("site-switcher", "/sites/{site}", {
    run: async (page, ctx) => {
      await drawer(page, ctx);
      await click("Switch site")(page);
    },
  }),
  p("nav-drawer", "/sites/{site}", { widths: [390], run: drawer }),

  // A site's dashboard
  p("dashboard", "/sites/{site}", { widths: MAIN, full: true }),
  // On phones the range button reads "30d".
  p("dashboard-range-menu", "/sites/{site}", {
    run: click(/^(Last 30 days|30d)$/),
  }),
  p("dashboard-filter", "/sites/{site}", { run: click("Filter") }),
  p("dashboard-compare", "/sites/{site}", { run: click("Compare") }),
  // The dialog's rows load and fade in after it opens.
  p("dashboard-details", "/sites/{site}", {
    run: async (page) => {
      await click("Details")(page);
      await page.waitForTimeout(1500);
    },
  }),
  p("dashboard-filtered", "/sites/{site}", {
    full: true,
    run: clickText("Organic search"),
  }),
  p("dashboard-long-name", "/sites/wholesale-harborandfinch-example", {
    full: true,
  }),
  p("dashboard-first-run", "/sites/docs-northwind-example", { full: true }),
  // The live cards fill from the stream a few seconds after the page loads.
  p("realtime", "/sites/{site}/realtime", { full: true, wait: 5000 }),

  // Goals and funnels
  p("goals", "/sites/{site}/funnels", { widths: MAIN, full: true }),
  p("goals-empty", "/sites/help-ridgeline-example/funnels"),
  p("goals-new-menu", "/sites/{site}/funnels", { run: click("New") }),
  p("goal-editor", "/sites/{site}/funnels", {
    run: async (page) => {
      await click("New")(page);
      await page.getByRole("menuitem").first().click();
      await page.waitForTimeout(700);
    },
  }),
  p("funnel-editor", "/sites/{site}/funnels", {
    run: async (page) => {
      await click("New")(page);
      await page.getByRole("menuitem").nth(1).click();
      await page.waitForTimeout(700);
    },
  }),
  p("goal-menu", "/sites/{site}/funnels", { run: click("More actions") }),
  p("goal-detail", `/sites/{site}/funnels?goal=${GOAL}`, { full: true }),
  p("funnel-detail", `/sites/{site}/funnels?detail=${FUNNEL}`, { full: true }),

  // Site settings and setup
  p("site-settings", "/sites/{site}/settings", { widths: MAIN, full: true }),
  p("site-settings-first-run", "/sites/docs-northwind-example/settings", {
    full: true,
  }),
  // The danger button is named for the site ("Delete Ridgeline Outfitters").
  p("site-settings-delete", "/sites/{site}/settings", {
    run: click(/^Delete (site|Ridgeline Outfitters)$/),
  }),

  // Organization pages
  p("inbox", "/inbox", { full: true }),
  p("inbox-preferences", "/inbox", { run: click("Notification preferences") }),
  p("settings-account", "/settings/account", { full: true }),
  p("settings-notifications", "/settings/notifications", { full: true }),
  p("settings-notifications-new", "/settings/notifications", {
    run: click("Create rule"),
  }),
  p("settings-system", "/settings/system", { full: true }),

  // The public dashboard. The dev Gateway doesn't serve Vite's dev assets to a
  // signed-out visitor, so this is shot signed in; the page is the same.
  p("share", "/share/ridgeline", { widths: MAIN, full: true }),

  // Not found
  p("error-site-not-found", "/sites/does-not-exist"),
  p("error-share-not-found", "/share/does-not-exist"),
  p("error-page-not-found", "/nowhere"),
];
