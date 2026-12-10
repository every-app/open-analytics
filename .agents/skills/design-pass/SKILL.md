---
name: design-pass
description: Iterate on the design of one page, one workflow (adding a site, a first run, goals and funnels) or the whole app with screenshots, measurements and an independent critic, until it looks professionally designed and matches OpenSEO's Optic. Use when asked to improve how a page looks or feels, polish a flow, do a design pass or design review, fix "lazy" empty states, or check a UI change against Optic.
metadata:
  internal: true
---

# Design pass

Copied from OpenSEO (every-app/private-open-seo) at bc69d61b; keep in step with it. The scripts are
OpenSEO's, with one change for this app: every browser context sends a real browser's user agent
(`scripts/lib/ua.mjs`), because `/api/public/*` refuses bot user agents and Playwright's headless
one is one. Without it the shared dashboard and the map's basemap render empty.

The loop is: shoot every state, look, measure, fix at the system level, shoot again, get an
independent critique, log it. Optic (`src/components/optic/README.md`) is the reference: its rules,
its components and its states, plus what differs in this app at the end. Read it before the first
round.

Most rules are already in the components (`SectionMessage size="page"`, `StartSteps`, `DataGrid`
`loading`, `ConfirmAction`, `Seg`) and the measurable ones are checked by a script. For one new or
changed screen, build it from those parts and run the check (step 3); that is usually enough. Run
the whole loop for an audit of a page, a workflow or the app.

A pass has a **scope**: a page (`/sites/$slug/funnels`), a workflow (add a site → install the
script → first page view) or the app. Name it, and name the one job a person comes to it for.
Everything below is per scope.

## 0. Run the app with made-up data

- `cp .dev.vars.example .dev.vars` once, then `pnpm run dev --port 3271`: the app behind a local
  gateway at http://analytics.localhost:3271, signed in as the development user. The scripts
  default to that address (`--base` to change it).
- Seed four sites with made-up names under `.example` domains. The shot sets expect these slugs:
  - `ridgeline-example`: a month of traffic, goals and funnels, and a public share at
    `/share/ridgeline`.
  - `help-ridgeline-example`: traffic, but no goals or funnels.
  - `wholesale-harborandfinch-example`: a very long name, little traffic.
  - `docs-northwind-example`: no traffic yet (the first run).
- Make the sites, goals, funnels and the share in the app. For traffic, post made-up page views
  to the local collector, `POST http://analytics.localhost:3271/collect` with a `text/plain` JSON
  body (`siteId`, `kind: "pageview"`, `visitId`, `eventId`, `pathname`, `hostname`,
  `timestamp`), an `origin` of the site's domain, a browser user agent and a documentation IP
  (`203.0.113.x`) in `cf-connecting-ip`. Real-time needs posts while you shoot. Bot protection
  and hosting blocking (site settings) refuse made-up traffic: turn them off on the seeded site
  for the run, then back on.
- Never screenshot real customer data, and never point anything at a live Gateway. A layout that
  mishandles made-up data is still a bug; the made-up text is not.

## 1. List the states, then write a shot set

Draw the state matrix for the scope: first visit, setup, loading, partial, error per section,
populated (typical, long text, one row, hundreds), filtered to nothing, open menus, sheets and
dialogs, signed out (a shared dashboard). Then put them in
`.agents/skills/design-pass/scripts/sets/<scope>.mjs`:

```js
export default [
  { name: "goals", path: "/sites/{site}/funnels",
    run: async (page) => { /* type, click, open the menu: get the state on screen */ } },
];
```

`{site}` is replaced by `--site` (default `ridgeline-example`). `anon: true` opens the page signed
out. The one set so far is `survey`: every page and its states once. Extend it rather than
shooting by hand, so the next round repeats it.

## 2. Shoot, sheet, look

```bash
node .agents/skills/design-pass/scripts/shoot.mjs --set .agents/skills/design-pass/scripts/sets/survey.mjs \
  --out ~/.cache/open-analytics-design/<round>   # 1280 and 390, dark and light by default
node .agents/skills/design-pass/scripts/sheet.mjs --dir ~/.cache/open-analytics-design/<round> --match "-1280-dark" --cols 3 --out sheet.png
node .agents/skills/design-pass/scripts/sheet.mjs --before r0/x.png --after r3/x.png --out pair.png
```

Phone widths shoot as a touch phone (coarse pointer), so touch-only rules show. Shots wait for
skeletons to clear; a shot that still shows a skeleton is a loading state, not the design. Look at
the sheet for consistency between pages, then open single shots at full size for detail.

## 3. Critique in Optic's words

One finding per problem: the files, what is wrong **measured** (px, contrast, count), the rule it
breaks, and the fix. Run the check first; it measures the rules a screenshot can't prove (sideways
scroll, overflow past a panel, more than one primary, text off the shared edge, layout shift while
loading, Tab stops without a ring) and exits non-zero on a failure:

```bash
node .agents/skills/design-pass/scripts/check.mjs --set .agents/skills/design-pass/scripts/sets/<scope>.mjs --focus \
  [--widths 390,640,1280,1920] [--only name]
```

