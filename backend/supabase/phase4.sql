-- Phase 4: the calendar, and a daily limit for Mochi's AI.
-- Run once in the Supabase SQL Editor, after schema.sql and phase3.sql.
-- Safe to run again, and it never touches your existing tables or data.

-- 1) Calendar: exams, events, study blocks, the day a task is for, and the main task of a day ---------------------
create table if not exists public.calendar_items (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('exam', 'event', 'study', 'task', 'main')),
  title       text not null check (char_length(title) between 1 and 500),
  subject     text not null default '' check (char_length(subject) <= 60),
  color       int  not null default -1,                     -- one colour per subject; -1 = none
  date        date not null,
  start_time  text check (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  end_time    text check (end_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  task_id     uuid,
  done_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
-- If you already ran an earlier version of this file: allow the main task of the day too.
alter table public.calendar_items drop constraint if exists calendar_items_kind_check;
alter table public.calendar_items add constraint calendar_items_kind_check
  check (kind in ('exam', 'event', 'study', 'task', 'main'));
create index if not exists calendar_items_user_updated_idx on public.calendar_items (user_id, updated_at);

drop trigger if exists calendar_items_set_updated_at on public.calendar_items;
create trigger calendar_items_set_updated_at before insert or update on public.calendar_items
  for each row execute function public.set_updated_at();

-- Same rules as every other table: you can only see and change your own rows.
alter table public.calendar_items enable row level security;
revoke all on public.calendar_items from anon;
grant select, insert, update, delete on public.calendar_items to authenticated;

drop policy if exists "Read own rows" on public.calendar_items;
create policy "Read own rows" on public.calendar_items for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "Add own rows" on public.calendar_items;
create policy "Add own rows" on public.calendar_items for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "Change own rows" on public.calendar_items;
create policy "Change own rows" on public.calendar_items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Delete own rows" on public.calendar_items;
create policy "Delete own rows" on public.calendar_items for delete to authenticated
  using (user_id = (select auth.uid()));

-- 2) How many times each person used Mochi's AI today -------------------------------------
-- Nobody can read or change this table from the app; only the function below adds to it.
create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,
  count    int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Adds 1 for the logged-in person and gives back today's total (the day changes at 00:00 UTC, like Cloudflare's).
create or replace function public.use_mochi_message()
returns int
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_usage as u (user_id, day, count)
  values (auth.uid(), (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set count = u.count + 1
  returning u.count;
$$;
revoke all on function public.use_mochi_message() from public, anon;
grant execute on function public.use_mochi_message() to authenticated;
