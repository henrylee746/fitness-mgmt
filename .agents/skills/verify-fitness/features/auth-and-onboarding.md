# Auth and onboarding

Auth and onboarding take a visitor from the landing page through signup, sign-in and role selection, handle password reset, and guard the portals.

## Sub-features

- `auth-landing` offers `Get started` / `Sign in` when signed out and the user's portal when signed in.
- `auth-signup` creates an unverified user, logs `email_delivery_logged` under `EMAIL_DELIVERY_MODE=log` (or returns `503` + `<p role="alert">` in `Verify` on failure), and shows `Check your email`.
- `auth-signin` signs in a verified account and routes via `getPostAuthRedirectPath()` (`/admin`, `/trainer`, `/member`, or `/onboarding` when no `member` row exists).
- `auth-onboarding` lets a user without a `member` row pick `member`, `trainer` or `admin` into `DEFAULT_ORGANIZATION` (`fitnesspro-gym`), linking a `"Trainer"` row when joining as `trainer`.
- `auth-reset` sends a reset link and rejects `/reset-password` without a token.
- `auth-guard` shows Unauthorized when signed out and Forbidden for the wrong role.

## How to get to it (user POV)

- On `/`, click `Get started` or `Sign in` in the header, or `Create account` in the hero.
- A first sign-in without a role lands directly on `/onboarding` (or via the emailed verification link).
- Click `Reset password` on `/signin` to reach `/request-password-reset`.

## Driving it with verify-fitness

Preconditions: `doctor` returns `"healthy": true`, the `v` helper from the [index](./README.md) is defined, and at most one sign-in ran in the last 60 seconds.

- **Sign up from the landing page.** `db` shows the new user.

```bash
v browser reset-session
v browser goto --path / --viewport 1440x900
v browser wait --text "Class scheduling and member metrics"
v browser click --selector 'header a[href="/signup"]'
v browser wait --selector "#firstName"
v browser fill --selector "#firstName" --value New
v browser fill --selector "#lastName" --value User
v browser fill --selector "#email" --value new.user@verify.test
v browser fill --selector "#password" --value 'Password123!'
v browser click --role button --name "Create Account"
v browser wait --text "Check your email"
v db --sql "update \"user\" set \"emailVerified\"=true where email='new.user@verify.test' returning email"
```

- **Sign in and onboard as a trainer.** The browser ends on `/trainer` with a `trainer` row.

```bash
v browser goto --path /signin
v browser fill --selector "#email" --value new.user@verify.test
v browser fill --selector "#password" --value 'Password123!'
v browser click --role button --name "Sign In"
v browser wait --url /onboarding
v browser wait --text "Welcome, New!"
v browser click --role radio --name "Member + Trainer"
v browser click --role button --name "Continue"
v browser wait --url /trainer
v browser wait --text "Trainer roster"
v db --sql "select role from member where email='new.user@verify.test'"
v db --sql "select \"userId\" from \"Trainer\" where email='new.user@verify.test'"
v browser screenshot --path /tmp/verify-fitness-evidence/verify-1/onboarding.png --full-page
```

- **Guards when signed out.** Portals show `You need to be signed in`, `/onboarding` redirects to `/signin`.

```bash
v browser reset-session
v browser goto --path /member
v browser wait --text "You need to be signed in"
v browser goto --path /admin
v browser wait --text "You need to be signed in"
v browser goto --path /onboarding
v browser wait --url /signin
```

- **Password reset.** A missing token shows `Invalid token`. A request creates a `reset-password:` row.

```bash
v browser goto --path /reset-password
v browser wait --text "Invalid token"
v browser goto --path /request-password-reset
v browser fill --selector 'input[name="email"]' --value alex.member@verify.test
v browser click --role button --name "Request Password Reset"
v browser wait --text "Reset email sent"
v db --sql "select count(*) from verification where identifier like 'reset-password:%'"
```

- **Wrong role.** A member sees Forbidden on `/admin`.

```bash
v browser login --role member
v browser goto --path /admin
v browser wait --text "Forbidden"
v browser snapshot --path /tmp/verify-fitness-evidence/verify-1/auth-forbidden.aria.txt
```

## Gotchas

- `launch` sets `EMAIL_DELIVERY_MODE=log` alongside dummy `RESEND_API_KEY`, so `next.log` records `email_delivery_logged` without hitting Resend. Setting `"user"."emailVerified"` substitutes for the verification link. Outside log mode (and always in `NODE_ENV=production`), `EmailDeliveryError` propagates as `503` and `Verify.tsx` renders `<p role="alert">` without starting the resend cooldown.
- On Radix `RadioGroup` in `OnboardingForm`, click `--role radio --name "Member + Trainer"` rather than `#desc-r2` when driving via headless Chrome visibility checks.
- Google sign-in has dummy client credentials and nothing intercepts the redirect, so it is unreachable locally.
- BetterAuth limits `/sign-in/email` and `/sign-up/email` to 3 requests per 60 seconds per IP. A fourth `browser login` fails with `Login stayed on /signin`. Pass distinct `--ip` flags on `verify-fitness api` calls so API probes do not exhaust `127.0.0.1`.
- The signed-out landing page already contains `Member hub` in its mock-up, so that text does not prove you reached `/member`.
- The header's `Sign in` and `Get started` are hidden on `/signin`, `/signup` and narrow screens (use `Open menu` there).