Then measure what it doesn't cover instead of eyeballing:

```bash
node .agents/skills/design-pass/scripts/probe.mjs --url <url> --width 390 --overflow          # anything past its panel
node .agents/skills/design-pass/scripts/probe.mjs --url <url> --eval "<js returning JSON>"      # x offsets, sizes, styles
node .agents/skills/design-pass/scripts/zoom.mjs --url <url> --selector ".o-panel" --out z.png  # 3x crop for 1–2px detail
node .agents/skills/design-pass/scripts/zoom.mjs ... --css ".x{gap:8px}" --out b.png            # quick A/B before editing
node .agents/skills/design-pass/scripts/film.mjs --url <url> --every 100 --for 3000 --out film   # frames while it loads
```

Check every round, both themes:

- **The page is named** in every state.
- **One primary action** per view. Squint: the single solid accent button is the next step.
- **One text edge per panel.** Rows with a leading icon use `--o-lead-ic` + `--o-lead-gap`.
- **States are designed.** First runs use `Panel` + `SectionMessage size="page"`; cards use the
  compact message. Never the centred icon tile + bold line + grey line + button. No badge or pill
  for the normal state.
- **Destructive actions** sit behind a ⋯ menu or a danger button, and confirm with a
  `ConfirmAction` that names the thing.
- **Salience is earned.** Accent, green and red mark only something to act on or a real change.
  Chart series (views and visitors, a comparison period, sites) keep distinct high-contrast hues
  in a fixed order, never a one-hue ramp or lightness steps of one colour; check contrast with the
  `dataviz` skill's validator. A single series in one colour is fine.
- **Phones**: nothing past its panel (`--overflow`), the top bar and drawer thumb-sized, long
  names truncate or wrap.
- **Nothing moves when data lands.** `check.mjs` reports layout shift with what moved; `film.mjs`
  shows how. Real-time counts change in place.
- **Copy**: plain, short and specific; labels say where they go. Never guess at meaning to
  shorten a line, and never soften a real security warning.

## 4. Fix at the lowest level that fixes every instance

Order: a token (`src/styles/optic.css` `:root`), then a shared component (`src/components/optic`,
then `packages/ui`), then `src/styles/optic/analytics.css`, then the page. When two pages
hand-build the same thing, move it into Optic and note it in its README. Typecheck while editing
(`pnpm exec tsc --noEmit -p .`); after editing `packages/ui` or `packages/product-ui`, run
`pnpm run build:packages` (their types come from `dist`).

Gotchas met before:

- `optic.css` is unlayered, so it beats Tailwind utilities: `.o-btn`'s position beat `absolute`
  and put a dialog's × at the bottom left. Restate display, position and margin in
  `analytics.css`.
- Optic keys off Base UI's state attributes; the primitives here are Radix (`data-state`).
  `analytics.css` restates the switch, menu-open and similar rules.
- `bg-background` is transparent under the finish: a drawer or sticky header built on it shows
  the page through. Use a glass face or `--o-ground`.
- A menu item that opens a dialog must wait for the menu to close (`useAfterMenu`), or the menu
  takes focus back and the dialog closes at once.
- Inside a layer frame the floating host has `pointer-events: none`; a non-modal menu's content
  needs `pointer-events-auto`.
- A field with a leading icon is Optic's `.o-field` (icon and plain `<input>` inside); `pl-8` on
  the shared `Input` loses to Optic's padding and the icon covers the text.
- Optic's finish puts the nav lozenge on the current row before React hydrates it; the nav link
  carries `suppressHydrationWarning` for that.
- `light-dark()` takes colours only. A flex child that should shrink needs `min-width: 0` at
  every level.
- A shot set's `run` is called with more than the page; wrap helpers (`(page) => fn(page)`).
- On phones the sidebar is a drawer: open it (`Toggle sidebar`) before shooting its menus. The
  range button reads "30d" on phones.

## 5. Reshoot, compare, repeat

Shoot the same set into the next round's folder, build before/after pairs, and look again. A round
ends when the shots show nothing a careful designer would flag at 1280 and 390 in both themes.

## 6. Get an independent critic

After a round that changed a lot, start a fresh agent (not one that saw your reasoning) with only:
the Optic README, the round's shot folder, the previous critique, and the log's last round. Ask for
a table of the previous findings (fixed / partly / not fixed with evidence), at most 15 new ranked
findings with measurements and fixes, and up to five things to keep. It writes `critique/r<N>.md`
and edits no code. Act on it, then verify each fix in the next shots.

## 7. Log every round

Append to the pass's log (`~/.cache/open-analytics-design/LOG.md` or next to the shots): per
round, what changed, the rule behind it, and the commit.

## 8. Hand over

- A draft PR, never merged without the design owner's sign-off. The body lists, per page, what
  changed for users, and every changed sentence under "Copy".
- A review page: before beside after at 1280 dark (and 390 where the phone changed), at most three
  bullets each, then what was not checked.
- `pnpm run check` (format, lint, translations, typecheck, tests and build), or its parts and one
  scoped test run for the files with tests.
