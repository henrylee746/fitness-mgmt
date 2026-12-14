# Member portal

The member portal at `/member` shows a signed-in member's weight, trend, history and classes, and lets them log metrics, book and cancel classes, and edit their name.

## Sub-features

- `member-dashboard` shows current and target weight, class counts, the trend chart and `Upcoming` / `Past` bookings.
- `member-history` lists check-ins newest first in `Check-in history`, or a prompt when there are fewer than two.
- `member-metrics-update` records a `"HealthMetric"` row from a bottom drawer opened by `Update metrics`.
- `member-class-register` books selected sessions from `Available group classes`.
- `member-class-cancel` cancels an upcoming booking.
- `member-profile-update` updates first and last name on `"member"` and `"user"."name"`. The sign-in email changes only on `/account`.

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

- **Open and dismiss the drawer.** The weight field has focus, and `Cancel`, Escape and an outside click each close it without adding a row. The `eval` lines let the slide animation finish, and fail if the drawer is in the wrong state.

```bash
opened() { v browser click --role button --name "Update metrics" && v browser eval --expr 'new Promise((ok,no)=>setTimeout(()=>document.activeElement?.id==="currWeight"?ok("open"):no(new Error("weight field not focused")),900))'; }
closed() { v browser eval --expr 'new Promise((ok,no)=>setTimeout(()=>document.querySelector("#currWeight")?no(new Error("drawer still open")):ok("closed"),900))'; }
opened
v browser click --role button --name "Cancel"
closed
opened
v browser press --key Escape
closed
opened
v browser click --selector "[data-slot=drawer-overlay]"
closed
```

- **Reject an empty weight.** The message shows inside the drawer and no row is added.

```bash
opened
v browser fill --selector "#currWeight" --value ""
v browser click --role button --name "Save metrics"
v browser wait --text "Current weight is required"
```

- **Log metrics, then hit the cooldown.** The first save closes the drawer and shows `Health metrics logged`. A second within 30 seconds is refused inside the open drawer and adds no row.

```bash
v browser fill --selector "#currWeight" --value 181
v browser fill --selector "#weightTarget" --value 172
v browser click --role button --name "Save metrics"
v browser wait --text "Health metrics logged"
closed
opened
v browser fill --selector "#currWeight" --value 179
v browser fill --selector "#weightTarget" --value 170
v browser click --role button --name "Save metrics"
v browser wait --text "You must wait 30 seconds between updating your metrics"
v browser press --key Escape
closed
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

- `updateMember`, `updateMetrics` and `registerSessions` have 30-second cooldowns. The seed backdates them by 2 minutes.
- `#currWeight` and `#weightTarget` exist only while the drawer is open. Personal details stay inline (`Save details`).
- At `--viewport` 480 and under, each command reapplies emulation, which makes the drawer resize itself and clip `Save metrics`. Judge phone layout over one CDP connection (`connectPage` in `scripts/lib/cdp.mjs`).
- No command swipes. To check swipe-to-dismiss, send `Input.dispatchTouchEvent` over one CDP connection. Highlighted text anywhere on the page blocks the swipe.
- Dates render `…` until hydration, then in the browser's zone. Wait for text before probing.
- Do not rename Alex's first name in a shared run: trainer search matches whole names, and its recipe searches `Alex`.
