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

It runs by itself on January 1 (see "Automatic rollover" below), and can also
be run by hand from the Apps Script editor. It never writes to the current
spreadsheet: all writes go to a copy, and the app keeps using the old
spreadsheet until the switch.

1. `previewRollover()` - read-only. Shows the new year, new file name, the
   December ending balance being carried over, each month's paycheck days,
   and warnings (e.g. a leap year, where February's grid would need a row
   added by hand).
2. `runRollover()` - copies the spreadsheet (same Drive folder, year bumped in
   the name), then in the copy only:
   - sets `BLANK!B1` to the next year (every month's B1 is `=BLANK!B1`)
   - removes any extra rows added for same-day transactions
   - resets each month's Date-through-Deposits columns from `BLANK` (values,
     green highlights, dropdowns), and re-links recurring amounts to
     `=BLANK!<cell>` like the month tabs already do (toggle with
     `ROLLOVER.LINK_RECURRING_TO_BLANK` in `Config.js`)
   - places each month's paychecks on the biweekly schedule (below)
   - rebuilds Total Pay from those paychecks
   - writes December's ending balance into January's "Account as of" (the one
     value that can't be a formula across files)
   - leaves each month's Total column, footer, and "Account as of" links alone
   - reads everything back and logs any formula errors or a balance mismatch;
     if the build throws, the partial copy is trashed
3. `activateRolloverSpreadsheet()` - switches `SPREADSHEET_ID` to the copy and
   saves the old id as `PREVIOUS_SPREADSHEET_ID`.

`clearPendingRollover()` forgets an unwanted copy (trash the file in Drive
yourself). `runRollover()` and the automatic job both refuse to run while a
copy is pending, so clear any test copy before January 1.

### Paychecks and Total Pay

A paycheck is any Deposits row with the recurring (green) highlight. Total Pay
is rebuilt as a plain sum of those rows' amounts (e.g. `=K11+K25`, or three
terms in a three-paycheck month). The app does this after every deposit it
writes, so a paycheck confirmed on any day is counted.

Set one real paycheck date as the script property `PAYCHECK_ANCHOR`
(Project Settings -> Script properties, e.g. `2026-12-11`). Every other
paycheck is exactly 14 days from it, so the rollover writes all of next year's
paychecks onto the right day in each tab, including the months that get a
third one. The description and amount come from `BLANK`'s green deposit row.
Without an anchor, paychecks keep `BLANK`'s days. Bank-holiday shifts are
still adjusted by hand.

### Automatic rollover

Run `installRolloverTrigger()` once (and `sendTestRolloverEmail()` to check the
email path). A daily trigger around 1am runs `autoRollover()`, which does
nothing except in January while the spreadsheet is still on last year. On
success it activates the new spreadsheet and emails you (set
`ROLLOVER.AUTO_ACTIVATE` to false to only prepare the copy). If verification
finds a problem it leaves the copy pending, does not switch, and emails you.
A failure emails you and retries the next day. `removeRolloverTrigger()`
turns it off.

It carries December's balance as it stands at that moment. If you edit
December in the old file afterward, update January's "Account as of" in the
new one.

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
- `testEditDeleteOnScratchCopy()` - copies the spreadsheet, exercises edit and
  remove (amount, move, recurring and paycheck rows, stale/invalid input),
  checks the results, and trashes the copy.
- `previewRecurring("December")` / `previewRecurringDecember()` - read-only; the
  recurring list the app will show, with confirmed/pending state.
- `testRecurringOnScratchCopy()` - copies the spreadsheet, exercises confirm
  (in place, move, paycheck move), checks the results, and trashes the copy.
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
| `summary` | GET | `month?`, `day?` | Full month summary with transactions; recurring rows carry `confirmed` |
| `categories` | GET | — | `{ Payments: string[], Purchases: string[] }` |
| `recurring` | GET | `month?` | The month's recurring (green) rows as they really are, plus any `BLANK` template items the month is missing; each has `inSheet` and `confirmed` |
| `addTransaction` | POST | `month?, day, kind, amount, description, category?` | `{ day, balanceAfter }` |
| `editTransaction` | POST | `month?, kind, row, name, day?, amount?, newKind?, description?, category?` | `{ day, balanceAfter }` |
| `deleteTransaction` | POST | `month?, kind, row, name` | `{ day, balanceAfter }` |
| `confirmRecurring` | POST | `month?, recurringId, name, day?, amount?` | `{ day, balanceAfter }` |

Each summary transaction carries its sheet `row`. `editTransaction` and
`deleteTransaction` take that row plus the entry's `name`, which must still
match what is in the row (a stale list is rejected instead of changing the
wrong entry). `name` is always the entry's current name, even when `description` renames it.
Editing the amount, description or category updates the row in place; a new
date or type (`newKind`, a different section of the sheet) moves the entry,
keeping its recurring highlight and confirmed state, without duplicating it. Removing clears the entry's values but leaves the row, so the
Total column and footer keep working; both re-sum Total Pay for deposits.

Recurring items are driven by the month's real rows, not the `BLANK` template,
so a paycheck on the 11th shows on the 11th at its real amount. An item stays
pending until it is confirmed; confirming marks its description cell with a
cell note ("Confirmed in the budget app"). In-sheet ids look like
`deposit:27` (kind and row); `name` is checked against the row so a stale list
can't change the wrong one.

`confirmRecurring`'s `day`/`amount` are optional overrides (a shifted payday, a
bill with a different amount). An item already in the sheet is updated in
place, or moved if the day changed - never duplicated - and a paycheck move
re-sums Total Pay. A template item the month is missing is added as a new row.

## Not yet implemented

Nothing in the backend. See "Yearly rollover" above for the last piece.
