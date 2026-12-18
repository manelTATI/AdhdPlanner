-- 0002_powersync_role.sql — a read-only database user for the PowerSync service.
-- BEFORE running: replace CHANGE_ME with a long random password (e.g. from a password manager).
-- Do NOT save the real password in this file or commit it. You will paste it only into
-- the PowerSync dashboard.
--
-- REPLICATION  = may read the change stream
-- BYPASSRLS    = needs to see every user's rows to sort them into per-user buckets
--                (PowerSync itself then only sends each user their own rows)
-- SELECT only  = can never write or delete anything

create role powersync_role with replication bypassrls login password 'CHANGE_ME';

grant usage on schema public to powersync_role;
grant select on public.tasks to powersync_role;
-- Later tables: add `grant select on public.<table> to powersync_role;` in their migration.
