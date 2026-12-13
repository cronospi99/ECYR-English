-- =============================================================================
-- ECYR English platform — time of use for the teacher's own class
-- -----------------------------------------------------------------------------
-- Runs after 23_usage_analytics.sql (needs usage_events). Safe to re-run.
-- Additive only: creates one read function, changes no table and no data.
--
-- WHAT IT DOES
--   * class_usage(p_days)  one row per student OF THE CALLER (main class or
--     shared, same rule as is_my_student): minutes in the last 7 days, minutes
--     and active days in the last p_days (max 90), and last use.
--     Backs the "Insights" tab of the teacher room and the Excel export.
--
-- PRIVACY: returns only totals for the caller's own students. No feature names,
-- no e-mails, no events. Students and other teachers get an empty result.
-- =============================================================================

drop function if exists public.class_usage(int);
create function public.class_usage(p_days int default 30)
returns table (user_id uuid, minutes7 numeric, minutes numeric, active_days bigint, last_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days int := greatest(7, least(coalesce(p_days, 30), 90));
begin
  if not public.is_teacher() then
    return;
  end if;
  return query
    select e.user_id,
           round(coalesce(sum(e.seconds) filter (where e.created_at >= now() - interval '7 days'), 0) / 60.0, 1),
           round(coalesce(sum(e.seconds), 0) / 60.0, 1),
           count(distinct (e.created_at at time zone 'America/Bogota')::date),
           max(e.created_at)
      from public.usage_events e
     where e.created_at >= now() - make_interval(days => v_days)
       and e.user_id in (
         select p.id from public.profiles p
          where p.role = 'student' and p.id <> auth.uid() and public.is_my_student(p.id)
       )
     group by e.user_id;
end;
$$;

revoke all on function public.class_usage(int) from public, anon;
grant execute on function public.class_usage(int) to authenticated;

notify pgrst, 'reload schema';
