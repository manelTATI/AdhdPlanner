# ADHD Planner

Expo (SDK 58) + Expo Router + Supabase. Runs on iPhone (Expo Go) and in the browser.

```
 Phone / laptop                                     Supabase
 ┌──────────────────────────┐   upload changes   ┌──────────────────────────────┐
 │ app reads & writes the   │ ─────────────────▶ │ Postgres + row-level security │
 │ local store first        │ ◀───────────────── │ (each person: own rows only)  │
 │ (works offline)          │  changes + live    │ Realtime · Auth · Storage     │
 └──────────────────────────┘     pings          └──────────────────────────────┘
```

The app never waits on the network. Changes are saved on the device and uploaded in the
background (`src/data/sync.ts`); Supabase Realtime tells your other devices within seconds.
Without keys in `.env`, the app simply stays on this device.

## One-time setup

### 1. Supabase project
1. supabase.com → **New project** (any name, a strong database password, the region nearest you).
2. **SQL Editor** → **New query** → paste all of `backend/supabase/schema.sql` → **Run**.
   It creates the 6 tables, their security rules, live updates and the private `avatars` bucket.
   If it says **relation "tasks" already exists** (left from the old PowerSync setup), first run
   `backend/supabase/reset.sql` in a new query, then run `schema.sql` again.
3. **Authentication → Sign In / Providers → Email**: turn **Confirm email** off, so people can create
   an account with an email and a password and start right away (no email is sent).
   In **URL Configuration**, set **Site URL** to the live app: `https://adhdplanner-kappa.vercel.app`.
4. **Project Settings → API** (or the **Connect** button): copy the **Project URL** and the
   **anon / publishable** key. Never the `service_role` / secret key.

5. **Calendar and Mochi's daily limit**: run `backend/supabase/phase3.sql`, then `backend/supabase/phase4.sql`
   the same way. They only add things; your data stays as it is. Until `phase4.sql` has run, the calendar
   works but stays on each device.

### 2. `.env`
Copy `.env.example` to `.env` and fill in the two values, then restart `npx expo start`.

## Run
```bash
npx expo start          # press w for the browser, or scan the QR code with Expo Go
```
Your phone and laptop must be on the same Wi-Fi for Expo Go.

## Mochi's AI
Mochi uses **Cloudflare Workers AI** (`@cf/google/gemma-4-26b-a4b-it`). Only the server function `api/chat.ts`
calls it; the app talks to that function through `src/lib/ai.ts`.
- Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in **Vercel → Settings → Environment Variables**.
  Never with the `EXPO_PUBLIC_` prefix, never in git.
- You must be logged in. Each person has 40 messages a day (`DAILY_LIMIT` in `api/chat.ts`).
- The AI only suggests. The app's own code (`src/data/mochiOps.ts`, `src/data/planRules.ts`) checks dates, overlaps
  and exams, and asks you before deleting or changing more than 3 things.
- Anything about medication is taken out before a message leaves the device (`src/data/private.ts`).
  A photo can't be checked that way, so don't send photos of prescriptions.
- Without AI (no key, limit reached, offline) everything else works, including **Fix my day** on the Calendar.

Tests (no key or network needed):
```bash
node --no-warnings scripts/test-api-chat.ts
node --no-warnings --import ./scripts/ts-imports.mjs scripts/test-mochi-ops.ts
node --no-warnings --import ./scripts/ts-imports.mjs scripts/test-plan-rules.ts
node --no-warnings --import ./scripts/ts-imports.mjs scripts/test-reminders.ts
```

## Security rules (row-level security)
Every table has 4 rules, all based on `user_id = auth.uid()` (the logged-in person):
- **Read own rows**: you can only see rows that belong to you.
- **Add own rows**: you can only add rows marked as yours.
- **Change own rows**: you can only change your own rows, and can't give them to someone else.
- **Delete own rows**: you can only delete your own rows.
Logged-out visitors get no access at all. Photos live in `avatars/<your user id>/`, and only
you can read or change that folder.
