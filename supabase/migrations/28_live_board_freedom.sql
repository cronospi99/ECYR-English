-- =============================================================================
-- ECYR English platform — live boards: more text, freer sizes, guest likes
-- -----------------------------------------------------------------------------
-- Runs after 27_function_hardening.sql. Safe to re-run. Does not delete or
-- change any card.
--
--   * Card text: up to 1000 characters (was 280).
--   * Card size on the Jam canvas: 60–1200 wide × 40–1000 high (was 100–640 ×
--     60–640). add_live_card / update_live_card clamp to the new range.
--   * Guest likes: guests (the board's second QR, no account) like through the
--     teacher's open board. Their likes go to `guest_likers` (6-char guest tags)
--     and count in `likes`. Only the board's teacher may call
--     like_live_card_guest(); only the teacher sees the tags.
--   * get_live_board() says 'v3': true, so the app only offers the new limits
--     once this migration has run.
-- =============================================================================

alter table public.live_board_cards drop constraint if exists live_board_cards_text_len;
alter table public.live_board_cards
  add constraint live_board_cards_text_len check (char_length(text) <= 1000);

alter table public.live_board_cards drop constraint if exists live_board_cards_size;
alter table public.live_board_cards
  add constraint live_board_cards_size check ((w is null or w between 60 and 1200) and (h is null or h between 40 and 1000));

alter table public.live_board_cards add column if not exists guest_likers text[] not null default '{}';
alter table public.live_board_cards drop constraint if exists live_board_cards_guest_likers;
alter table public.live_board_cards
  add constraint live_board_cards_guest_likers check (cardinality(guest_likers) <= 200);

-- add_live_card: same as migration 18, with the new size range ---------------
create or replace function public.add_live_card(
  p_board uuid, p_text text, p_color text default 'yellow', p_image text default null,
  p_col integer default 0, p_x real default 0, p_y real default 0,
  p_shape text default 'note', p_w real default null, p_h real default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_role text := public.live_board_check(p_board);
  v_b    public.live_boards;
  v_me   public.profiles;
  v_id   uuid;
begin
  select * into v_b from public.live_boards where id = p_board;
  if v_role <> 'teacher' and v_b.locked then
    raise exception 'BOARD_LOCKED: the teacher locked this board.' using errcode = '42501';
  end if;
  if v_role <> 'teacher'
     and (select count(*) from public.live_board_cards where board_id = p_board and author_id = v_uid) >= 40 then
    raise exception 'CARD_LIMIT: 40 cards per person on one board.';
  end if;
  if (select count(*) from public.live_board_cards where board_id = p_board) >= 400 then
    raise exception 'CARD_LIMIT: this board is full (400 cards).';
  end if;

  select * into v_me from public.profiles where id = v_uid;

  insert into public.live_board_cards (board_id, author_id, author_name, text, color, image, col, x, y, position, shape, w, h)
  values (
    p_board,
    v_uid,
    left(coalesce(nullif(btrim(v_me.full_name), ''), split_part(coalesce(v_me.email, ''), '@', 1), 'Estudiante'), 120),
    btrim(coalesce(p_text, '')),
    coalesce(p_color, 'yellow'),
    nullif(p_image, ''),
    least(greatest(coalesce(p_col, 0), 0), greatest(jsonb_array_length(v_b.columns) - 1, 0)),
    least(greatest(coalesce(p_x, 0), 0), 1600),
    least(greatest(coalesce(p_y, 0), 0), 1000),
    coalesce((select max(position) from public.live_board_cards where board_id = p_board), 0) + 1,
    coalesce(nullif(p_shape, ''), 'note'),
    case when p_w is null then null else least(greatest(p_w, 60), 1200) end,
    case when p_h is null then null else least(greatest(p_h, 40), 1000) end
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- update_live_card: same as migration 18, with the new size range ------------
create or replace function public.update_live_card(p_card uuid, p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_c    public.live_board_cards;
  v_b    public.live_boards;
  v_role text;
begin
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'Changes must be an object.';
  end if;
  select * into v_c from public.live_board_cards where id = p_card;
  if v_c.id is null then
    raise exception 'CARD_NOT_FOUND: that card does not exist any more.' using errcode = '42501';
  end if;
  v_role := public.live_board_check(v_c.board_id);
  select * into v_b from public.live_boards where id = v_c.board_id;

  if v_role <> 'teacher' then
    if v_c.author_id is distinct from v_uid then
      raise exception 'You can only change your own cards.' using errcode = '42501';
    end if;
    if v_b.locked then
      raise exception 'BOARD_LOCKED: the teacher locked this board.' using errcode = '42501';
    end if;
    if p_patch ? 'position' and v_b.layout = 'story' then
      raise exception 'Only the teacher can reorder the story.' using errcode = '42501';
    end if;
  end if;

  update public.live_board_cards
     set text       = case when p_patch ? 'text' then btrim(coalesce(p_patch->>'text', '')) else text end,
         color      = case when p_patch ? 'color' then coalesce(p_patch->>'color', color) else color end,
         image      = case when p_patch ? 'image' then nullif(p_patch->>'image', '') else image end,
         col        = case when p_patch ? 'col'
                           then least(greatest(coalesce((p_patch->>'col')::int, col), 0), greatest(jsonb_array_length(v_b.columns) - 1, 0))
                           else col end,
         x          = case when p_patch ? 'x' then least(greatest(coalesce((p_patch->>'x')::real, x), 0), 1600) else x end,
         y          = case when p_patch ? 'y' then least(greatest(coalesce((p_patch->>'y')::real, y), 0), 1000) else y end,
         position   = case when p_patch ? 'position' then coalesce((p_patch->>'position')::double precision, position) else position end,
         shape      = case when p_patch ? 'shape' then coalesce(nullif(p_patch->>'shape', ''), shape) else shape end,
         w          = case when p_patch ? 'w'
                           then case when jsonb_typeof(p_patch->'w') = 'number' then least(greatest((p_patch->>'w')::real, 60), 1200) end
                           else w end,
         h          = case when p_patch ? 'h'
                           then case when jsonb_typeof(p_patch->'h') = 'number' then least(greatest((p_patch->>'h')::real, 40), 1000) end
                           else h end,
         updated_at = now()
   where id = p_card;
end;
$$;

-- get_live_board: likes include the guests'; the teacher also gets the tags ---
create or replace function public.get_live_board(p_board uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_role  text := public.live_board_check(p_board);
  v_b     public.live_boards;
  v_names boolean;
begin
  select * into v_b from public.live_boards where id = p_board;
  v_names := v_role = 'teacher' or v_b.show_names;

  return jsonb_build_object(
    'role', v_role,
    -- v3 (this migration): the app allows 1000 characters, the new sizes and guest likes.
    'v3', true,
    'board', jsonb_build_object(
      'id', v_b.id,
      'title', v_b.title,
      'layout', v_b.layout,
      'prompt', v_b.prompt,
      'columns', v_b.columns,
      'show_names', v_b.show_names,
      'locked', v_b.locked,
      'spotlight', v_b.spotlight,
      'closed_at', v_b.closed_at,
      'created_at', v_b.created_at,
      'teacher_name', (select full_name from public.profiles where id = v_b.teacher_id),
      'members', case when v_role = 'teacher' then to_jsonb(v_b.members) end,
      'member_count', cardinality(v_b.members)
    ),
    'authors', (select count(distinct author_id) from public.live_board_cards where board_id = p_board and author_id is distinct from v_b.teacher_id),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id,
               'text', c.text,
               'color', c.color,
               'shape', c.shape,
               'w', c.w,
               'h', c.h,
               'has_image', c.image is not null,
               'col', c.col,
               'x', c.x,
               'y', c.y,
               'position', c.position,
               'likes', coalesce(array_length(c.likers, 1), 0) + cardinality(c.guest_likers),
               'liked', v_uid = any(c.likers),
               'guest_likers', case when v_role = 'teacher' then to_jsonb(c.guest_likers) end,
               'mine', c.author_id = v_uid,
               'by_teacher', c.author_id = v_b.teacher_id,
               'author_id', case when v_role = 'teacher' then c.author_id end,
               'author_name', case when v_names or c.author_id = v_uid or c.author_id = v_b.teacher_id then c.author_name end,
               'created_at', c.created_at,
               'rev', c.updated_at
             ) order by c.position, c.created_at)
        from public.live_board_cards c
       where c.board_id = p_board
    ), '[]'::jsonb),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', l.id,
               'from', l.from_card,
               'to', l.to_card,
               'kind', l.kind,
               'color', l.color,
               'label', l.label,
               'mine', l.author_id = v_uid
             ) order by l.created_at)
        from public.live_board_links l
       where l.board_id = p_board
    ), '[]'::jsonb)
  );
