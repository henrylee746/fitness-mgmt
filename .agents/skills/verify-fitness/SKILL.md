---
name: verify-fitness
description: "Verify the fitness-mgmt Next.js web application and BetterAuth/REST API against an isolated local Postgres database and headless Chrome. Use after modifying UI routes, server actions, Prisma queries, auth hooks, or API handlers under fitness/."
---

# Verify Fitness App

Drive the `fitness-mgmt` Next.js application (`fitness/`) end-to-end as a real user across browser routes (`/`, `/signin`, `/signup`, `/onboarding`, `/member`, `/trainer`, `/admin`, `/account`, `/reset-password`) and authenticated HTTP routes (`/api/auth/*`, `/api/member/search`, `/api/trainer/search`), backed by a disposable loopback PostgreSQL 17 server.

If `bun` is not on `PATH`, install it in a scratch directory (`npm install --prefix <dir> bun`) and add `<dir>/node_modules/.bin`.

All helper invocations below assume the repository root as current working directory and Node 22+ on `PATH` (use `/Users/henrlee/.local/share/node/node-v24.24.0-darwin-arm64/bin` if your default `node` is older).

## Launch

Install dependencies exactly as Vercel does, with `cd fitness && bun install --frozen-lockfile` (set any placeholder `DATABASE_URL` for the `prisma generate` postinstall). `launch` refuses to run when `node_modules` differs from `bun.lock`. A green `next dev` run is not a build check, so also run `bun run build` before calling a change verified.

Start a disposable PostgreSQL 17 server (binaries are cached in `~/.cache/verify-fitness` on first run), apply the current `prisma/schema.prisma`, start `next dev` on a free loopback port, wait for HTTP 200 on `/` and `/api/auth/get-session`, seed deterministic users/rooms/sessions/bookings/metrics via real `/api/auth/sign-up/email` + SQL fixtures, and launch headless Chrome with remote debugging:

```bash
.agents/skills/verify-fitness/scripts/verify-fitness launch --run-id verify-1 --app-dir ./fitness
```

Optional flags:

- `--port <n>`, `--db-port <n>`, `--cdp-port <n>`: pin ports instead of auto-allocating free loopback ports.
- `--evidence-dir <dir>`: store proof outside `/tmp/verify-fitness-evidence/<run-id>`.
- `--tz <IANA>`: pin headless Chrome's timezone (for example `Asia/Tokyo` or `Pacific/Auckland`).
  The Next server and Postgres always run in UTC, like production. Drive any page that shows a date with a non-UTC `--tz` to catch server and browser disagreeing.
  `browser goto --tz` overrides the zone only while a command is connected, so anything formatted between commands uses the launch zone. Pin the zone at `launch`.
- `--no-seed`: start with empty schema tables (for onboarding or race-condition tests).
- `--database-url <url>`: target an existing local PostgreSQL instance instead of starting one (non-loopback URLs are rejected unless `--allow-remote-db` is passed).

Launch invariants:

- **Ready means usable:** `launch` waits for Postgres to accept connections, runs `prisma generate` when `prisma/schema.prisma` is newer than `generated/prisma/client.ts`, pushes schema + `"MemberInfo"` view (nullable `LEFT JOIN "HealthMetric"`) + `check_session_capacity` triggers on `"class_session"` + `CHECK` and `btree_gist` overlap exclusion constraints, waits for HTTP 200 on `/` and `/api/auth/get-session`, completes baseline seeding, and verifies Chrome CDP `/json/version`.
- **Never reads `.env`:** `launch` explicitly overrides `DATABASE_URL`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `EMAIL_DELIVERY_MODE=log`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `ALLOWED_SIGNUP_ROLES`.
- **Single-driver isolation:** `launch` inspects active `/tmp/verify-fitness-*` runs and `<appDir>/.next/dev/lock` and refuses to double-drive an `--app-dir` that already has a live Next.js dev server. Use a separate git worktree for concurrent runs.
- **Stand-in disclosure:** Default runs use a throwaway local Postgres and `next dev` with `EMAIL_DELIVERY_MODE=log` (stubbed Resend) and mocked Google OAuth env vars rather than the production database or real SMTP/OAuth providers.

Seeded baseline accounts (password `Password123!` for all):

- `alex.member@verify.test` (role `member`, 2 metrics `192` -> `184` lbs goal `175`, 1 past booking `Past Mobility Flow`, 1 upcoming booking `Morning Strength`, unbooked `Evening HIIT`)
- `sam.member@verify.test` (role `member`, metric `165` lbs goal `160`)
- `taylor.trainer@verify.test` (role `trainer`, linked `Trainer.userId`, assigned `Past Mobility Flow` and `Morning Strength`)
- `morgan.admin@verify.test` (role `admin`, no `HealthMetric` rows, 3 rooms: `Studio A` cap 20, `Studio B` cap 12, `Cycle Room` cap 15)

## Doctor

Run this read-only check before driving or whenever behavior looks stale:

```bash
.agents/skills/verify-fitness/scripts/verify-fitness doctor --run-id verify-1
```

