# Agent guidance

OpenAnalytics runs as an app on an Every App gateway. The Every App SDK and CLI are the published packages `@every-app/sdk` and `everyapp`, pinned to one exact version in `package.json`, so `pnpm install` here is all a clone needs. The everyapp skill, with every command and flag, is in the installed CLI at `node_modules/everyapp/skills/everyapp/SKILL.md`. Read it before running an everyapp command; never guess a flag. `pnpm everyapp deploy` from here can't update the Gateway: deploys run from an Every App checkout (README, [Deploy](README.md#deploy)).

- Run with `pnpm run dev` (`everyapp dev`): the app behind a local gateway at `http://analytics.localhost:8787`, signed in as a development user. Copy `.dev.vars.example` to `.dev.vars` first; it sets `MAIN_SECRET` for local runs.
- Deploy only with `pnpm run deploy` (`everyapp deploy`), never `wrangler deploy` or `cf deploy`. `cloudflare.config.ts` builds the Worker from `everyapp.config.ts`, and only `everyapp deploy` provisions D1, KV and the Durable Object, migrates and registers the app with the gateway.
- Resources, secrets, capabilities and the public routes are declared in `everyapp.config.ts`. A new secret is listed there first, then set after a deploy with `pnpm everyapp secret set <NAME>` from this directory. The plain setting `SCRIPT_CACHE_TTL_SECONDS` is a `bindings.text` value in `cloudflare.config.ts`.
- Migrations are hand-written SQL under `migrations/` (`migrations.engine` is `"d1-sql"`), applied by `everyapp deploy` and locally by `pnpm everyapp db migrate`. There is no `db:generate`. After adding one, run `pnpm run generate:schema` to refresh `docs/schema.sql` and the typed schema.
- Build app screens from Optic (`src/components/optic/README.md`: its rules, components and states). Before calling a screen done, run `node .agents/skills/design-pass/scripts/check.mjs` on it with the dev server up.
- Before a pull request, run `pnpm run check` (format, lint, translations, typecheck, tests and build). See [CONTRIBUTING.md](CONTRIBUTING.md).
- `docs/every-app-port-audit.md` is the pre-port plan, kept as history; it does not describe the app as it is.
