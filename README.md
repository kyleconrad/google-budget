# Budget

A simple personal dashboard for tracking checking account balance, bills, and recurring
payments/deposits — backed by a Google Sheet instead of a bank account connection.

## Status

This is an early scaffold. Currently working against local mock data
(`src/data/mock.ts`) so the UI/UX can be built out before wiring up the real
Google Sheets integration.

## Stack

- [Vite](https://vite.dev/) + React + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com/)
- [shadcn/ui](https://ui.shadcn.com/) (Radix primitives, "Nova" preset)
- Hosted on GitHub Pages, deployed via GitHub Actions on push to `main`

## Planned architecture

- **Frontend** (this repo): static React app on GitHub Pages.
- **Backend**: a Google Apps Script Web App bound to the budget spreadsheet,
  exposing a small JSON API (read balance/transactions, append a row, run the
  yearly rollover). Runs under the owner's Google account, so no credentials
  are ever exposed to the browser.
- **Auth**: the app is gated behind a shared secret, since the Pages site
  itself is publicly reachable regardless of repo visibility.

See the project history/chat for the full design discussion (sheet layout,
category list, recurring-item highlighting, and the yearly rollover plan).

## Development

```sh
npm install
npm run dev      # start local dev server
npm run build    # type-check and build for production
npm run lint     # oxlint
```

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds the
app and publishes `dist/` to GitHub Pages. Enable Pages once for the repo:
**Settings → Pages → Source → GitHub Actions**.

The Vite `base` path in `vite.config.ts` is set to `/google-budget/` to match
this repo's GitHub Pages project-site URL.
