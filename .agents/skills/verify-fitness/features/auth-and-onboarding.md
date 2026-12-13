# Auth and onboarding

Auth and onboarding let new users register with email and password, sign in to an existing verified account, choose their initial gym role on `/onboarding`, and view password reset forms cleanly without crashing.

## Sub-features

- `auth-signup` creates a pending unverified user via `/signup` and renders verification instructions.
- `auth-signin` signs in a verified account on `/signin` and routes to `/member`.
- `auth-onboarding` lets an authenticated user without a `Member` row select `member`, `trainer`, or `admin` on `/onboarding`.
- `auth-guard` returns unauthorized/forbidden on protected portals when signed out or holding the wrong role.

## How to get to it (user POV)

- Click `Get started` or `Sign in` in the header (or `Create account` in the hero) on `/` to reach `/signup` or `/signin`.
- Visit `/onboarding` after verification or first login when no `Member` record exists yet.
- Click `Reset password` on `/signin` to reach `/request-password-reset`.

## Driving it with verify-fitness

Preconditions:

- Run `doctor --run-id verify-1` returns `"healthy": true`.
- Browser starts logged out (`reset-session`).

- **Sign up via UI.** Open `/signup`, fill `#firstName`, `#lastName`, `#email`, and `#password`, and click `Create Account`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser goto --run-id verify-1 --path /signup`, `fill` each field with a unique address `new.user@verify.test`, and click `Create Account`. Text `check your email` or verification notice appears and `db` confirms a new row in `"user"`.
- **Sign in as seeded member.** Sign in via `/signin`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role member`. Browser leaves `/signin` and reaches `/member` with heading `Member hub`.
- **Onboarding role assignment.** Sign up a fresh user, verify `"emailVerified" = true` in DB (substituting for clicking the Resend email link), sign in via `/signin`, visit `/onboarding`, choose `Member + Trainer` (`#desc-r2`), and click `Continue`. Browser redirects to `/trainer` and `db` shows a `"member"` row with `role = 'trainer'`.
- **Unauthenticated portal protection.** Clear session and visit `/member` and `/admin`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser reset-session --run-id verify-1`, then `goto --path /member`. Unauthorized screen renders with sign-in guidance instead of dashboard data.
- **Proof.** Capture `/member` after login. Run `snapshot` and `screenshot` to `/tmp/verify-fitness-evidence/verify-1/auth-signin.*`.

## Gotchas

- `RESEND_API_KEY` is stubbed in verification runs, so verification links are recorded in `"verification"` / user signup rather than delivered to a real inbox; updating `"user"."emailVerified" = true` substitutes for clicking the verification email link and leaves live email delivery unverified.
- Google OAuth redirects to `accounts.google.com` are mocked (`GOOGLE_CLIENT_ID="verify-google-client-id"`) and cannot complete end-to-end against Google locally.
- BetterAuth limits `/api/auth/sign-in/email` and `/api/auth/sign-up/email` to 3 requests per 60s per IP (`127.0.0.1` in headless Chrome); space repeated logins or test rate limits intentionally last.
