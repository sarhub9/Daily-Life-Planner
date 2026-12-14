# Clerk (web only)

Mobile is unchanged. The web app uses [Clerk](https://clerk.com) for sign-in; app data still lives in Postgres and is keyed by the existing `User.id`. Clerk users are linked via `User.clerkUserId` and `externalId` (= Prisma user id).

## 1. CLI login and keys (run in **your** terminal)

Dashboard sign-in does **not** log in the agent/CLI. In `web/`:

```bash
npx -y clerk@latest auth login
```

Wait until the terminal prints success (do not close it right after the browser opens).

```bash
npx -y clerk@latest link --app app_3NL8VjUWqjI6nVDTJfTK1N6olbL
npx -y clerk@latest env pull
```

Add a webhook signing secret from the [Clerk Dashboard](https://dashboard.clerk.com) → Webhooks → endpoint `https://<your-host>/api/webhooks/clerk` (use a tunnel for local dev):

```env
CLERK_WEBHOOK_SIGNING_SECRET=whsec_...
```

## 2. Database

```bash
npm run db:push
```

## 3. Import existing users (passwords)

Export from Postgres:

```bash
npx tsx scripts/export-users-clerk-migrate.ts
```

Preview import (after CLI login):

```bash
npx -y clerk@latest migrate import .clerk/dlp-users-export.json --source scripts/clerk-migrate-source.mjs --dry-run
```

Review the CLI output, then run the same command with `--yes` when you agree.

## 4. Verify

```bash
npx -y clerk@latest doctor
npm run dev
```

Sign in at `/sign-in`. Existing users should use the same email/password after import.

## 5. Mobile

The Expo app still expects the old JWT API. Wire it to Clerk when the mobile codebase is updated (`@clerk/expo`, same application).