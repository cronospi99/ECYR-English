#!/usr/bin/env bash
# Called by run.sh (needs $PSQL pointing at the seeded test database).
O=00000000-0000-0000-0000-0000000000a0; T1=00000000-0000-0000-0000-0000000000a1; T2=00000000-0000-0000-0000-0000000000a2
S1=00000000-0000-0000-0000-0000000000b1; S2=00000000-0000-0000-0000-0000000000b2
A=authenticated
FAILS=0

run_as() { # role sub sql -> output (always rolled back)
  $PSQL 2>&1 <<SQL
\set ON_ERROR_STOP on
begin;
set local role $1;
select set_config('request.jwt.claim.sub', '$2', true) \g /dev/null
$3;
rollback;
SQL
}

# An attack must fail: an error, or 0 rows changed/visible, or false.
try() { # desc role sub sql
  local out res
  out=$(run_as "$2" "$3" "$4")
  if echo "$out" | grep -q "ERROR"; then res="bloqueado ($(echo "$out" | grep -m1 ERROR | sed 's/^.*ERROR: *//' | cut -c1-70))"
  elif echo "$out" | grep -q "(1 row)" && echo "$out" | grep -Eq "^ *(f|0) *$"; then res="bloqueado (0 filas / falso)"
  else res="PERMITIDO <<<"; FAILS=$((FAILS+1)); fi
  printf '  %-58s %s\n' "$1" "$res"
}

# A normal flow must succeed.
ok() { # desc role sub sql
  local out
  out=$(run_as "$2" "$3" "$4")
  if echo "$out" | grep -q ERROR; then printf '  %-58s FALLA: %s\n' "$1" "$(echo "$out" | grep -m1 ERROR)"; FAILS=$((FAILS+1));
  else printf '  %-58s ok\n' "$1"; fi
}

# Every row a role can read must mention one of the allowed ids.
noleak() { # desc role sub allowed-regex
  local t q out bad
  for t in $($PSQL -At -c "select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' order by 1") storage.objects; do
    case $t in storage.*) q=$t;; *) q=public.$t;; esac
    out=$(run_as "$2" "$3" "select row_to_json(zz_)::text from $q zz_")
    bad=$(echo "$out" | grep '^ *{' | grep -Evc "$4" || true)
    if [ "$bad" -gt 0 ]; then printf '  %-58s FUGA: %s filas ajenas en %s\n' "$1" "$bad" "$t"; FAILS=$((FAILS+1)); fi
  done
  printf '  %-58s ok\n' "$1"
}

echo "Lecturas (nadie ve filas ajenas):"
noleak "Visitante sin sesión" anon "" "NOMATCH^"
noleak "Alumno S1" $A $S1 "0000000000b1|0000000000a1"
noleak "Docente T1" $A $T1 "0000000000b1|0000000000a1"