end;
$$;

-- like_live_card: the count now includes the guests' likes ------------------
create or replace function public.like_live_card(p_card uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_c   public.live_board_cards;
begin
  select * into v_c from public.live_board_cards where id = p_card;
  if v_c.id is null then
    raise exception 'CARD_NOT_FOUND: that card does not exist any more.' using errcode = '42501';
  end if;
  perform public.live_board_check(v_c.board_id);

  update public.live_board_cards
     set likers = case when v_uid = any(likers) then array_remove(likers, v_uid) else array_append(likers, v_uid) end
   where id = p_card
  returning * into v_c;

  return jsonb_build_object('likes', coalesce(array_length(v_c.likers, 1), 0) + cardinality(v_c.guest_likers), 'liked', v_uid = any(v_c.likers));
end;
$$;

-- like_live_card_guest: the teacher's board toggles a guest's like ------------
create or replace function public.like_live_card_guest(p_card uuid, p_tag text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.live_board_cards;
begin
  if p_tag is null or p_tag !~ '^[a-z0-9]{6}$' then
    raise exception 'Bad guest.' using errcode = '22023';
  end if;
  select * into v_c from public.live_board_cards where id = p_card;
  if v_c.id is null then
    raise exception 'CARD_NOT_FOUND: that card does not exist any more.' using errcode = '42501';
  end if;
  if public.live_board_check(v_c.board_id) <> 'teacher' then
    raise exception 'Only the teacher''s board can record guest likes.' using errcode = '42501';
  end if;

  update public.live_board_cards
     set guest_likers = case when p_tag = any(guest_likers) then array_remove(guest_likers, p_tag)
                             when cardinality(guest_likers) >= 200 then guest_likers
                             else array_append(guest_likers, p_tag) end
   where id = p_card
  returning * into v_c;

  return jsonb_build_object('likes', coalesce(array_length(v_c.likers, 1), 0) + cardinality(v_c.guest_likers), 'liked', p_tag = any(v_c.guest_likers));
end;
$$;

revoke all on function public.add_live_card(uuid, text, text, text, int, real, real, text, real, real) from public, anon;
revoke all on function public.update_live_card(uuid, jsonb)        from public, anon;
revoke all on function public.get_live_board(uuid)                 from public, anon;
revoke all on function public.like_live_card(uuid)                 from public, anon;
revoke all on function public.like_live_card_guest(uuid, text)     from public, anon;
grant execute on function public.add_live_card(uuid, text, text, text, int, real, real, text, real, real) to authenticated;
grant execute on function public.update_live_card(uuid, jsonb)     to authenticated;
grant execute on function public.get_live_board(uuid)              to authenticated;
grant execute on function public.like_live_card(uuid)              to authenticated;
grant execute on function public.like_live_card_guest(uuid, text)  to authenticated;
