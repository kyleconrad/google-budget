# Budget API (Google Apps Script)

A standalone Apps Script Web App that reads/writes the budget spreadsheet on
behalf of the frontend. It runs as its own project (not bound to the
spreadsheet) so the same deployed URL keeps working across yearly spreadsheet
rollovers — the target spreadsheet is just a Script Property, not baked into
the script itself.

## How it works

- **Grid layout** (`Date | Payments | Purchases | Deposits | Total` and their
  sub-columns) is detected at runtime by scanning the header row and reading
  merged-range spans — not hardcoded column letters. See `SheetAccess.js`.
- **The top summary block** (`Month` / `Total Pay` / `Account as of`) is
  located by finding the one label that stays literal across every month tab
  (`Total Pay`) and reading the rest by its fixed offset from there, since
  every month tab is duplicated from the same template.
- **Recurring items** aren't stored separately — they're the rows already
  filled into the `BLANK` template tab, detected by the same manual green
  highlight on the description cell that you already use. New recurring rows
  get that exact color sampled from `BLANK`, not a hardcoded shade.
- **Sign convention**: Payments/Purchases amounts are stored as negative
  numbers in the sheet, Deposits as positive — the Total column is a plain
  sum. `addTransaction` applies the correct sign; the API itself always
  deals in positive magnitudes plus a `kind`.
- **Multiple transactions on the same day** (e.g. a second Purchase on a
  date that already has one) get a new row inserted just before the
  existing row for that day, scoped to only the day-grid's own columns
  (Date through Total) via `Range.insertCells()` — never a full-row insert,
  since the top summary block shares some of the same row numbers in
  columns A-B. Only the topmost row for a date keeps its visible Date
  value; rows added below it for the same day leave Date blank and are
  attributed via top-down carry-forward (see `getRowDays()`).
- Auth is a single shared-secret token, checked on every request. It's never
  committed to source — set once as a Script Property and entered into the
  frontend at runtime (stored in the browser's `localStorage`, not baked
  into the build).

## One-time setup

1. `cd apps-script && npx @google/clasp login`
2. Enable the Apps Script API once at https://script.google.com/home/usersettings
   (personal account setting, required for clasp to manage the project).
3. `npx @google/clasp create-script --type webapp --title "Budget API" --rootDir .`
   (only if starting fresh — already done for this project; see `.clasp.json`).
4. `npx @google/clasp push`
5. In the Apps Script editor (`npx @google/clasp open-script`):
   - Run `setSpreadsheetId("your-spreadsheet-id")` once.
   - Run `setup()` to generate the auth token (check the execution log,
     save the token — it's shown only once; use `regenerateAuthToken()`
     later if you need a new one).
   - Approve the OAuth consent prompt the first time (Sheets access).
6. Create the deployment: `npx @google/clasp create-deployment --description "Budget API v1"`
7. Put the printed `/exec` URL in the frontend's `.env.local` as `VITE_API_URL`.

## ⚠️ Redeploying after code changes

`clasp push` only updates the editor's working copy — the **deployed** web
app URL keeps serving whatever version it was last pointed at. After any
change to the backend:

```sh
npx @google/clasp push
npx @google/clasp create-version "Describe the change"
npx @google/clasp redeploy <deploymentId> --versionNumber <N>
```

`clasp list-deployments` shows the deployment id. Skipping the last two
steps means your changes exist in the editor but the live app keeps running
the old code — this bit us once already during initial development.

## Yearly rollover

Run from the Apps Script editor (these are deliberately not exposed over the
web app). The current spreadsheet is only ever read; every write goes to a
copy, and the app keeps using the old spreadsheet until the final step.

1. `previewRollover()` - read-only. Shows the new year, new file name, the
   December ending balance being carried over, and warnings (e.g. a leap
   year, where February's grid would need a row added by hand).
2. `runRollover()` - copies the spreadsheet (into the same Drive folder, with
   the year in the name bumped), then in the copy only:
   - sets `BLANK!B1` to the next year (every month's B1 is `=BLANK!B1`)
   - removes any extra rows added for same-day transactions
   - resets each month's Date-through-Deposits columns from `BLANK` (values,
     green highlights, dropdowns), and re-links recurring amounts to
     `=BLANK!<cell>` like the month tabs already do (toggle with
     `ROLLOVER.LINK_RECURRING_TO_BLANK` in `Config.js`)
   - copies `BLANK`'s Total Pay formula, since it sums specific paycheck rows
   - writes December's ending balance into January's "Account as of" (the one
     value that can't be a formula across files)
   - leaves each month's Total column, footer, and "Account as of" links alone
   - reads everything back and logs any formula errors or a balance mismatch
3. Open the new file and check it, then `activateRolloverSpreadsheet()`.
   This switches `SPREADSHEET_ID` to the copy and saves the old id as
   `PREVIOUS_SPREADSHEET_ID`.

`clearPendingRollover()` forgets an unwanted copy (trash the file in Drive
yourself); `runRollover()` refuses to run while one is pending.

Run it after December is finished, since January's starting balance is
December's ending balance at that moment. Running it earlier is safe for a
dry run - just clear and re-run on the real day.

Known limitation: Total Pay (`B3`) is a formula over fixed paycheck rows
(e.g. `=K7+K21`), so a paycheck confirmed on a different day via the app
isn't counted in it until that formula is updated.

## Diagnostics

If you ever change the sheet's structure (new columns, renamed labels,
moved blocks), these functions help re-verify detection — run from the
editor and check the execution log:

- `introspectLayout()` — dumps detected grid/summary-block layout, recurring
  items, and categories for the `BLANK` tab.
- `introspectMonth("December")` — dumps the full parsed summary for a real
  month tab, including End of Month detection.
- `debugRecurringDetection()` — raw amount/description/background values for
  every row on `BLANK`, useful when recurring detection looks wrong.
- `dumpFormulas("December", 28, 40)` — raw formula text (not just computed
  values) for a row range, useful when the footer/Total column math looks
  off after a structural change.
- `inspectRolloverShape()` — read-only per-tab summary (grid size, header
  cells and their formulas, formula vs. literal counts) for checking that
  month tabs still match what the rollover expects.

## API

All requests require `token`. GET requests pass it as a query param; POST
requests send a JSON body with `Content-Type: text/plain` (deliberately, to
avoid a CORS preflight that Apps Script web apps can't handle).

| Action | Method | Params/Body | Returns |
|---|---|---|---|
| `config` | GET | — | `{ currentMonth, currentDay }` |
| `summary` | GET | `month?`, `day?` | Full month summary with transactions |
| `categories` | GET | — | `{ Payments: string[], Purchases: string[] }` |
| `recurring` | GET | — | Recurring items detected from `BLANK` |
| `addTransaction` | POST | `month?, day, kind, amount, description, category?` | `{ day, balanceAfter }` |
| `confirmRecurring` | POST | `month?, recurringId, day?, amount?` | `{ day, balanceAfter }` |

`confirmRecurring`'s `day`/`amount` are optional overrides for the one
instance being confirmed (e.g. a paycheck that landed on a different Friday,
or a bill with a different amount this month) — the recurring template
itself is never changed.

Responses are always HTTP 200 with `{ ok: boolean, data? , error? }` —
Apps Script can't set arbitrary HTTP status codes, so check `ok`, not the
HTTP status.

## Not yet implemented

Nothing in the backend. See "Yearly rollover" above for the last piece.
