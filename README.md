# SpendWise

SpendWise is a personal finance app for tracking income and expenses in INR, setting budgets and savings goals, and reviewing spending patterns. It uses React, Express, TypeScript, and MongoDB.

## Features

- Record, search, filter, and categorize income and expenses. Review balances, category spending, and monthly trends.
- Set monthly budgets with alerts at 80% and 100%, track savings goals, and schedule recurring transactions.
- Get rule-based category suggestions, review unusual spending, and see forecasts when enough history is available.
- Import transactions from CSV and export filtered reports to CSV or Excel.
- Manage active sessions. Administrators can review aggregate usage and account activity.

## Quick start

Use Node.js 24 LTS and npm. From the repository root in PowerShell, run:

```powershell
npm.cmd ci
npm.cmd run local
```

Open [SpendWise](http://127.0.0.1:4200) and register an account. The first run may download a MongoDB binary. This mode uses a temporary database and discards its data at shutdown. On macOS or Linux, use `npm` in place of `npm.cmd`.

### Persistent development

Copy `server/.env.example` to `server/.env` and set these values locally:

| Setting | Development value |
| --- | --- |
| `MONGO_URI` | URI for a MongoDB replica set, such as an Atlas cluster, with the database name included. Use a database user with read/write access and allow your development IP. |
| `JWT_SECRET` | A randomly generated secret of at least 32 bytes. Keep it private. |
| `ORIGIN` | `http://localhost:5173` |
| `PORT` | `4000` |

```powershell
npm.cmd run dev
```

Open the [frontend](http://localhost:5173), check [API readiness](http://localhost:4000/api/v1/ready), or browse [Swagger UI](http://localhost:4000/api/v1/docs/). Vite proxies `/api` to Express. The frontend uses `/api/v1` by default.

## Architecture

```mermaid
flowchart LR
  UI["React client"] --> HTTP["Express routers"]
  HTTP --> Services["Financial and auth services"]
  Services --> Models["Mongoose models"]
  Models --> DB[("MongoDB")]
  Scheduler["Recurring job"] --> Models
```

| Path | Purpose |
| --- | --- |
| `client/src` | React pages, Tailwind styles, TanStack Query, and Recharts |
| `server/src/app.ts` | HTTP middleware and explicit wiring of services into controller factories |
| `server/src/controllers`, `validators` | HTTP handlers and Zod request validation |
| `server/src/services`, `models` | Business rules, database schemas, and indexes |
| `server/src/config`, `middleware`, `jobs` | Database connection, authentication, and recurring transactions |
| `server/tests`, `e2e` | Backend integration tests and browser flows |

SpendWise stores monetary amounts as integer paise. Owner-scoped queries protect personal data. Idempotency keys protect against duplicate transaction submissions, and version checks catch conflicting edits. Short-lived access tokens are held in memory, and refresh tokens rotate in HttpOnly cookies.

## Tests and deployment

```powershell
npm.cmd run check
npm.cmd run e2e
```

`check` runs lint, TypeScript checks, Jest, and both production builds. Playwright uses Edge on Windows. On Linux, install Chromium with `npx playwright install --with-deps chromium`. The tests use isolated databases.

GitHub Actions runs verification on pushes and pull requests. `render.yaml` configures the Express API on Render. `vercel.json` configures the frontend on Vercel. For hosting, set the production database URI, signing secret, and frontend origin on Render, then replace the example Render hostname in the Vercel API rewrite. That rewrite keeps requests on the same browser origin as the frontend.
