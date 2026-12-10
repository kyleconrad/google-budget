# Budget

A simple personal dashboard for tracking checking account balance, bills, and recurring
payments/deposits — backed by a Google Sheet instead of a bank account connection.

## Status

Frontend and backend are both working end-to-end against the real spreadsheet:
reading the live balance/transactions, adding a transaction (including two
transactions on the same day), and confirming a recurring item (with
editable day/amount, for things like a shifted payday) all write correctly to
the actual sheet. Dark mode is supported. The yearly rollover runs from the Apps
Script editor (see [apps-script/README.md](./apps-script/README.md)). Not yet
done: deploying the frontend to GitHub Pages (currently only verified
locally).

## Stack

- [Vite](https://vite.dev/) + React + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com/)
- [shadcn/ui](https://ui.shadcn.com/) (Radix primitives, "Nova" preset)
- Hosted on GitHub Pages, deployed via GitHub Actions on push to `main`
- Backend: a standalone Google Apps Script Web App (see [apps-script/](./apps-script))

## Architecture

- **Frontend** (this repo): static React app on GitHub Pages. Falls back to
  local mock data (`src/data/mock.ts`) when `VITE_API_URL` isn't set, so the
  UI can be developed without touching the real sheet.
- **Backend** ([apps-script/](./apps-script)): a standalone Google Apps
  Script Web App referencing the spreadsheet by ID via a Script Property
  (not container-bound), so the same deployed URL survives the yearly
  spreadsheet rollover. Runs under the owner's Google account — no
  credentials are ever exposed to the browser. See its README for setup,
  the API shape, and diagnostics.
- **Auth**: the app is gated behind a shared secret (entered once, stored in
  `localStorage`, never committed or baked into the build), since both the
  Pages site and the Apps Script URL are technically publicly reachable.

See the project history/chat for the full design discussion (sheet layout,
category list, recurring-item highlighting, and the yearly rollover plan).

## Development

```sh
npm install
npm run dev      # start local dev server
npm run build    # type-check and build for production
npm run lint     # oxlint
```

Copy `.env.example` to `.env.local` and set `VITE_API_URL` to the deployed
Apps Script web app URL to run against real data instead of mock data.

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds the
app and publishes `dist/` to GitHub Pages. Enable Pages once for the repo:
**Settings → Pages → Source → GitHub Actions**.

The Vite `base` path in `vite.config.ts` is set to `/google-budget/` to match
this repo's GitHub Pages project-site URL.
