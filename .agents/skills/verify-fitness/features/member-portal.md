# Member portal

The member portal at `/member` lets signed-in members review their latest weight and target, see past and upcoming booked classes, update personal and fitness metrics, and register for upcoming group sessions.

## Sub-features

- `member-dashboard` displays the latest weight, target weight, last updated date, past classes, and upcoming classes.
- `member-profile-update` updates `email`, `firstName`, and `lastName` across both `"member"` and `"user"` records.
- `member-metrics-update` records a new `"HealthMetric"` row and updates the dashboard readout after revalidation.
- `member-class-register` registers selected upcoming sessions from the `Group Class Registration` table into `"Booking"`.

## How to get to it (user POV)

- Sign in on `/signin` (redirects directly to `/member`).
- Click the `Member Hub` link in the navigation bar while signed in.

## Driving it with verify-fitness

Preconditions:

- Run `doctor --run-id verify-1` returns `"healthy": true`.
- Baseline seed gives `alex.member@verify.test` metrics (`192` older, `184` latest, target `175`), booked `Past Mobility Flow` and `Morning Strength`, and unbooked `Evening HIIT`.

- **Sign in and inspect Member's Hub.** Run `.agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role member` and `wait --text "Member's Hub"`. Dashboard renders `184`, `175`, `Past Mobility Flow`, and `Morning Strength`.
- **Update fitness metrics.** Fill `#currWeight` and `#weightTarget`, then click the second `Update` button. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser fill --run-id verify-1 --selector "#currWeight" --value 181`, `fill --selector "#weightTarget" --value 172`, and `click --role button --name "Update" --nth 1`. Toast `Fitness details updated successfully` appears, `db` shows a new row `(181, 172)` in `"HealthMetric"`, and reloading `/member` displays `181`.
- **Register for an upcoming group class.** Check the row checkbox for `Evening HIIT` and click `Register`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser click --run-id verify-1 --role checkbox --name "Select row"` and `click --role button --name "Register"`. `Evening HIIT` leaves the available registration table, moves into `Upcoming`, and appears in `"Booking"` via `db`.
- **Enforce 30-second cooldown on immediate retry.** Immediately submit another metric update (`179` / `170`) within 30s. Error text `You must wait 30 seconds between updating your metrics` appears and no second `"HealthMetric"` row is inserted.
- **Proof.** Reload `/member` and capture evidence. Run `browser snapshot --path /tmp/verify-fitness-evidence/verify-1/member.aria.txt` and `browser screenshot --path /tmp/verify-fitness-evidence/verify-1/member.png --full-page`. Both artifacts show `Member's Hub`, `181`, and `Evening HIIT` in `Upcoming`.

## Gotchas

- `updateMember`, `updateMetrics`, and `registerSessions` enforce a 30-second cooldown; seed timestamps start 2 minutes in the past so the first mutation succeeds, while immediate second updates trigger the cooldown error.
- Both `Personal Details` and `Fitness Details` submit buttons are labeled `Update`; target Personal Details with `--nth 0` and Fitness Details with `--nth 1`.
- `MemberDashboard` renders `Member's Hub` on `origin/main`, while newer PR branches may show additional sections (such as metrics history or cancel booking buttons).
