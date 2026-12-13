# Member portal

The member portal at `/member` lets signed-in members review their latest weight, weight trajectory chart, and target weight, inspect upcoming and past booked classes, update personal details and health metrics, and register for upcoming group sessions.

## Sub-features

- `member-dashboard` displays the latest weight, target weight, weight trajectory, and upcoming/past booked classes.
- `member-profile-update` updates `email`, `firstName`, and `lastName` across both `"member"` and `"user"` records.
- `member-metrics-update` records a new `"HealthMetric"` row and updates the dashboard readout after revalidation.
- `member-class-register` registers selected upcoming sessions from `Available group classes` into `"Booking"`.

## How to get to it (user POV)

- Sign in on `/signin` (redirects directly to `/member`).
- Click `Member` in the top navigation bar or sidebar while signed in.

## Driving it with verify-fitness

Preconditions:

- Run `doctor --run-id verify-1` returns `"healthy": true`.
- Baseline seed gives `alex.member@verify.test` metrics (`192` older, `184` latest, target `175`), booked `Past Mobility Flow` and `Morning Strength`, and unbooked `Evening HIIT`.

- **Sign in and inspect Member hub.** Run `.agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role member` and `wait --text "Member hub"`. Dashboard renders `184`, `175`, `Weight trajectory`, and `Morning Strength` in `Upcoming (1)`. Switch to `Past (1)` tab to inspect `Past Mobility Flow`.
- **Update fitness metrics.** Fill `#currWeight` and `#weightTarget`, then click `Save metrics`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser fill --run-id verify-1 --selector "#currWeight" --value 181`, `fill --selector "#weightTarget" --value 172`, and `click --role button --name "Save metrics"`. Toast `Health metrics logged` appears, `db` shows a new row `(181, 172)` in `"HealthMetric"`, and reloading `/member` displays `181`.
- **Register for an upcoming group class.** Check the row checkbox for `Evening HIIT` and click `Register`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser click --run-id verify-1 --role checkbox --name "Select row"` and `click --role button --name "Register"`. `Evening HIIT` leaves `Available group classes`, moves into `Upcoming (2)`, and appears in `"Booking"` via `db`.
- **Enforce 30-second cooldown on immediate retry.** Immediately submit another metric update (`179` / `170`) within 30s. Error text `You must wait 30 seconds between updating your metrics` appears and no second `"HealthMetric"` row is inserted.
- **Proof.** Reload `/member` and capture evidence. Run `browser snapshot --path /tmp/verify-fitness-evidence/verify-1/member.aria.txt` and `browser screenshot --path /tmp/verify-fitness-evidence/verify-1/member.png --full-page`. Both artifacts show `Member hub`, `181`, and `Evening HIIT` under `Booked sessions`.

## Gotchas

- `updateMember`, `updateMetrics`, and `registerSessions` enforce a 30-second cooldown; seed timestamps start 2 minutes in the past so the first mutation succeeds, while immediate second updates trigger the cooldown error.
- `Profile and health metrics` exposes two separate forms (`Save metrics` for health metrics and `Save details` for personal details).
- `Booked sessions` renders an `Upcoming (N)` / `Past (N)` tablist with direct `<li>` rows inside `<ul>` so SSR and client trees match cleanly.
