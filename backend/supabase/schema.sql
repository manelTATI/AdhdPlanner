-- ADHD Planner, Phase 2 database.
-- Paste all of this into Supabase → SQL Editor → New query → Run. Run it once on a fresh project.
--
-- Every table has: id (uuid), user_id (the owner), created_at, updated_at.
-- deleted_at marks a deleted row instead of erasing it, so a delete on one device
-- reaches your other devices too.

-- 0) Shared helper: the server sets updated_at on every change ----------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1) Tables -------------------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key,                      -- same as user_id: one profile per person
  user_id            uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  name               text not null default '' check (char_length(name) <= 60),
  avatar_url         text,                                  -- path in the private "avatars" bucket
  points             int not null default 0 check (points >= 0),
  level              int not null default 1 check (level >= 1),
  nudge_frequency    text not null default 'a_little' check (nudge_frequency in ('rarely', 'a_little', 'off')),
  quiet_start        text not null default '22:00' check (quiet_start ~ '^[0-2][0-9]:[0-5][0-9]$'),
  quiet_end          text not null default '08:00' check (quiet_end ~ '^[0-2][0-9]:[0-5][0-9]$'),
  seen_welcome_guide boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (id = user_id)
);

create table public.tasks (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 500),
  emoji       text not null default '✨' check (char_length(emoji) <= 16),
  tag         text not null default 'easy' check (tag in ('study', 'work', 'home', 'easy')),
  list        text not null default 'today' check (list in ('today', 'someday')),
  done_at     timestamptz,
  sort_order  double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.steps (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id     uuid not null,
  text        text not null check (char_length(text) between 1 and 500),
  done_at     timestamptz,
  sort_order  double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.thoughts (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 500),
  task_id     uuid,                                         -- set when made into a task
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.focus_sessions (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id      uuid,
  minutes      int not null check (minutes between 0 and 1440),
  kind         text not null check (kind in ('25', '2')),
  finished_at  timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

-- Points only go up: every row is positive. Undoing a task marks that task's own +10 as deleted.
-- reason 'start' = points carried over from before sync existed.
create table public.points_log (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      int not null check (amount > 0),
  reason      text not null check (reason in ('task', 'step', 'focus', 'start')),
  ref_id      uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- Fast "what changed since…" lookups for each person.
create index tasks_user_updated_idx          on public.tasks (user_id, updated_at);
create index steps_user_updated_idx          on public.steps (user_id, updated_at);
create index thoughts_user_updated_idx       on public.thoughts (user_id, updated_at);
create index focus_sessions_user_updated_idx on public.focus_sessions (user_id, updated_at);
create index points_log_user_updated_idx     on public.points_log (user_id, updated_at);

-- 2) updated_at triggers + row-level security on every table --------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles', 'tasks', 'steps', 'thoughts', 'focus_sessions', 'points_log'] loop
    execute format('create trigger %I before insert or update on public.%I
                    for each row execute function public.set_updated_at()', t || '_set_updated_at', t);

    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    -- You can only SEE your own rows.
    execute format('create policy "Read own rows" on public.%I for select to authenticated
                    using (user_id = (select auth.uid()))', t);
    -- You can only ADD rows that belong to you.
    execute format('create policy "Add own rows" on public.%I for insert to authenticated
                    with check (user_id = (select auth.uid()))', t);
    -- You can only CHANGE your own rows, and you cannot hand them to someone else.
    execute format('create policy "Change own rows" on public.%I for update to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    -- You can only DELETE your own rows.
    execute format('create policy "Delete own rows" on public.%I for delete to authenticated
                    using (user_id = (select auth.uid()))', t);

    -- Live updates: send changes to your other devices within seconds (still filtered by the rules above).
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end;
$$;

-- 3) Profile pictures: a private bucket, one folder per person -------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', false)
on conflict (id) do nothing;

-- Only you can see, add, replace or remove files in your own folder: avatars/<your user id>/...
create policy "Read own avatar" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Add own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Replace own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Remove own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
