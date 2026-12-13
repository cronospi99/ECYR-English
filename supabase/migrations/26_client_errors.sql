-- =============================================================================
-- ECYR English platform — error log (owner-only panel)
-- -----------------------------------------------------------------------------
-- Runs after 01–24. Safe to re-run.
--
-- WHAT IT DOES
--   * client_errors: one row per error the app hits in someone's browser (a
--     JavaScript error, a failed promise, a page that crashed, an error inside a
--     game). The browser only INSERTS rows; nobody can read, change or delete
--     them through the API.
--   * client_errors_summary(p_days): the same errors grouped by message, for
--     /admin/stats → "Errores". Only the platform owner (platform_admins, see
--     15_teacher_invites.sql) can run it.
--
-- PRIVACY: the error message, the page address (without ?query or #hash), the
-- browser name and the build id. No e-mails, no text written by students.
-- user_id is kept so the owner can count how many people hit an error.
--
-- RETENTION (optional, run by hand or schedule it with pg_cron):
--   delete from public.client_errors where created_at < now() - interval '90 days';
-- =============================================================================

-- ============================================================== 1. TABLE ====
create table if not exists public.client_errors (
  id          bigserial primary key,
  user_id     uuid default auth.uid() references auth.users on delete set null,
  kind        text not null
              constraint client_errors_kind check (kind in ('error', 'rejection', 'route', 'game')),
  message     text not null
              constraint client_errors_message_len check (char_length(message) between 1 and 500),
  stack       text
              constraint client_errors_stack_len check (stack is null or char_length(stack) <= 4000),
  path        text
              constraint client_errors_path_len check (path is null or char_length(path) <= 300),
  release     text
              constraint client_errors_release_len check (release is null or char_length(release) <= 40),
  browser     text
              constraint client_errors_browser_len check (browser is null or char_length(browser) <= 300),
  created_at  timestamptz not null default now()
);

create index if not exists client_errors_created_idx on public.client_errors (created_at);

-- ================================================================= 2. RLS ====
alter table public.client_errors enable row level security;

-- Signed-out visitors can report too (errors often happen before signing in);
-- a signed-in user can only write rows with their own id.
drop policy if exists client_errors_insert on public.client_errors;
create policy client_errors_insert on public.client_errors
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
-- No SELECT / UPDATE / DELETE policies on purpose: reads go through the function below.

revoke all on public.client_errors from public, anon, authenticated;
grant insert on public.client_errors to anon, authenticated;
grant usage on sequence public.client_errors_id_seq to anon, authenticated;

-- ========================================================== 3. SUMMARY ====
create or replace function public.client_errors_summary(p_days int default 7)
returns table (
  message text, kind text, events bigint, users bigint,
  first_at timestamptz, last_at timestamptz, path text, release text, browser text, stack text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Only the platform owner can read the error log.' using errcode = '42501';
  end if;
  return query
    select e.message,
           e.kind,
           count(*),
           count(distinct e.user_id),
           min(e.created_at),
           max(e.created_at),
           (array_agg(e.path order by e.created_at desc))[1],
           (array_agg(e.release order by e.created_at desc))[1],
           (array_agg(e.browser order by e.created_at desc))[1],
           (array_agg(e.stack order by e.created_at desc) filter (where e.stack is not null))[1]
      from public.client_errors e
     where e.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 7), 365)))
     group by e.message, e.kind
     order by max(e.created_at) desc
     limit 200;
end;
$$;

revoke all on function public.client_errors_summary(int) from public, anon;
grant execute on function public.client_errors_summary(int) to authenticated;
