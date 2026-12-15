# The Daily Mi

Netlify project: Vite + React SPA with TanStack Router, shadcn/ui on Base UI, Better Auth with Google and email/password sign-in, Netlify Server, and Netlify Database.

## Stack

- **Frontend** — React 19, Vite, TypeScript, Tailwind CSS v4, shadcn/ui (Base UI), TanStack Router, TanStack Query
- **Backend** — Netlify Server (`netlify/server/index.ts`), Better Auth under `/api/auth/*`
- **Database** — Netlify Database with Drizzle ORM; migrations in `netlify/database/migrations`
- **Workspace** — pnpm; app in `apps/web`, schema/client in `packages/db`

## Setup

```bash
pnpm install
cp .env.example .env
```

Fill in `.env`:

| Variable                             | Purpose                                                       |
| ------------------------------------ | ------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`                 | Session signing secret (`openssl rand -hex 32`)               |
| `BETTER_AUTH_URL`                    | Origin serving the app (`http://localhost:8888`)              |
| `GOOGLE_CLIENT_ID`                   | Google OAuth web client ID                                    |
| `GOOGLE_CLIENT_SECRET`               | Google OAuth web client secret                                |
| `CLOUDFLARE_TURNSTILE_SECRET_KEY`    | Turnstile secret key; unset skips Turnstile                    |
| `VITE_CLOUDFLARE_TURNSTILE_SITE_KEY` | Turnstile site key exposed to the browser                      |

When `CLOUDFLARE_TURNSTILE_SECRET_KEY` is set, sign-in and mutation requests require a Cloudflare Turnstile token. When it is unset, Turnstile is skipped; database rate limiting still applies. For local development with Turnstile enabled, use Cloudflare's always-pass test keys: site key `1x00000000000000000000AA`, secret key `1x0000000000000000000000000000000AA`. Create a Turnstile widget in Cloudflare Dashboard → Turnstile for production and restrict it to the site hostname.

Create the Google OAuth client in Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web application). Authorized redirect URIs:

- `http://localhost:8888/api/auth/callback/google`
- `https://<your-site>.netlify.app/api/auth/callback/google`

## Development

```bash
pnpm dev
```

`netlify dev` serves the SPA, proxies the server, and starts the local Netlify Database.

Apply migrations to the local database when the schema changes:

```bash
pnpm db:generate   # write a new migration from packages/db/src/schema.ts
pnpm db:apply      # apply pending migrations locally
```

## Checks

```bash
pnpm typecheck
pnpm test
```

Tests start a real local Postgres with `@netlify/database-dev`, apply the migrations, and cover auth wiring, HTTP routes, and domain services.

## Notes

- Netlify Server is in Early Access and requires Node.js 24 or later on the build.
- Netlify Database is provisioned by installing `@netlify/database`; migrations are applied automatically during deploys.
- The database client uses the long-lived Postgres driver (`NETLIFY_DB_DRIVER=server`) because the API runs on Netlify Server.
