# Member portal

The member portal at `/member` shows a signed-in member's weight, trend, history and classes, and lets them log metrics, book and cancel classes, and edit their name.

## Sub-features

- `member-dashboard` shows current and target weight, class counts, the trend chart and `Upcoming` / `Past` bookings.
- `member-history` lists check-ins newest first in `Check-in history`, or a prompt when there are fewer than two.
- `member-metrics-update` records a `"HealthMetric"` row.
- `member-class-register` books selected sessions from `Available group classes` and rejects overlapping session times (`conflicts with your existing booking` / `overlap in time`).
- `member-class-cancel` cancels an upcoming booking.
- `member-profile-update` updates first and last name across `"member"`, `"user"."name"`, and any linked `"Trainer"."name"` with a dedicated `profileUpdatedAt` cooldown. The sign-in email changes only on `/account`.

## How to get to it (user POV)

- Sign in on `/signin` (redirects to `/member`).
- On a dashboard, click `Member` in the sidebar (`Menu` on narrow screens). Elsewhere, use the header.

## Driving it with verify-fitness

Preconditions: `doctor` returns `"healthy": true`, the `v` helper from the [index](./README.md) is defined, the data is a fresh seed (Alex has metrics `192` then `184`, target `175`, and `Evening HIIT` unbooked), and at most one sign-in ran in the last 60 seconds.

- **Inspect the hub.**

```bash
v browser reset-session
v browser login --role member
v browser goto --path /member --viewport 1440x900
v browser wait --text "Member hub"
v browser click --role tab --name "Past (1)"
v browser wait --text "Past Mobility Flow"
v browser click --role tab --name "Upcoming (1)"
```

- **Log metrics, then hit the cooldown.** The first save shows `Health metrics logged`. The second within 30 seconds is refused and adds no row.

```bash
v browser fill --selector "#currWeight" --value 181
v browser fill --selector "#weightTarget" --value 172
v browser click --role button --name "Save metrics"
v browser wait --text "Health metrics logged"
v browser fill --selector "#currWeight" --value 179
v browser fill --selector "#weightTarget" --value 170
v browser click --role button --name "Save metrics"
v browser wait --text "You must wait 30 seconds between updating your metrics"
v db --sql "select weight,\"weightGoal\" from \"HealthMetric\" where \"memberId\"=(select id from member where email='alex.member@verify.test') order by id"
```

- **Book a class.** There is no toast. `Upcoming (2)` is the signal.

```bash
v browser click --role checkbox --name "Select row"
v browser click --role button --name "Register"
v browser wait --text "Upcoming (2)"
```

- **Rename.** Toast `Profile details updated`, and `"user"."email"` is unchanged.

```bash
v browser fill --selector "#lastName" --value Rivera
v browser click --role button --name "Save details"
v browser wait --text "Profile details updated"
v db --sql "select name,email from \"user\" where email='alex.member@verify.test'"
```

- **Check history after reload.** Three rows, newest `181`.

```bash
v browser goto --path /member
v browser wait --text "Check-in history"
v browser wait --text "181 lbs"
v browser screenshot --path /tmp/verify-fitness-evidence/verify-1/member.png --full-page
```

- **Cancel a booking.** Toast `Booking cancelled`.

```bash
v browser click --role button --name "Cancel booking for Evening HIIT"
v browser wait --text "Booking cancelled"
v browser wait --text "Upcoming (1)"
v db --sql "select c.name from \"Booking\" b join class_session c on c.id=b.\"classSessionId\" join member m on m.id=b.\"memberId\" where m.email='alex.member@verify.test' order by 1"
```

- **See the empty history state.** Sam has one check-in.

```bash
v browser reset-session
v browser login --role member2
v browser wait --text "Submit more check-ins to see your history"
```

## Gotchas

- `updateMember` (`member.profileUpdatedAt`), `updateMetrics` (`HealthMetric.timestamp`), and `registerSessions` (`Booking.createdAt`) enforce independent 30-second cooldowns. Role and email changes do not trigger `profileUpdatedAt`. The seed backdates them by 2 minutes.
- Read-only IDOR exports (`getMember`, `getSessions`, `getRooms`, `isMember`, `getSession`) were removed from `actions.ts`; `/member` uses `server-queries.ts` keyed from `getSession()`.
- If `#firstName` and `#lastName` are both left blank on `Save details`, the form skips calling `updateMember`. Fill a non-empty value when testing the `profileUpdatedAt` cooldown.
- The metrics and personal details forms are separate (`Save metrics` and `Save details`).
- Dates render `…` until hydration, then in the browser's zone. Wait for text before probing.
- Do not rename Alex's first name in a shared run: trainer search matches whole names, and its recipe searches `Alex`.
