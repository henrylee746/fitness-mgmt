# Admin portal

The admin portal at `/admin` lets `admin` users schedule, edit, move and delete class sessions, and view the organization's members.

## Sub-features

- `admin-access` restricts `/admin` to signed-in `admin` accounts.
- `admin-room-booking` moves an upcoming session to another room from its row menu.
- `admin-session-edit` edits a session's name, capacity, trainer, room, date and time.
- `admin-session-delete` deletes a session and its bookings after a confirmation.
- `admin-class-create` creates a future session in `Schedule class` with `#durationMinutes` (default `60`) within the room's capacity and rejects overlapping room/trainer schedules.
- `admin-cooldown-isolation` enforces a dedicated 30-second `"class_session"."roomUpdatedAt"` cooldown across both `Edit room` and room changes in `Edit session` without blocking on generic `updatedAt` edits.
- `admin-members` lists members with `Name`, `Email`, `Role`, `Bookings` and `Joined`.

## How to get to it (user POV)

- Sign in as `morgan.admin@verify.test`, then click `Admin` in the header or sidebar (or navigate to `/admin`).
- Each row in `Room schedule` has an `Actions for <session>` menu with `Edit session`, `Edit room` and `Delete session`.

## Driving it with verify-fitness

Preconditions: `doctor` returns `"healthy": true`, the `v` helper from the [index](./README.md) is defined, and the data is a fresh seed (rooms `1` Studio A, `2` Studio B, `3` Cycle Room). Launch with a non-UTC `--tz`.

- **Open the schedule.** `Morning Strength` and `Evening HIIT` are listed.

```bash
v browser reset-session
v browser login --role admin
v browser goto --path /admin --viewport 1440x900
v browser wait --text "Admin schedule"
```

- **See a disabled room.** For `Morning Strength` (capacity 15), `Studio B` reads `Too small (12)`.

```bash
v browser click --selector 'button[aria-label="Actions for Morning Strength"]'
v browser click --role menuitem --name "Edit room"
v browser wait --text "Too small (12)"
v browser click --role button --name "Cancel"
```

- **Move a session.** Toast `Session room updated`.

```bash
HIIT=$(v db --sql "select id from class_session where name='Evening HIIT'" | grep -o '"id": *[0-9]*' | grep -o '[0-9]*')
v browser click --selector 'button[aria-label="Actions for Evening HIIT"]'
v browser click --role menuitem --name "Edit room"
v browser click --selector "#edit-room-$HIIT-3"
v browser click --role button --name "Save changes"
v browser wait --text "Session room updated"
```

- **Create a session.** A capacity above every room is rejected in the form. A valid one shows toast `Session created`, renders `11:30 AM`, and stores the UTC equivalent.

```bash
v browser fill --selector "#sessionName" --value "Lunch Kettlebells"
v browser fill --selector "#capacity" --value 25
v browser click --role button --name "Create session"
v browser wait --text "Largest room capacity is 20"
v browser fill --selector "#capacity" --value 12
v browser fill --selector "#durationMinutes" --value 60
v browser click --selector "#trainer-select"
v browser click --role option --name "Taylor Trainer"
v browser click --selector "#date-picker"
DAY=$(v browser eval --expr 'new Date(Date.now()+864e5).toLocaleDateString()' | grep -o '[0-9/]\{8,\}')
v browser click --selector "button[data-day=\"$DAY\"]"
v browser fill --selector "#time-picker" --value "11:30:00"
v browser click --selector "#create-room-1"
v browser click --role button --name "Create session"
v browser wait --text "Session created"
v browser wait --text "11:30 AM"
v db --sql "select name,capacity,\"roomId\",\"dateTime\" from class_session where name='Lunch Kettlebells'"
```

- **Edit a session.** Toast `Session updated`, and the stored time does not move.

```bash
LK=$(v db --sql "select id from class_session where name='Lunch Kettlebells'" | grep -o '"id": *[0-9]*' | grep -o '[0-9]*')
v browser click --selector 'button[aria-label="Actions for Lunch Kettlebells"]'
v browser click --role menuitem --name "Edit session"
v browser wait --selector "#edit-name-$LK"
v browser fill --selector "#edit-name-$LK" --value "Lunch Kettlebells Plus"
v browser fill --selector "#edit-trainer-$LK" --value 2
v browser click --role button --name "Save session"
v browser wait --text "Session updated"
v db --sql "select name,\"trainerId\",\"dateTime\" from class_session where id=$LK"
```

- **Delete a session.** The dialog warns `cannot be undone`. `Keep session` closes it, `Delete session` removes the row.

```bash
v browser click --selector 'button[aria-label="Actions for Lunch Kettlebells Plus"]'
v browser click --role menuitem --name "Delete session"
v browser wait --text "cannot be undone"
v browser click --role button --name "Keep session"
v browser click --selector 'button[aria-label="Actions for Lunch Kettlebells Plus"]'
v browser click --role menuitem --name "Delete session"
v browser click --role button --name "Delete session"
v browser wait --text "Session deleted"
v db --sql "select count(*) from class_session where id=$LK"
```

- **Proof.** The `Members` table header shows `N members`.

```bash
v browser wait --text "morgan.admin@verify.test"
v browser snapshot --path /tmp/verify-fitness-evidence/verify-1/admin.aria.txt
v browser screenshot --path /tmp/verify-fitness-evidence/verify-1/admin.png --full-page
```

## Gotchas

- `"class_session"."roomUpdatedAt"` isolates the 30-second room-change cooldown from generic `updatedAt` edits and applies to both `Edit room` and room changes inside `Edit session` (so editing session details without changing `roomId` does not block `Edit room`).
- `launch` installs `check_session_capacity` triggers, `CHECK` constraints (`capacity > 0`, `btrim("name") <> ''`, `"durationMinutes" > 0`), and `btree_gist` exclusion constraints (`class_session_no_room_overlap`, `class_session_no_trainer_overlap`).
- After `--viewport WxH`, if `Emulation.setDeviceMetricsOverride` is active across commands it fires a resize that closes open Radix `<Select>` popovers (such as `#trainer-select`); pass `--viewport reset` if needed before driving Radix `<Select>` across separate commands.
- The two room radios have opposite id orders: `#edit-room-<sessionId>-<roomId>` in `Edit room`, `#edit-room-<roomId>-<sessionId>` in `Edit session`.
- The `Edit session` trainer control is a native `<select>`, so `fill` it with the trainer id. The create form's `#trainer-select` is a Radix select, so click the option.
- Past days are disabled in the date pickers, and the server rejects a past date and time.
- Dates show in the browser's zone after hydration. The forms send `dateTimeIso`, converted from that zone.
