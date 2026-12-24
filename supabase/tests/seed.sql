-- Test data: owner O (platform admin), teachers T1/T2 (via invite codes), students
-- S1 (class of T1) and S2 (class of T2), plus one row of S2/T2 in every table.
-- Test-only: never run on a real project.
-- fixed ids
\set O  '''00000000-0000-0000-0000-0000000000a0'''
\set T1 '''00000000-0000-0000-0000-0000000000a1'''
\set T2 '''00000000-0000-0000-0000-0000000000a2'''
\set S1 '''00000000-0000-0000-0000-0000000000b1'''
\set S2 '''00000000-0000-0000-0000-0000000000b2'''
insert into public.teacher_invites(code) values ('INVO'),('INV1'),('INV2');
insert into auth.users(id,email,raw_user_meta_data) values
 (:O,'owner@x.co','{"role":"teacher","invite_code":"INVO","full_name":"Owner"}'),
 (:T1,'t1@x.co','{"role":"teacher","invite_code":"INV1","full_name":"T1"}'),
 (:T2,'t2@x.co','{"role":"teacher","invite_code":"INV2","full_name":"T2"}'),
 (:S1,'s1@x.co','{"full_name":"S1"}'),
 (:S2,'s2@x.co','{"full_name":"S2"}');
insert into public.platform_admins(user_id) values (:O);
update public.profiles set teacher_id=:T1 where id=:S1;
update public.profiles set teacher_id=:T2 where id=:S2;
insert into public.progress(student_id) values (:S1),(:S2);
insert into public.learner_state(user_id,state) values (:S1,'{}'),(:S2,'{"secret":1}');
insert into public.submissions(student_id,module,content) values (:S1,'w','s1 essay'),(:S2,'w','s2 essay');
insert into public.feedback(student_id,teacher_id,message) values (:S2,:T2,'fb s2');
insert into public.homework(teacher_id,student_id,title) values (:T2,:S2,'hw s2');
insert into public.ai_usage(user_id,calls) values (:S2,3);
insert into public.podcast_usage(user_id,calls) values (:S2,3);
insert into public.migrations_log(user_id,source) values (:S2,'ielts-account');
insert into public.portfolio_items(user_id,title) values (:S2,'pf s2');
insert into public.student_notes(user_id,body) values (:S2,'note s2');
insert into public.usage_events(user_id,feature,action) values (:S2,'game:x','open');
insert into public.class_wars_sets(teacher_id,title,items) values (:T2,'cw t2','[{"q":"q","o":["a","b"],"a":0}]');
insert into public.class_wars_reports(id,teacher_id,mode,report) values ('00000000-0000-0000-0000-0000000000f2',:T2,'classic','{"a":1}');
insert into public.game_matches(game,match_id,teacher_id) values ('impostor','m-t2-1',:T2);
insert into public.game_awards(game,match_id,user_id,card_id,points) values ('impostor','m-t2-1',:S2,'cards',5);
insert into public.game_card_points(user_id,card_id,points) values (:S2,'cards',5);
insert into public.live_boards(id,teacher_id,title,members) values ('00000000-0000-0000-0000-0000000000c2',:T2,'board t2',array[:S2]::uuid[]);
insert into public.live_board_cards(id,board_id,author_id,text) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c2',:S2,'card s2'),('00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000c2',:S2,'card2');
insert into public.live_board_links(board_id,from_card,to_card,author_id) values ('00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000d2',:S2);
insert into public.assignments(id,teacher_id,title,audience) values ('00000000-0000-0000-0000-0000000000e2',:T2,'asg t2','students');
insert into public.assignment_targets(assignment_id,student_id) values ('00000000-0000-0000-0000-0000000000e2',:S2);
insert into public.assignment_status(assignment_id,student_id) values ('00000000-0000-0000-0000-0000000000e2',:S2);
insert into public.submission_reviews(submission_id,student_id,teacher_id) select id,:S2,:T2 from public.submissions where student_id=:S2;
insert into public.teacher_students(teacher_id,student_id) values (:T2,:S2);
insert into storage.objects(bucket_id,name,owner) values ('portfolio', '00000000-0000-0000-0000-0000000000b2/a.pdf', :S2), ('listening-audio','00000000-0000-0000-0000-0000000000a2/a.mp3',:T2);
-- rows of S1 (to test what a student may change on their own rows)
insert into public.assignments(id,teacher_id,title,audience) values ('00000000-0000-0000-0000-0000000000e1',:T1,'asg t1','class');
insert into public.assignment_status(assignment_id,student_id) values ('00000000-0000-0000-0000-0000000000e1',:S1);
insert into public.homework(teacher_id,student_id,title) values (:T1,:S1,'hw s1');
insert into public.feedback(student_id,teacher_id,message) values (:S1,:T1,'fb s1');
