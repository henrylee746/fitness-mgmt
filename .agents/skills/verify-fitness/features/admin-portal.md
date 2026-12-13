# Admin portal

The admin portal at `/admin` lets users with the `admin` role reassign rooms for upcoming class sessions and schedule new class sessions with room capacity enforcement.

## Sub-features

- `admin-access` restricts `/admin` to signed-in `admin` accounts.
- `admin-room-booking` lists upcoming sessions in `Room schedule` and lets admins reassign a session's room via each row's `Edit room` button.
- `admin-class-create` creates a new `ClassSession` in `Schedule class` after validating capacity against the chosen room's capacity.

## How to get to it (user POV)

- Sign in as `morgan.admin@verify.test`, then click `Admin` in the header or sidebar (or navigate to `/admin`).

## Driving it with verify-fitness

Preconditions:

- Run `doctor --run-id verify-1` returns `"healthy": true`.
- Baseline seed includes `Morgan Admin` (`morgan.admin@verify.test`), 3 rooms (`Studio A` cap 20, `Studio B` cap 12, `Cycle Room` cap 15), and `Evening HIIT` (cap 10, currently in `Studio B`).

- **Open Admin schedule.** Sign in as `admin` and navigate to `/admin`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role admin`, `goto --path /admin`, and `wait --text "Admin schedule"`. `Room schedule` shows room cards plus `Morning Strength` and `Evening HIIT`.
- **Reassign session room.** Click `Edit room` on the `Evening HIIT` row, select `#edit-room-<sessionId>-<roomId>` for `Cycle Room`, and click `Save changes`. Toast `Session room updated` appears, table updates `Evening HIIT` to `Cycle Room`, and `db` confirms `roomId` changed on `"class_session"`.
- **Create a new session.** In `Schedule class`, fill `#sessionName` with `Lunch Kettlebells`, `#capacity` with `12`, pick trainer `Taylor Trainer` in `#trainer-select`, choose a future date via `#date-picker`, set `#time-picker` to `11:30:00`, choose `#create-room-<roomId>` (`Studio A`), and click `Create session`. Toast `Session created` appears, `Lunch Kettlebells` renders in `Room schedule` after revalidation, and `db` contains the new `"class_session"` row.
- **Reject over-capacity room assignment.** In `Edit room`, oversized rooms are disabled (`Too small (<cap>)`) and submitting an over-capacity class via `Schedule class` returns an error message without mutating `"class_session"`.
- **Proof.** Capture `/admin` after session creation. Run `snapshot` and `screenshot` to `/tmp/verify-fitness-evidence/verify-1/admin.*`.

## Gotchas

- `Room schedule` and `columns.tsx` iterate `rooms` dynamically and preload rooms on the server, avoiding fixed 3-room indexing or N+1 client `getRooms` fetches.
- `updateSessionRoom` enforces a 30-second cooldown keyed by `"class_session"."updatedAt"`; wait 30s or target a distinct session row when testing consecutive updates.
- Browser date selection in `ClassManagementCalendar` formats local ISO dates cleanly via `toLocalISODate` (tested explicitly with `launch --tz Asia/Tokyo`).