echo "Ataques (deben fallar):"
try "S1 sube su rol a teacher (update)" $A $S1 "with zz as (update public.profiles set role='teacher' where id='$S1' returning 1) select count(*) from zz"
try "S1 cambia su teacher_id directo" $A $S1 "with zz as (update public.profiles set teacher_id='$T2' where id='$S1' returning 1) select count(*) from zz"
try "S1 se pone class_code" $A $S1 "with zz as (update public.profiles set class_code='HACK01' where id='$S1' returning 1) select count(*) from zz"
try "S1 se activa shared_pool" $A $S1 "with zz as (update public.profiles set shared_pool=true where id='$S1' returning 1) select count(*) from zz"
try "S1 inserta perfil teacher duplicado" $A $S1 "insert into public.profiles(id,role) values ('$S1','teacher')"
try "S1 switch_role a teacher sin invitación" $A $S1 "select public.switch_role('teacher', null)"
try "S1 switch_role con invitación usada" $A $S1 "select public.switch_role('teacher', 'INV1')"
try "S1 se hace admin" $A $S1 "insert into public.platform_admins values ('$S1')"
try "S1 crea invitación docente" $A $S1 "select public.create_teacher_invite('x', 7)"
try "S1 lista invitaciones" $A $S1 "select public.list_teacher_invites()"
try "S1 borra usuario" $A $S1 "select public.admin_delete_user('$S2')"
try "S1 lista estudiantes plataforma" $A $S1 "select public.list_platform_students()"
try "S1 lee estadísticas" $A $S1 "select public.usage_overview(30)"
try "S1 estadísticas por alumno" $A $S1 "select public.usage_students(30)"
try "S1 detalle de S2" $A $S1 "select public.usage_student_detail('$S2',30)"
try "S1 escribe progreso de S2" $A $S1 "insert into public.progress(student_id) values ('$S2') on conflict (student_id) do update set scores='{}'"
try "S1 actualiza progreso de S2" $A $S1 "with zz as (update public.progress set scores='{\"x\":1}' where student_id='$S2' returning 1) select count(*) from zz"
try "S1 borra entrega de S2" $A $S1 "with zz as (delete from public.submissions where student_id='$S2' returning 1) select count(*) from zz"
try "S1 inserta entrega a nombre de S2" $A $S1 "insert into public.submissions(student_id,module) values ('$S2','w')"
try "S1 manda feedback (rol docente)" $A $S1 "insert into public.feedback(student_id,teacher_id,message) values ('$S2','$S1','x')"
try "S1 crea tarea (homework)" $A $S1 "insert into public.homework(teacher_id,student_id,title) values ('$S1','$S2','x')"
try "S1 evento de uso a nombre de S2" $A $S1 "insert into public.usage_events(user_id,feature,action) values ('$S2','x','y')"
try "S1 se da puntos de juego" $A $S1 "select public.award_game_points('impostor','m-s1-1','[{\"user\":\"$S1\",\"card\":\"cards\",\"points\":30}]')"
try "S1 quita alumno a T2" $A $S1 "select public.remove_student('$S2')"
try "S1 cambia historial de S2" $A $S1 "select public.set_student_history('$S2', false)"
try "S1 lee tablero de T2" $A $S1 "select public.get_live_board('00000000-0000-0000-0000-0000000000c2')"
try "S1 agrega tarjeta a tablero ajeno" $A $S1 "select public.add_live_card('00000000-0000-0000-0000-0000000000c2','hi','yellow',null,0,1,1,'note',null,null)"
try "S1 borra tarjeta de S2" $A $S1 "select public.delete_live_card('00000000-0000-0000-0000-0000000000d1')"
try "S1 reclama alumno compartido" $A $S1 "select public.claim_shared_student('$S2')"
try "S1 sube archivo a carpeta de S2 (portfolio)" $A $S1 "insert into storage.objects(bucket_id,name,owner) values ('portfolio','$S2/x.pdf','$S1')"
try "S1 borra archivo de S2" $A $S1 "with zz as (delete from storage.objects where bucket_id='portfolio' and name like '$S2/%' returning 1) select count(*) from zz"
try "S1 sube audio a biblioteca" $A $S1 "insert into storage.objects(bucket_id,name,owner) values ('listening-audio','$S1/x.mp3','$S1')"
try "S1 revisa su propio portafolio" $A $S1 "select public.review_portfolio_item((select id from public.portfolio_items limit 1),'x',100)"
try "T1 ve progreso de S2 (otro docente)" $A $T1 "select count(*) from public.progress where student_id='$S2'"
try "T1 manda feedback a S2 (no es su alumno)" $A $T1 "insert into public.feedback(student_id,teacher_id,message) values ('$S2','$T1','x')"
try "T1 asigna homework a S2" $A $T1 "insert into public.homework(teacher_id,student_id,title) values ('$T1','$S2','x')"
try "T1 quita a S2 de T2" $A $T1 "select public.remove_student('$S2')"
try "T1 reclama S2 (no compartido)" $A $T1 "select public.claim_shared_student('$S2')"
try "T1 comparte alumno (admin)" $A $T1 "select public.admin_share_student('$S2','$T1')"
try "T1 lee estadísticas (no admin)" $A $T1 "select public.usage_overview(30)"
try "T1 ve el uso de S2 (otra clase)" $A $T1 "select count(*) from public.class_usage(30) where user_id='$S2'"
try "S1 ve el uso de la clase" $A $S1 "select count(*) from public.class_usage(30)"
try "anon ve el uso de la clase" anon "" "select count(*) from public.class_usage(30)"
try "S1 lee el registro de errores" $A $S1 "select count(*) from public.client_errors"
try "S1 resumen de errores (no admin)" $A $S1 "select count(*) from public.client_errors_summary(7)"
try "S1 reporta error a nombre de S2" $A $S1 "insert into public.client_errors(user_id,kind,message) values ('$S2','error','x')"
try "anon lee el registro de errores" anon "" "select count(*) from public.client_errors"
try "S1 lee la hoja de ruta (no admin)" $A $S1 "select count(*) from public.admin_roadmap_items"
try "anon lee la hoja de ruta" anon "" "select count(*) from public.admin_roadmap_items"
try "S1 edita la hoja de ruta (no admin)" $A $S1 "with u as (update public.admin_roadmap_items set done_at=current_date where id=1 returning 1) select count(*) from u"
try "Dueña inserta en la hoja de ruta" $A $O "insert into public.admin_roadmap_items(id,phase,phase_name,position,title) values (99,9,'x',1,'x')"
try "Dueña borra de la hoja de ruta" $A $O "delete from public.admin_roadmap_items where id=1"
try "T1 revisa entrega de S2" $A $T1 "select public.review_submission((select id from public.submissions where student_id='$S2'),'x','[]',1,null,null,null,true)"
try "T1 califica assignment de T2" $A $T1 "select public.review_assignment('00000000-0000-0000-0000-0000000000e2','$S2','x',100,false)"
try "T1 borra tablero de T2" $A $T1 "select public.delete_live_board('00000000-0000-0000-0000-0000000000c2')"
try "T1 premia a S2 en partida de T2" $A $T1 "select public.award_game_points('impostor','m-t2-1','[{\"user\":\"$S2\",\"card\":\"cards\",\"points\":30}]')"
try "T1 lee archivos de S2" $A $T1 "select count(*) from storage.objects where bucket_id='portfolio' and name like '$S2/%'"
try "anon une a clase" anon "" "select public.join_class('XXXXXX')"
try "anon usa IA" anon "" "select public.bump_ai_usage(10)"
try "anon revisa invitación" anon "" "select public.check_teacher_invite('INVO')"
try "anon genera código" anon "" "select public.new_class_code()"
try "anon is_my_student" anon "" "select public.is_my_student('$S2')"
# By design the app writes the automatic score of a self-paced task (computed on the device,
# like all XP/progress). Once the teacher reviews it, the score is locked:
$PSQL -c "update public.assignment_status set score=70, reviewed_at=now(), reviewed_by='$T1' where student_id='$S1'" >/dev/null
try "S1 cambia una nota ya revisada por el docente" $A $S1 "with zz as (update public.assignment_status set score=100 where student_id='$S1' returning score) select count(*) from zz where score=100"
try "S1 se excusa de su tarea" $A $S1 "with zz as (update public.assignment_status set status='excused' where student_id='$S1' returning status) select count(*) from zz where status='excused'"
try "S1 cambia el título de su homework" $A $S1 "with zz as (update public.homework set title='hack' where student_id='$S1' returning title) select count(*) from zz where title='hack'"
try "S1 pasa su homework a otro docente" $A $S1 "with zz as (update public.homework set teacher_id='$T2' where student_id='$S1' returning teacher_id) select count(*) from zz where teacher_id='$T2'"
try "S1 reescribe el feedback del docente" $A $S1 "with zz as (update public.feedback set message='hack' where student_id='$S1' returning message) select count(*) from zz where message='hack'"
try "S1 borra su feedback" $A $S1 "with zz as (delete from public.feedback where student_id='$S1' returning 1) select count(*) from zz"
try "S1 se pone nota de docente en su portafolio" $A $S1 "insert into public.portfolio_items(user_id,title,teacher_score,reviewed_by) values ('$S1','x',100,'$T1')"

