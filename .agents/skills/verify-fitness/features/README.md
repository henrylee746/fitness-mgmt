# Fitness App Verification Map

This directory is the maintained source for verifying user-facing behavior in `fitness-mgmt`. Read this index before driving the app, then follow the matching feature recipe.

## Baseline preconditions

- Launch an isolated stack with `.agents/skills/verify-fitness/scripts/verify-fitness launch --run-id <id> --app-dir ./fitness`.
- Run `.agents/skills/verify-fitness/scripts/verify-fitness doctor --run-id <id>` and confirm `"healthy": true`.
- Never run against a shared `.next` checkout that already has another `next dev` process running, and never point `DATABASE_URL` at a remote database.
- Start each recipe from the seeded baseline (`alex.member@verify.test`, `sam.member@verify.test`, `taylor.trainer@verify.test`, `morgan.admin@verify.test`, password `Password123!`).

## Driving conventions

Recipes use this helper, from the repository root:

```bash
v() { .agents/skills/verify-fitness/scripts/verify-fitness "$@" --run-id verify-1; }
```

A line marked `# must fail` is expected to exit non-zero.

- Prefer stable handles (`#id`, `aria-label`, button role + accessible name, route paths) over coordinates or fragile DOM depth.
- Use `verify-fitness browser login` to sign in through `/signin` rather than injecting session cookies manually.
- Wait on visible text, selectors, or URL changes (`verify-fitness browser wait`), not fixed sleeps. Wait before probing with `eval`; a first dev compile can outlast a guess.
- Sign in at most 3 times in any 60 seconds (BetterAuth's limit). Pass distinct `--ip` flags on `verify-fitness api` calls so API probes do not consume Chrome's `127.0.0.1` budget.
- Reset auth state between role checks with `verify-fitness browser reset-session`.
- Keep all proof artifacts under `/tmp/verify-fitness-evidence/<run-id>/` so `verify-fitness cleanup` preserves them.

## Proof and skip reporting

- Capture both the UI action and the reloaded post-mutation state, not only an immediate toast.
- Pair UI proofs (`snapshot` + `screenshot`) with a `verify-fitness db` check of the mutated row (`"HealthMetric"`, `"Booking"`, `"class_session"`, `"member"`, `"Trainer"`, `"user"`).
- Before cleanup, count errors and keep the logs (cleanup deletes them): `grep -c '⨯' /tmp/verify-fitness-<run-id>/next.log` and `grep -c 'Hydration failed' /tmp/verify-fitness-<run-id>/chrome.log` should both print `0`, then copy both files into the evidence directory.
- Report any unreachable entry point (for example Google OAuth consent screen or inbound email inbox) with the exact unmet precondition rather than marking it verified via another path.

## Feature entry contract

Each feature file starts with an H1 title and one summary paragraph, followed by exactly four H2 sections in order:

1. `Sub-features` lists short IDs and one-line behaviors.
2. `How to get to it (user POV)` lists user entry points.
3. `Driving it with verify-fitness` opens with `Preconditions:` and pairs each user action with literal commands and observable results.
4. `Gotchas` lists real traps that affect verification or seed state.

## Features

- [Auth and onboarding](./auth-and-onboarding.md) covers the landing page, signup, role-aware signin, role onboarding, email error surfacing, password reset and route guards.
- [Member portal](./member-portal.md) covers dashboard metrics and history, weight and name updates, and class booking overlap checks and cancellation.
- [Trainer portal](./trainer-portal.md) covers the trainer/admin schedule and attendees, class filtering, member search (`No metrics`) and API RBAC.
- [Admin portal](./admin-portal.md) covers creating, editing, moving (dedicated `roomUpdatedAt`) and deleting class sessions, conflict checks, and the members table.
- [Account settings](./account-settings.md) covers password and email changes, role switching with last-admin protection, and account deletion.
