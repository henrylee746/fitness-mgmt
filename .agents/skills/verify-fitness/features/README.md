# Fitness App Verification Map

This directory is the maintained source for verifying user-facing behavior in `fitness-mgmt`. Read this index before driving the app, then follow the matching feature recipe.

## Baseline preconditions

- Launch an isolated stack with `.agents/skills/verify-fitness/scripts/verify-fitness launch --run-id <id> --app-dir ./fitness`.
- Run `.agents/skills/verify-fitness/scripts/verify-fitness doctor --run-id <id>` and confirm `"healthy": true`.
- Never run against a shared `.next` checkout that already has another `next dev` process running, and never point `DATABASE_URL` at a remote database.
- Start each recipe from the seeded baseline (`alex.member@verify.test`, `sam.member@verify.test`, `taylor.trainer@verify.test`, `morgan.admin@verify.test`, password `Password123!`).

## Driving conventions

- Prefer stable handles (`#id`, `aria-label`, button role + accessible name, route paths) over coordinates or fragile DOM depth.
- Use `verify-fitness browser login` to sign in through `/signin` rather than injecting session cookies manually.
- Wait on visible text, selectors, or URL changes (`verify-fitness browser wait`), not fixed sleeps.
- Reset auth state between role checks with `verify-fitness browser reset-session`.
- Keep all proof artifacts under `/tmp/verify-fitness-evidence/<run-id>/` so `verify-fitness cleanup` preserves them.

## Proof and skip reporting

- Capture both the UI action and the reloaded post-mutation state, not only an immediate toast.
- Pair UI proofs (`snapshot` + `screenshot`) with a `verify-fitness db` check of the mutated row (`"HealthMetric"`, `"Booking"`, `"class_session"`, `"member"`, `"user"`).
- Inspect `next.log` and Chrome console output inside the ARIA snapshot for zero uncaught errors.
- Report any unreachable entry point (for example Google OAuth consent screen or inbound email inbox) with the exact unmet precondition rather than marking it verified via another path.

## Feature entry contract

Each feature file starts with an H1 title and one summary paragraph, followed by exactly four H2 sections in order:

1. `Sub-features` lists short IDs and one-line behaviors.
2. `How to get to it (user POV)` lists user entry points.
3. `Driving it with verify-fitness` opens with `Preconditions:` and pairs each user action with literal commands and observable results.
4. `Gotchas` lists real traps that affect verification or seed state.

## Features

- [Auth and onboarding](./auth-and-onboarding.md) covers signup, signin, role onboarding, and password reset error/auth gates.
- [Member portal](./member-portal.md) covers member dashboard metrics, profile and weight updates, and group class registration.
- [Trainer portal](./trainer-portal.md) covers trainer session filtering and member health-metric search + API RBAC.
- [Admin portal](./admin-portal.md) covers room reassignment and new class session scheduling.
- [Account settings](./account-settings.md) covers password updates, role switching, and account deletion dialogs.