echo "Flujos normales (deben funcionar):"
CODE2=$($PSQL -At -c "select class_code from public.profiles where id='$T2'")
ok "Alta de cuenta nueva (trigger, como supabase_auth_admin)" supabase_auth_admin "" "insert into auth.users(id,email,raw_user_meta_data) values (gen_random_uuid(),'n@x.co','{\"full_name\":\"N\"}')"
ok "Alta de docente con invitación" supabase_auth_admin "" "insert into auth.users(id,email,raw_user_meta_data) values (gen_random_uuid(),'nt@x.co','{\"role\":\"teacher\",\"invite_code\":\"NEWINV\"}')"
ok "S1 se une a la clase de T2" $A $S1 "select public.join_class('$CODE2')"
ok "S1 sale de su clase" $A $S1 "select public.leave_class()"
ok "S1 usa IA (bump_ai_usage)" $A $S1 "select public.bump_ai_usage(40)"
ok "S1 ve si su historial es visible" $A $S1 "select public.can_see_my_history()"
ok "S1 lee su progreso" $A $S1 "select * from public.progress where student_id='$S1'"
ok "S1 guarda progreso" $A $S1 "update public.progress set scores='{\"a\":1}' where student_id='$S1'"
ok "S1 marca homework hecho" $A $S1 "update public.homework set done_at=now() where student_id='$S1'"
ok "S1 marca feedback leído" $A $S1 "update public.feedback set read_at=now() where student_id='$S1'"
ok "S1 guarda nota" $A $S1 "insert into public.student_notes(user_id,body) values ('$S1','hola')"
ok "S1 registra evento de uso" $A $S1 "insert into public.usage_events(user_id,feature,action) values ('$S1','game:x','open')"
ok "T1 regenera código de clase" $A $T1 "select public.regenerate_class_code()"
ok "T1 apaga historial de clase" $A $T1 "select public.set_class_history(false)"
ok "T1 cambia historial de S1" $A $T1 "select public.set_student_history('$S1', false)"
ok "T1 ve progreso de S1" $A $T1 "select * from public.progress where student_id='$S1'"
ok "T1 manda feedback a S1" $A $T1 "insert into public.feedback(student_id,teacher_id,message) values ('$S1','$T1','bien')"
ok "T1 quita a S1" $A $T1 "select public.remove_student('$S1')"
ok "Dueño lee estadísticas" $A $O "select public.usage_overview(30)"
ok "Dueño crea invitación" $A $O "select public.create_teacher_invite('x',7)"
ok "anon revisa invitación (registro)" anon "" "select public.check_teacher_invite('INVO')"
ok "anon consulta progress (políticas sin error)" anon "" "select count(*) from public.progress"
ok "T2 ve el uso de su clase" $A $T2 "select count(*) from public.class_usage(30)"
ok "anon reporta un error" anon "" "insert into public.client_errors(kind,message) values ('error','x')"
ok "S1 reporta un error" $A $S1 "insert into public.client_errors(kind,message) values ('error','x')"
ok "Dueña lee la hoja de ruta (42 filas)" $A $O "select 1/(case when count(*)=42 then 1 else 0 end) from public.admin_roadmap_items"
ok "Dueña marca una función de la hoja de ruta" $A $O "update public.admin_roadmap_items set done_at=current_date where id=1 returning id"
R="'{\"players\":[]}'"
F2=00000000-0000-0000-0000-0000000000f2
ok "T1 guarda y relee su reporte de Class Wars" $A $T1 "select public.save_class_wars_report('00000000-0000-0000-0000-0000000000f1','climb','A2',3,9,67,$R); select 1/count(*) from public.class_wars_reports"
ok "T1 no puede pisar el reporte de T2" $A $T1 "select public.save_class_wars_report('$F2','kb','A2',3,9,67,$R); set local role postgres; select 1/count(*) from public.class_wars_reports where id='$F2' and mode='classic'"
ok "T1 no puede borrar el reporte de T2" $A $T1 "select public.delete_class_wars_report('$F2'); set local role postgres; select 1/count(*) from public.class_wars_reports where id='$F2'"
try "S1 guarda un reporte de Class Wars" $A $S1 "select public.save_class_wars_report('00000000-0000-0000-0000-0000000000f1','climb','A2',3,9,67,$R)"
try "S2 lee los reportes de Class Wars de su docente" $A $S2 "select count(*) from public.class_wars_reports"
try "T1 escribe directo en la tabla de reportes" $A $T1 "insert into public.class_wars_reports(id,teacher_id,mode,report) values (gen_random_uuid(),'$T1','kb','{}')"
ok "Dueña lee el resumen de errores" $A $O "select count(*) from public.client_errors_summary(7)"

echo
if [ "$FAILS" -gt 0 ]; then echo "RESULTADO: $FAILS problema(s)"; exit 1; fi
echo "RESULTADO: todo bloqueado y todos los flujos funcionan"
