-- =============================================================================
-- ECYR English platform — Class Wars: history of class reports
-- -----------------------------------------------------------------------------
-- Runs after 01–29. Safe to re-run: create-if-not-exists / drop-then-create /
-- create-or-replace throughout, inside one transaction (if anything fails,
-- nothing changes). It does not touch any existing table or row.
--
-- WHY THIS FILE EXISTS
-- When a Class Wars match ends, the teacher's screen shows a report: which
-- questions the class missed and who could use a hand. Without this table the
-- last reports stay only in the browser where the match was played. With it,
-- they follow the teacher's account to any device:
--
--   class_wars_reports   one row per match (same id as the match): mode,
--                        source of the questions, group result, and the report
--                        itself (≤ 200 KB). The newest 200 per teacher are kept.
--
-- WHO CAN DO WHAT
--   teacher    reads and deletes their OWN reports; saves through
--              save_class_wars_report(), which checks the role and the limits
--   student    nothing (cannot see any report, not even about themselves)
--   anon       nothing
-- =============================================================================

begin;

do $$
begin
  if to_regprocedure('public.class_wars_is_teacher()') is null then
    raise exception 'Run 20_class_wars.sql first (or use supabase/setup.sql, which includes everything).';
  end if;
end;
$$;

create table if not exists public.class_wars_reports (
  id          uuid primary key,
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  mode        text not null,
  source      text not null default '',
  players     int  not null default 0,
  answers     int  not null default 0,
  pct         int  not null default 0,
  report      jsonb not null,
  created_at  timestamptz not null default now()
);

alter table public.class_wars_reports drop constraint if exists class_wars_reports_ok;
alter table public.class_wars_reports
  add constraint class_wars_reports_ok check (
    mode in ('classic', 'race', 'climb', 'paint', 'kb')
    and char_length(source) <= 120
    and players between 0 and 200 and answers >= 0 and pct between 0 and 100
    and jsonb_typeof(report) = 'object' and octet_length(report::text) <= 200000
  );

create index if not exists class_wars_reports_teacher_idx on public.class_wars_reports(teacher_id, created_at desc);

alter table public.class_wars_reports enable row level security;
revoke all on public.class_wars_reports from anon, authenticated;
grant select on public.class_wars_reports to authenticated;

drop policy if exists class_wars_reports_own_read on public.class_wars_reports;
create policy class_wars_reports_own_read on public.class_wars_reports
  for select to authenticated
  using (teacher_id = auth.uid() and public.class_wars_is_teacher());

-- Save the report of one of my matches (saving the same match again replaces it).
create or replace function public.save_class_wars_report(
  p_id      uuid,
  p_mode    text,
  p_source  text,
  p_players int,
  p_answers int,
  p_pct     int,
  p_report  jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not public.class_wars_is_teacher() then
    raise exception 'Only teachers can save Class Wars reports.' using errcode = '42501';
  end if;
  insert into public.class_wars_reports as r (id, teacher_id, mode, source, players, answers, pct, report)
  values (p_id, auth.uid(), p_mode, left(coalesce(p_source, ''), 120), p_players, p_answers, p_pct, p_report)
  on conflict (id) do update
     set mode = excluded.mode, source = excluded.source, players = excluded.players,
         answers = excluded.answers, pct = excluded.pct, report = excluded.report
   where r.teacher_id = auth.uid();
  delete from public.class_wars_reports
   where teacher_id = auth.uid()
     and id not in (select id from public.class_wars_reports where teacher_id = auth.uid() order by created_at desc, id limit 200);
end;
$$;

create or replace function public.delete_class_wars_report(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from public.class_wars_reports where id = p_id and teacher_id = auth.uid();
end;
$$;

revoke all on function public.save_class_wars_report(uuid, text, text, int, int, int, jsonb) from public, anon;
revoke all on function public.delete_class_wars_report(uuid)                                 from public, anon;
grant execute on function public.save_class_wars_report(uuid, text, text, int, int, int, jsonb) to authenticated;
grant execute on function public.delete_class_wars_report(uuid)                                 to authenticated;

commit;
