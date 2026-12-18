-- 0001_tasks.sql — the `tasks` table, its security rules, and PowerSync replication.
-- Paste into Supabase → SQL Editor → Run. Safe to run once on a fresh project.

-- 1) The table ---------------------------------------------------------------
create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 500),
  status      text not null default 'inbox' check (status in ('inbox', 'today', 'done', 'someday')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz            -- null = not deleted ("soft delete", so deletes sync too)
);

create index tasks_user_id_idx on public.tasks (user_id);

-- 2) Keep updated_at correct on every change -----------------------------------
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

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- 3) Row-level security: each user can only see and change their own rows -------
alter table public.tasks enable row level security;

revoke all on public.tasks from anon;   -- signed-out visitors get nothing
grant select, insert, update, delete on public.tasks to authenticated;

create policy "Users manage their own tasks"
  on public.tasks
  for all
  to authenticated
  using (user_id = (select auth.uid()))        -- which rows you can read/update/delete
  with check (user_id = (select auth.uid()));  -- you can't write rows for someone else

-- 4) PowerSync replication ----------------------------------------------------
-- PowerSync reads changes through a Postgres "publication" that MUST be named `powersync`.
-- Only the tasks table is published (add new tables here in later migrations).
create publication powersync for table public.tasks;
