# ADHD Planner — Phase 0 (sync proof)

Expo (SDK 58) + Expo Router + PowerSync + Supabase. Runs on iPhone (Expo Go) and in the browser.

## How the pieces fit
```
Phone / Browser ──writes──▶ local SQLite (instant, works offline)
        │                         │
        │                  PowerSync SDK uploads changes ──▶ Supabase (Postgres + RLS)
        │                                                        │
        └──◀── PowerSync service streams YOUR rows back ◀── reads changes (publication "powersync")
```

## One-time setup

### 1. Supabase (database + login)
1. supabase.com → New project. Save the database password somewhere safe.
2. **SQL Editor** → New query → paste `backend/supabase/migrations/0001_tasks.sql` → **Run**.
3. Open `backend/supabase/migrations/0002_powersync_role.sql`, copy it into a new query,
   replace `CHANGE_ME` with a long random password **in the editor only** (don't save it in the file) → **Run**.
4. **Authentication → URL Configuration**: Site URL = `http://localhost:8081`.
   Redirect URLs: `http://localhost:8081` (web) and `exp://**` (phone link opens Expo Go).
   ⚠️ Remove `exp://**` before real users get the app (use the `adhdplanner://` scheme instead).
5. (Optional) Email templates are locked without custom SMTP. With SMTP set up, you can add
   `{{ .Token }}` to the Magic Link email so the in-app code box works too.
6. **Project Settings → API keys**: copy the Project URL and the **anon / publishable** key.

### 2. PowerSync (sync service)
1. dashboard.powersync.com → create a project + instance.
2. **Database Connection** → Postgres: paste Supabase's **Direct connection** string
   (Supabase → Connect → Direct), set user `powersync_role` + the password from step 1.3,
   SSL `verify-full` → Test → Save.
3. **Client Auth** → turn on **Use Supabase Auth** → Save and Deploy.
4. **Sync Streams** → paste `backend/powersync/sync-config.yaml` → Validate → Deploy.
5. Copy the instance URL.

### 3. Local `.env`
Fill in `.env` (already created from `.env.example`, ignored by git):
```
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
EXPO_PUBLIC_POWERSYNC_URL=https://xxxx.powersync.journeyapps.com
```
Never put the service_role key or any database password here.

## Run
- Laptop: `npx expo start --web` → http://localhost:8081
- iPhone: install **Expo Go**, run `npx expo start`, scan the QR with the Camera app
  (same Wi-Fi; otherwise `npx expo start --tunnel`).

## Notes
- Expo Go uses PowerSync's alpha in-memory SQLite: phone data is lost when the app is fully closed
  (it re-downloads on next sign-in). A development build (`eas build --profile development`,
  needs a paid Apple account for iPhone) switches to real SQLite automatically.
- `npm install` re-copies PowerSync's web worker into `public/@powersync/` (postinstall).
