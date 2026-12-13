# The Daily

Netlify project: Vite + React SPA with TanStack Router, shadcn/ui on Base UI, Better Auth with Google sign-in, Netlify Server, and Netlify Database.

## Stack

- **Frontend** — React 19, Vite, TypeScript, Tailwind CSS v4, shadcn/ui (Base UI), TanStack Router, TanStack Query
- **Backend** — Netlify Server (`netlify/server/index.ts`), Better Auth under `/api/auth/*`
- **Database** — Netlify Database with Drizzle ORM; migrations in `netlify/database/migrations`
- **Workspace** — pnpm; app in `apps/web`, schema/client in `packages/db`, shared schemas and ICS code in `packages/shared`

## Features

- **Tasks** — title, optional due date, complete/uncomplete, edit, delete
- **Habits** — daily check-ins with a 7-day strip and current streak
- **Events** — title, start/end, location, notes, all-day flag; edit and delete
- **ICS** — manual import of `.ics` files (VEVENT, deduplicated by UID), export all events or one event as a file, and "Google Calendar" template links
- **Data model** — tasks, habits, and events share the `items` table and are distinguished by `kind` (`task` | `habit` | `event`); habit check-ins live in `habit_checkins`

## Setup

```bash
pnpm install
cp .env.example .env
```

Fill in `.env`:

| Variable               | Purpose                                          |
| ---------------------- | ------------------------------------------------ |
| `BETTER_AUTH_SECRET`   | Session signing secret (`openssl rand -hex 32`)  |
| `BETTER_AUTH_URL`      | Origin serving the app (`http://localhost:8888`) |
| `GOOGLE_CLIENT_ID`     | Google OAuth web client ID                       |
| `GOOGLE_CLIENT_SECRET` | Google OAuth web client secret                   |

Create the Google OAuth client in Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web application). Authorized redirect URIs:

- `http://localhost:8888/api/auth/callback/google`
- `https://<your-site>.netlify.app/api/auth/callback/google`

## Development

```bash
pnpm dev
```

`netlify dev` serves the SPA, proxies the server, and starts the local Netlify Database. The Vite server alone does not run the Netlify Server.

Apply migrations to the local database when the schema changes:

```bash
pnpm db:generate   # write a new migration from packages/db/src/schema.ts
pnpm db:apply      # apply pending migrations locally
```

## API

All item routes require a Better Auth session; without one they return `401`.

| Route                          | Methods  | Purpose                                       |
| ------------------------------ | -------- | --------------------------------------------- |
| `/api/items?kind=task`         | `GET`    | List items of one kind                        |
| `/api/items`                   | `POST`   | Create a task, habit, or event                |
| `/api/items/:id`               | `PATCH`  | Update fields (title, dates, notes, complete) |
| `/api/items/:id`               | `DELETE` | Delete an item and its check-ins              |
| `/api/items/:id/checkins`      | `POST`   | Check in a habit (`{ "day": "YYYY-MM-DD" }`)  |
| `/api/items/:id/checkins/:day` | `DELETE` | Remove a check-in                             |
| `/api/items/:id/ics`           | `GET`    | Download one event as `.ics`                  |
| `/api/events/export`           | `GET`    | Download every event as `.ics`                |
| `/api/events/import`           | `POST`   | Import `.ics` text (`{ "ics": "..." }`)       |

ICS support is manual: nothing subscribes to or watches a calendar. Imports deduplicate events by `UID` per user. Timezone-qualified (`TZID`) and floating times are treated as UTC; all-day events are supported.

## Checks

```bash
pnpm typecheck
pnpm test
```

Tests start a real local Postgres with `@netlify/database-dev`, apply the migrations, and cover auth wiring, item CRUD and ownership, habit check-ins, ICS import deduplication, plus unit tests for the ICS parser/builder and validation schemas.

## Notes

- Netlify Server is in Early Access and requires Node.js 24 or later on the build.
- Netlify Database is provisioned by installing `@netlify/database`; migrations are applied automatically during deploys.
- The database client uses the long-lived Postgres driver (`NETLIFY_DB_DRIVER=server`) because the API runs on Netlify Server.
- The site is not linked yet. Link it with `netlify link` when you are ready to deploy.
