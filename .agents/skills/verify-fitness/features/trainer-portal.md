# Trainer portal

The trainer portal at `/trainer` lets users with the `trainer` role filter upcoming group classes by trainer and search members by name to inspect their latest weight and weight target.

## Sub-features

- `trainer-access` restricts `/trainer` and `/api/*/search` endpoints to signed-in `trainer` accounts.
- `trainer-class-filter` filters `Upcoming group classes` via `POST /api/trainer/search`.
- `trainer-member-search` looks up `"MemberInfo"` via `POST /api/member/search` and renders weight metrics or `No matching members found`.

## How to get to it (user POV)

- Sign in as `taylor.trainer@verify.test`, then click `Trainer` in the header or sidebar (or navigate to `/trainer`).

## Driving it with verify-fitness

Preconditions:

- Run `doctor --run-id verify-1` returns `"healthy": true`.
- Baseline seed includes trainer `Taylor Trainer` (`taylor.trainer@verify.test`), trainer `Jordan Coach`, and member `Alex Member` with latest metric `184` / `175`.

- **Access guard check.** Verify a member cannot open `/trainer` or query trainer APIs. Run `.agents/skills/verify-fitness/scripts/verify-fitness api --run-id verify-1 --method POST --path /api/member/search --as member --body '{"name":"Alex"}'`. Response status is `401` or `403` (never `200`).
- **Open Trainer roster.** Sign in as `trainer` and navigate to `/trainer`. Run `.agents/skills/verify-fitness/scripts/verify-fitness browser login --run-id verify-1 --role trainer`, `goto --path /trainer`, and `wait --text "Trainer roster"`. Both `Morning Strength` and `Evening HIIT` appear in `Upcoming group classes`.
- **Filter upcoming classes by trainer.** Open the trainer filter combobox (`aria-label="Filter by trainer"`) and choose `Taylor Trainer`. Click `--role combobox --name "Filter by trainer"` and click `--role option --name "Taylor Trainer"`. Table updates to show `Morning Strength` and excludes `Evening HIIT`.
- **Search member metrics.** Fill placeholder `Search by first or last name` with `Alex` and click `Search`. Run `browser fill --placeholder "Search by first or last name" --value "Alex"` and `click --role button --name "Search"`. Result card displays `Alex Member` (`alex.member@verify.test`) with `184 lbs` (`Current`) and `175 lbs` (`Target`).
- **Empty search state.** Wait 3 seconds for client search cooldown, search `Nonexistent`, and confirm `No matching members found` renders without uncaught errors.
- **Proof.** Capture populated trainer page. Run `snapshot` and `screenshot` to `/tmp/verify-fitness-evidence/verify-1/trainer.*`.

## Gotchas

- `MemberSearch` enforces a 3-second client cooldown after every search (disabling the `Search` button briefly). Wait until the `Search` button is enabled before issuing a second query.
- `"MemberInfo"` uses `SELECT DISTINCT ON (m."id") ... ORDER BY m."id", h."timestamp" DESC NULLS LAST`; if `launch` did not create the `"MemberInfo"` view, member search returns `500`.
- Remember that `auth.ts` enables 60-second `cookieCache`; changing a role in DB during the same session won't reflect until signing out and back in.
