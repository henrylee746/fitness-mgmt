# Account settings

Account settings at `/account` let signed-in users change their password, switch roles in `Role Select`, and initiate account deletion confirmation.

## Sub-features

- `account-password` validates current and new passwords (`>= 8` chars, matching confirmation) via BetterAuth `changePassword`.
- `account-role-select` lets users inspect or update their role between `admin` and `trainer`.
- `account-delete` opens the irreversible `Delete Account` confirmation dialog and distinguishes credential vs OAuth-only users.

## How to get to it (user POV)

- Click `Account menu` in the top-right public header (or `Account` in the dashboard sidebar) and select `Account`, or visit `/account`.

## Driving it with verify-fitness

Preconditions:

- Run `doctor --run-id verify-1` returns `"healthy": true`.
- A disposable signed-in credential user is logged in via `browser login`.

- **Navigate to Account Settings.** Sign in as `member2` (`sam.member@verify.test`) and open `/account`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role member2`, `goto --path /account`, and `wait --text "Account Settings"`. Cards `Update Password`, `Role Select`, and `Delete Account` render.
- **Mismatch password validation.** Fill `#currentPassword` with `Password123!`, `#newPassword` with `NewPass123!`, `#confirmPassword` with `Mismatch123!`, and blur/click `Update Password`. Validation text `Passwords do not match` appears without calling the server.
- **Change password successfully.** Fill `#confirmPassword` with `NewPass123!` and click `Update Password`. Toast `Password updated successfully` appears; resetting session and signing in with `NewPass123!` succeeds while `Password123!` fails.
- **Open Delete Account confirmation dialog.** Click `Delete Account`, wait for password input (`Your password`), and click `Cancel` to dismiss without deleting the user. Dialog opens cleanly, detects credential provider, and closes cleanly.
- **Proof.** Capture `/account` state. Run `snapshot` and `screenshot` to `/tmp/verify-fitness-evidence/verify-1/account.*`.

## Gotchas

- `Update Password` disables its submit button after one successful password change (`updatedPassword` state) until the page reloads.
- `Role Select` triggers `updateRole`, whose authorization is constrained on `fix/110-update-role-authz` (non-admins are denied role escalation).
- Confirming `Delete Account` sends a verification link via mocked Resend (`RESEND_API_KEY`); do not verify live email delivery locally.
