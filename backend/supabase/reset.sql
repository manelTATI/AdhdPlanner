-- Run this ONCE before schema.sql if your project already has the old Phase 0 setup
-- (error "relation tasks already exists"), or after a half-finished run of schema.sql.
-- It deletes the app's tables and everything in them. Your login account stays.
-- The tasks on your phone and laptop are saved on those devices: they are uploaded again
-- the first time you log in after setup.

-- Old Phase 0 (PowerSync) pieces.
drop publication if exists powersync;

-- App tables (old and new). "cascade" also removes their rules and triggers.
drop table if exists
  public.points_log,
  public.focus_sessions,
  public.thoughts,
  public.steps,
  public.tasks,
  public.profiles
  cascade;

-- The old read-only PowerSync database user, if it was created.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'powersync_role') then
    execute 'revoke all on schema public from powersync_role';
    execute 'drop role powersync_role';
  end if;
end;
$$;

-- Photo rules from a half-finished schema.sql run (the avatars bucket itself is kept).
drop policy if exists "Read own avatar" on storage.objects;
drop policy if exists "Add own avatar" on storage.objects;
drop policy if exists "Replace own avatar" on storage.objects;
drop policy if exists "Remove own avatar" on storage.objects;
