# Admin portal

The admin portal at `/admin` lets users with the `admin` role reassign rooms for upcoming class sessions and schedule new class sessions with room capacity enforcement.

## Sub-features

- `admin-access` restricts `/admin` to signed-in `admin` accounts.
- `admin-room-booking` lists upcoming sessions in `Room Booking` and lets admins reassign a session's room via `Edit Room`.
- `admin-class-create` creates a new `ClassSession` after validating capacity against the chosen room's capacity.

## How to get to it (user POV)

- Sign in as `morgan.admin@verify.test`, then click `Admin Hub` in the header or navigate to `/admin`.

## Driving it with verify-fitness

Preconditions:

- Run `doctor --run-id verify-1` returns `"healthy": true`.
- Baseline seed includes `Morgan Admin` (`morgan.admin@verify.test`), 3 rooms (`Studio A` cap 20, `Studio B` cap 12, `Cycle Room` cap 15), and `Evening HIIT` (cap 10, currently in `Studio B`).

- **Open Admin Portal.** Sign in as `admin` and navigate to `/admin`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role admin`, `goto --path /admin`, and `wait --text "Admin Portal"`. `Room Booking` shows `Morning Strength` and `Evening HIIT`.
- **Reassign session room.** Open the row action menu on `Evening HIIT`, click `Edit Room`, select `Cycle Room`, and click `Save changes`. Toast `Session room updated successfully` appears, table updates `Evening HIIT` to `Cycle Room`, and `db` confirms `roomId` changed on `"class_session"`.
- **Create a new session.** In `Class Management`, fill `#sessionName` with `Lunch Kettlebells`, `#capacity` with `12`, pick trainer `Taylor Trainer`, choose a future date via `#date-picker`, set `#time-picker` to `11:30:00`, choose room `Studio A`, and click `Create`. Toast `Session created successfully` appears, `Lunch Kettlebells` renders in `Room Booking` after revalidation, and `db` contains the new `"class_session"` row.
- **Reject over-capacity room assignment.** Reassigning `Morning Strength` (cap 15) to `Studio B` (cap 12) or creating a session with capacity `18` in `Studio B` returns an error message without mutating `"class_session"`.
- **Proof.** Capture `/admin` after session creation. Run `snapshot` and `screenshot` to `/tmp/verify-fitness-evidence/verify-1/admin.*`.

## Gotchas

- On `origin/main`, `admin/(components)/columns.tsx` indexes `rooms[0]`, `rooms[1]`, and `rooms[2]` directly; baseline seeding creates 3 rooms so `origin/main` does not crash while PR `#126` makes fewer than 3 rooms safe.
- `updateSessionRoom` enforces a 30-second cooldown keyed by `"class_session"."updatedAt"`; wait 30s or target a distinct session row when testing consecutive updates.
- Browser date selection in `ClassManagementCalendar` sends ISO date strings that can shift by one day in UTC+ timezones on `origin/main` (tested explicitly with `launch --tz Asia/Tokyo`).
