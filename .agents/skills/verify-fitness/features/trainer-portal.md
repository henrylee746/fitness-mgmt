# Trainer portal

The trainer portal at `/trainer` shows a trainer's own schedule with attendees, looks up members' weight metrics, and lists upcoming classes by trainer.

## Sub-features

- `trainer-access` restricts `/trainer` and `/api/*/search` to `trainer` and `admin` accounts (`canAccessTrainerPortal`).
- `trainer-schedule` lists the signed-in trainer's upcoming classes linked via `"Trainer"."userId"` FK. Expanding one shows attendee names and emails.
- `trainer-class-filter` filters `Upcoming group classes` via `POST /api/trainer/search`.
- `trainer-member-search` matches a whole first or last name via `POST /api/member/search`, showing `No metrics` (`—` / `—`) when check-ins are absent.

## How to get to it (user POV)

- Sign in as `taylor.trainer@verify.test` (lands directly on `/trainer`) or `morgan.admin@verify.test`, then click `Trainer` in the header or sidebar (or navigate to `/trainer`).

## Driving it with verify-fitness

Preconditions: `doctor` returns `"healthy": true`, the `v` helper from the [index](./README.md) is defined, and at most one sign-in ran in the last 60 seconds. `taylor.trainer` teaches `Morning Strength`, `Jordan Coach` teaches `Evening HIIT`.

- **Check the API guards.** The responses are `403`, `403` and `401`.

```bash
v api --method POST --path /api/member/search --as member --body '{"name":"Alex"}'
v api --method POST --path /api/trainer/search --as member --body '{"id":""}'
v api --method POST --path /api/trainer/search --as anon --body '{"id":""}'
```

- **Open the schedule and attendees.** `Morning Strength` expands to show `alex.member@verify.test`.

```bash
v browser reset-session
v browser login --role trainer
v browser goto --path /trainer --viewport 1440x900
v browser wait --text "Trainer roster"
v browser click --selector '#my-schedule button[aria-expanded]'
v browser wait --text "alex.member@verify.test"
```

- **Filter by trainer.** Read the table itself, because `Morning Strength` also appears in the schedule above.

```bash
v browser click --role combobox --name "Filter by trainer"
v browser click --role option --name "Taylor Trainer"
v browser wait --selector '#classes [role=combobox]:not([disabled])'
v browser eval --expr 'document.querySelector("#classes tbody").innerText'
v browser click --role combobox --name "Filter by trainer"
v browser click --role option --name "All trainers"
v browser wait --text "Evening HIIT"
```

- **Search a member.** The card shows the latest weight, target and remaining amount.

```bash
v browser fill --placeholder "Search by first or last name" --value Alex
v browser click --role button --name "Search"
v browser wait --selector '#member-lookup li'
v browser eval --expr 'document.querySelector("#member-lookup").innerText'
v browser screenshot --path /tmp/verify-fitness-evidence/verify-1/trainer.png --full-page
```

- **Search a member with no check-ins.** `Current` and `Target` show `—`, and `Remaining` shows `No metrics` (never `On target`).

```bash
v browser fill --placeholder "Search by first or last name" --value Morgan
v browser wait --selector '#member-lookup button[type=submit]:not([disabled])'
v browser click --role button --name "Search"
v browser wait --text "morgan.admin@verify.test"
v browser wait --text "No metrics"
v browser eval --expr 'document.querySelector("#member-lookup").innerText'
```

- **Admin access.** Sign in as `admin` (`morgan.admin@verify.test`) and navigate to `/trainer`; confirm `Trainer roster` renders without `403`.

- **Search with no match.** `No matching members found`.

```bash
v browser fill --placeholder "Search by first or last name" --value Nonexistent
v browser wait --selector '#member-lookup button[type=submit]:not([disabled])'
v browser click --role button --name "Search"
v browser wait --text "No matching members found"
```

## Gotchas

- `MemberSearch` disables `Search` for 3 seconds after each search.
- `"MemberInfo"` backs the search. If `launch` did not create the view, the search returns `500`.
- The role is read on each request, so changing `"member"."role"` with `db` applies on the next page load.
