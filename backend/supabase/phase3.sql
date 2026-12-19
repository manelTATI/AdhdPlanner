-- Phase 3 additions. Run once in the Supabase SQL Editor, after schema.sql.
-- Safe to run again: everything checks whether it already exists.

-- 1) A breathing pause is a win too (+5) -------------------------------------------------
alter table public.points_log drop constraint if exists points_log_reason_check;
alter table public.points_log add constraint points_log_reason_check
  check (reason in ('task', 'step', 'focus', 'start', 'relax'));

-- 2) Moods from the Relax tab ("How do you feel now?") -----------------------------------
create table if not exists public.moods (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mood        text not null check (mood in ('stressed', 'okay', 'better', 'calm')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- 3) Chat with Mochi (the app keeps the last 50) ----------------------------------------
create table if not exists public.chat_messages (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role        text not null check (role in ('user', 'mochi')),
  text        text not null check (char_length(text) between 1 and 2000),
  ideas       jsonb not null default '[]'::jsonb,  -- Mochi's task ideas, and which ones you added
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create index if not exists moods_user_updated_idx         on public.moods (user_id, updated_at);
create index if not exists chat_messages_user_updated_idx on public.chat_messages (user_id, updated_at);

-- Same rules as every other table: you can only see and change your own rows.
do $$
declare t text;
begin
  foreach t in array array['moods', 'chat_messages'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before insert or update on public.%I
                    for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    execute format('drop policy if exists "Read own rows" on public.%I', t);
    execute format('create policy "Read own rows" on public.%I for select to authenticated
                    using (user_id = (select auth.uid()))', t);
    execute format('drop policy if exists "Add own rows" on public.%I', t);
    execute format('create policy "Add own rows" on public.%I for insert to authenticated
                    with check (user_id = (select auth.uid()))', t);
    execute format('drop policy if exists "Change own rows" on public.%I', t);
    execute format('create policy "Change own rows" on public.%I for update to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('drop policy if exists "Delete own rows" on public.%I', t);
    execute format('create policy "Delete own rows" on public.%I for delete to authenticated
                    using (user_id = (select auth.uid()))', t);

    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
