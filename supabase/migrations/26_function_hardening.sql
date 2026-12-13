-- =============================================================================
-- ECYR English platform — tighten who may call database functions
-- -----------------------------------------------------------------------------
-- Runs after 24_usage_by_student.sql (25 is left for 25_class_usage.sql). Safe to re-run. Does not touch table data
-- and does not change any row-level security policy.
--
-- WHY
--   Postgres lets every role (PUBLIC, so also the anonymous `anon` key) execute a
--   new function unless told otherwise. All of these functions already refuse a
--   visitor who is not signed in, so nothing leaked. This migration simply closes
--   the door one step earlier, as Supabase's security advisor recommends:
--
--   * Class/teacher actions the app only calls while signed in: callable by
--     `authenticated` only.
--   * Internal helpers that only run inside other SECURITY DEFINER functions
--     (they run as the owner, so they keep working): no API role may call them.
--   * Trigger functions: no API role may call them. Postgres does not check
--     EXECUTE when a trigger fires, so sign-up (handle_new_user) and the guards
--     on homework/feedback/notes/tasks keep working exactly as before.
--
-- LEFT AS THEY ARE ON PURPOSE
--   * Functions used inside RLS policies (is_my_student, is_teacher,
--     history_visible_to, in_class_of, can_see_assignment, owns_assignment,
--     audio_library_owner, class_wars_is_teacher): a policy calls them for every
--     query, so `anon` must keep EXECUTE or its queries would error instead of
--     returning zero rows.
--   * check_teacher_invite: the sign-up screen checks a teacher code before the
--     account exists (anon). Codes have ~10^12 combinations.
--
-- Tested on a local copy of the full schema (setup.sql) with students, teachers,
-- the owner and anon: sign-up, joining a class, AI usage, teacher codes and the
-- guards behave the same; anon calls to the listed functions now get 42501.
-- =============================================================================

do $$
declare
  f text;
  -- signed-in actions (the app calls these through supabase.rpc / Edge Functions)
  signed_in text[] := array[
    'public.bump_ai_usage(integer)',
    'public.can_see_my_history()',
    'public.join_class(text)',
    'public.leave_class()',
    'public.regenerate_class_code()',
    'public.remove_student(uuid)',
    'public.set_class_history(boolean)',
    'public.set_student_history(uuid, boolean)'
  ];
  -- only ever called from inside other SECURITY DEFINER functions
  internal text[] := array[
    'public.new_class_code()',
    'public.norm_teacher_invite(text)'
  ];
  -- trigger functions
  triggers text[] := array[
    'public.handle_new_user()',
    'public.feedback_student_guard()',
    'public.homework_student_guard()',
    'public.assignment_status_guard()',
    'public.assignments_touch()',
    'public.portfolio_touch()',
    'public.student_notes_guard()'
  ];
begin
  foreach f in array signed_in loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon', f);
      execute format('grant execute on function %s to authenticated, service_role', f);
    end if;
  end loop;

  foreach f in array internal || triggers loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', f);
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;
