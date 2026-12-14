# Account settings

Account settings at `/account` let signed-in users change their password, request an email change, switch roles and start account deletion.

## Sub-features

- `account-password` validates current and new passwords (`>= 8` chars, matching confirmation) via BetterAuth `changePassword`.
- `account-email` requests a sign-in email change. Nothing changes until the emailed link is used. Google-only users are told they cannot change it.
- `account-role-select` sets the user's own role to `admin` or `trainer`, creates a linked `"Trainer"` row on trainer promotion, blocks removing the organization's last admin, and redirects to that portal.
- `account-delete` opens the `Delete Account` dialog. Credential users confirm with a password, others request an email.

## How to get to it (user POV)

- Click `Account menu` in the top-right public header (or `Account` in the dashboard sidebar) and select `Account`, or visit `/account`.

## Driving it with verify-fitness

Preconditions: `doctor` returns `"healthy": true`, the `v` helper from the [index](./README.md) is defined, and no sign-in ran in the last 60 seconds (this recipe uses all 3 allowed).

- **Open the page.** Four cards render: `Update Password`, `Update Email`, `Role Select`, `Delete Account`.

```bash
v browser reset-session
v browser login --role member2
v browser goto --path /account
v browser wait --selector "#newEmail"
```

- **Request an email change.** An invalid address shows `Invalid email address`. A valid one shows a success toast, and `"user"."email"` stays unchanged.

```bash
v browser fill --selector "#newEmail" --value bad
v browser press --key Tab
v browser wait --text "Invalid email address"
v browser fill --selector "#newEmail" --value sam.new@verify.test
v browser click --role button --name "Update Email"
v browser wait --text "Check your new email for a verification link"
v db --sql "select email from \"user\" where name='Sam Member'"
```

- **Start account deletion.** The dialog detects the credential provider. Confirming only requests a link, so the user row remains. `Cancel` closes it.

```bash
v browser click --role button --name "Delete Account"
v browser wait --selector 'input[placeholder="Your password"]'
v browser fill --selector 'input[placeholder="Your password"]' --value 'Password123!'
v browser click --role button --name "Confirm Delete"
v browser wait --text "Check your email for the deletion link"
v db --sql "select count(*) from \"user\" where name='Sam Member'"
v browser goto --path /account
v browser click --role button --name "Delete Account"
v browser wait --selector 'input[placeholder="Your password"]'
v browser click --role button --name "Cancel"
```

- **Change the password.** A mismatch shows `Passwords do not match`. A match shows `Password updated successfully`.

```bash
v browser fill --selector "#currentPassword" --value 'Password123!'
v browser fill --selector "#newPassword" --value 'NewPass123!'
v browser fill --selector "#confirmPassword" --value 'Mismatch123!'
v browser press --key Tab
v browser wait --text "Passwords do not match"
v browser fill --selector "#confirmPassword" --value 'NewPass123!'
v browser click --role button --name "Update Password"
v browser wait --text "Password updated successfully"
v browser snapshot --path /tmp/verify-fitness-evidence/verify-1/account.aria.txt
v browser screenshot --path /tmp/verify-fitness-evidence/verify-1/account.png --full-page
```

- **Change role.** `Admin` is preselected whatever the current role is. Choosing `Trainer` lands on `/trainer`.

```bash
v browser click --selector "#trainer"
v browser click --role button --name "Update Role"
v browser wait --text "Role updated successfully"
v browser wait --url /trainer
v db --sql "select role from member where email='sam.member@verify.test'"
```

- **Prove the new password.** The new one signs in and the old one is rejected.

```bash
v browser reset-session
v browser login --email sam.member@verify.test --password 'NewPass123!'
v browser reset-session
v browser login --email sam.member@verify.test --password 'Password123!' # must fail
```

## Gotchas

- Forms validate on first blur, then on every change, so `press --key Tab` is what raises an inline error. Click submit directly after correcting the field: that click must work the first time.
- `Update Password` disables its button after one successful change until the page reloads.
- `updateRole` lets anyone take a role listed in `ALLOWED_SIGNUP_ROLES` (the harness and the default allow `member,trainer,admin`). Only admins can change another user's role.
- The card headings are uppercased by CSS, which `eval` probes of `innerText` see. `wait --text` ignores case.
- **Last-admin guard check.** As `admin` (`morgan.admin@verify.test`, sole admin), choosing `#trainer` and clicking `Update Role` fails with `Cannot remove the last admin in the organization`, leaving `"member"."role"` as `admin`.
- Unreachable locally: the emailed links (email change, deletion, then `/account-deleted`) need a real inbox (`launch` sets `EMAIL_DELIVERY_MODE=log` alongside dummy `RESEND_API_KEY`). The Google-only variants need a real Google account.