`doctor` exits `0` only when all tracked PIDs (`postgres`, `next`, `chrome`) are alive, `<appDir>` `HEAD` matches the SHA captured at launch, PostgreSQL responds on `"Room"`, `"member"`, and the `"MemberInfo"` view, `/`, `/signin`, and `/api/auth/get-session` return HTTP `200`, and Chrome CDP `/json/version` succeeds.

## Drive

Read the feature map in [features/README.md](./features/README.md) first, then follow the matching feature recipe:

- Sign in through the real UI form:
  ```bash
  .agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role member
  ```
- Navigate and resize:
  ```bash
  .agents/skills/verify-fitness/scripts/verify-fitness browser goto --run-id verify-1 --path /member --viewport 1440x900
  ```
- Interact via stable roles, labels, IDs, or selectors:
  ```bash
  .agents/skills/verify-fitness/scripts/verify-fitness browser fill --run-id verify-1 --selector "#currWeight" --value 181
  .agents/skills/verify-fitness/scripts/verify-fitness browser click --run-id verify-1 --role button --name "Save metrics"
  .agents/skills/verify-fitness/scripts/verify-fitness browser wait --run-id verify-1 --text "181"
  ```
- `--viewport` widths above 480 resize the real window and stay. Widths of 480 and under are emulated and reapplied per command, which closes open dropdowns and menus between commands, so open and pick inside one `eval` there.
- `fill` works on inputs, textareas and native `<select>` (pass the option value). Radix selects need `click` on the trigger, then on the option.
- Probe API authorization and HTTP payloads with real signed-in session cookies:
  ```bash
  .agents/skills/verify-fitness/scripts/verify-fitness api --run-id verify-1 --method POST --path /api/member/search --as member --body '{"name":"Alex"}'
  ```
- Inspect database state after mutations (zone-less timestamps print as UTC, ending in `Z`):
  ```bash
  .agents/skills/verify-fitness/scripts/verify-fitness db --run-id verify-1 --sql 'SELECT weight, "weightGoal" FROM "HealthMetric" ORDER BY id DESC LIMIT 3'
  ```

## Evidence

Capture both an ARIA snapshot (which includes the accessibility tree, current URL, visible heading, and any Chrome console/page errors) and a PNG screenshot into `/tmp/verify-fitness-evidence/<run-id>/`:

```bash
.agents/skills/verify-fitness/scripts/verify-fitness browser snapshot --run-id verify-1 --path /tmp/verify-fitness-evidence/verify-1/after.aria.txt
.agents/skills/verify-fitness/scripts/verify-fitness browser screenshot --run-id verify-1 --path /tmp/verify-fitness-evidence/verify-1/after.png --full-page
```

Proof standards:

- A change under `prisma/migrations/` is not verified solely by this harness, which pushes `schema.prisma` to an empty database. Also run `cd fitness && bun test` to verify full migration replay against populated tables, triggers, `CHECK` and `btree_gist` exclusion constraints, and `bun prisma/seed.ts`. The Vercel build runs `prisma migrate deploy` (the `vercel-build` script) before `next build`, so a failed migration fails the deploy. Local `bun run build` does not touch the database.
- Drive real UI forms, buttons, and HTTP endpoints; do not mutate state solely through `db` and claim UI behavior works.
- Capture both the action and persisted post-reload state (plus a `verify-fitness db` query confirming stored rows).
- Check `/tmp/verify-fitness-<run-id>/next.log` and the snapshot's Chrome Console Log section for uncaught exceptions or React hydration errors.
- External mocks apply only to `RESEND_API_KEY` (`EMAIL_DELIVERY_MODE=log`) and `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, where external email delivery and OAuth consent pages are outside the local app boundary.

## Cleanup

Stop only the exact process groups recorded in `/tmp/verify-fitness-<run-id>/state.json` and remove the scratch directory (`/tmp/verify-fitness-<run-id>`). Never kill by process name (`pkill`/`killall`), and never delete `/tmp/verify-fitness-evidence/<run-id>`:

```bash
.agents/skills/verify-fitness/scripts/verify-fitness cleanup --run-id verify-1
```

Confirm `"evidencePreserved": true` in the JSON output and inspect saved files in `/tmp/verify-fitness-evidence/<run-id>/`. Run `cleanup` after failed runs too so no ports or temp profiles remain.

## Helpers

The single executable entrypoint is `.agents/skills/verify-fitness/scripts/verify-fitness`, backed by `./lib/stack.mjs` and `./lib/cdp.mjs`:

- `verify-fitness launch --run-id <id> [--app-dir <path>] [--port <n>] [--db-port <n>] [--cdp-port <n>] [--evidence-dir <dir>] [--tz <IANA>] [--no-seed] [--database-url <url> [--allow-remote-db]]`
- `verify-fitness doctor --run-id <id>`
- `verify-fitness browser <goto|login|reset-session|click|fill|press|wait|snapshot|screenshot|eval> --run-id <id> ...`
- `verify-fitness api --run-id <id> --method <METHOD> --path </api/...> [--as <member|member2|trainer|admin|anon>] [--body <json>] [--ip <ip>]`
- `verify-fitness db --run-id <id> --sql <query>`
- `verify-fitness cleanup --run-id <id>`
- Run `.agents/skills/verify-fitness/scripts/verify-fitness --help` for full option lists.
