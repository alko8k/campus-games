-- Players, friends, invites, matches and points. The web page can only reach this through the functions at the bottom.
-- A player is whoever holds their secret key, which their browser makes and keeps. Only its hash is stored here.
create table public.players (
  id bigint generated always as identity primary key,
  key_hash bytea not null unique,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 12),
  code text not null unique,
  points int not null default 0 check (points >= 0),
  wins int not null default 0,
  losses int not null default 0,
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.players (points desc, wins desc, id);

create table public.friends (
  asker bigint not null references public.players on delete cascade,
  other bigint not null references public.players on delete cascade,
  accepted boolean not null default false,
  primary key (asker, other),
  check (asker <> other)
);
create index on public.friends (other);

create table public.invites (
  sender bigint not null references public.players on delete cascade,
  receiver bigint not null references public.players on delete cascade,
  game text not null check (game ~ '^[a-z]{1,20}$'),
  room text not null check (room ~ '^[A-Z2-9]{5}$'),
  sent_at timestamptz not null default now(),
  primary key (sender, receiver)
);
create index on public.invites (receiver);

create table public.matches (
  id uuid primary key,
  first bigint not null references public.players on delete cascade,
  second bigint not null references public.players on delete cascade,
  game text not null check (game ~ '^[a-z]{1,20}$'),
  confirmed boolean not null default false, -- the second player's screen says it is playing too
  started_at timestamptz not null default now(),
  first_won boolean,  -- what the first player's screen says
  second_won boolean, -- what the second player's screen says
  reported_at timestamptz,
  settled boolean not null default false,
  scored boolean not null default false,
  check (first <> second)
);
create index on public.matches (first, settled);
create index on public.matches (second, settled);

alter table public.players enable row level security;
alter table public.friends enable row level security;
alter table public.invites enable row level security;
alter table public.matches enable row level security;
revoke all on public.players, public.friends, public.invites, public.matches from public, anon, authenticated;

-- ---- helpers, not callable from the web ----
create function public.player_id(key text) returns bigint language plpgsql stable security definer set search_path = '' as $$
declare found_id bigint;
begin
  select id into found_id from public.players where key_hash = sha256(convert_to(key, 'UTF8'));
  if found_id is null then raise exception 'no such player' using errcode = 'P0001'; end if;
  return found_id;
end $$;

-- Pays out a finished match once: +20 for the winner, -10 for the loser, never below zero. Both screens must agree. If only
-- one reports, the other player quit, and the report stands after a minute.
create function public.settle(match_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.matches; winner bigint; loser bigint; recent int;
begin
  select * into m from public.matches where id = match_id for update;
  if m.id is null or m.settled or not m.confirmed or (m.first_won is null and m.second_won is null) then return; end if;
  if (m.first_won is null or m.second_won is null) and m.reported_at > now() - interval '1 minute' then return; end if;
  if m.first_won = m.second_won then -- they disagree, so nobody scores
    update public.matches set settled = true where id = m.id;
    return;
  end if;
  if coalesce(m.first_won, not m.second_won) then winner := m.first; loser := m.second;
  else winner := m.second; loser := m.first; end if;
  -- Always lock both players in the same order, so two matches settling at once cannot block each other.
  perform 1 from public.players where id in (winner, loser) order by id for update;
  -- Only the first five matches a day against the same person score, so friends cannot farm points.
  select count(*) into recent from public.matches where scored and started_at > now() - interval '1 day'
    and least(first, second) = least(winner, loser) and greatest(first, second) = greatest(winner, loser);
  update public.matches set settled = true, scored = recent < 5 where id = m.id;
  if recent < 5 then
    update public.players set points = points + 20, wins = wins + 1 where id = winner;
    update public.players set points = greatest(0, points - 10), losses = losses + 1 where id = loser;
  end if;
end $$;

-- ---- what the web page can call ----
-- Creates a player, or renames an existing one.
-- shortcut: anyone can make players without limit, add student email sign-in before a public launch
create function public.join_game(key text, player_name text) returns void language plpgsql security definer set search_path = '' as $$
declare
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  clean text := btrim(left(btrim(regexp_replace(player_name, '[[:cntrl:]]', '', 'g')), 12));
  hash bytea := sha256(convert_to(key, 'UTF8'));
begin
  if key is null or length(key) not between 32 and 100 then raise exception 'bad key'; end if;
  if clean is null or clean = '' then raise exception 'name needed'; end if;
  update public.players set name = clean where key_hash = hash;
  while not found loop
    insert into public.players (key_hash, name, code)
      select hash, clean, string_agg(substr(letters, 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6)
      on conflict do nothing;
    if not found then update public.players set name = clean where key_hash = hash; end if;
  end loop;
end $$;

-- Says this player is online, and returns everything their screen shows. The page calls it every few seconds.
create function public.pulse(key text) returns json language plpgsql security definer set search_path = '' as $$
declare me bigint := public.player_id(key); waiting uuid;
begin
  update public.players set seen_at = now() where id = me;
  delete from public.invites where receiver = me and sent_at < now() - interval '1 minute';
  for waiting in select id from public.matches where not settled and me in (first, second) and reported_at < now() - interval '1 minute' order by id loop
    perform public.settle(waiting);
  end loop;
  return (select json_build_object(
    'name', p.name, 'code', p.code, 'points', p.points, 'wins', p.wins, 'losses', p.losses,
    'rank', case when p.wins + p.losses > 0 then (select count(*) + 1 from public.players q where (q.points, q.wins, -q.id) > (p.points, p.wins, -p.id)) end,
    'friends', (select coalesce(json_agg(json_build_object('name', q.name, 'code', q.code, 'points', q.points, 'online', q.seen_at > now() - interval '20 seconds') order by q.seen_at > now() - interval '20 seconds' desc, q.points desc, q.name), '[]')
      from public.friends f join public.players q on q.id = case f.asker when me then f.other else f.asker end where f.accepted and me in (f.asker, f.other)),
    'asks', (select coalesce(json_agg(json_build_object('name', q.name, 'code', q.code) order by q.name), '[]')
      from public.friends f join public.players q on q.id = f.asker where f.other = me and not f.accepted),
    'invites', (select coalesce(json_agg(json_build_object('name', q.name, 'code', q.code, 'game', i.game, 'room', i.room) order by i.sent_at desc), '[]')
      from public.invites i join public.players q on q.id = i.sender where i.receiver = me)
  ) from public.players p where p.id = me);
end $$;

-- Asks someone to be friends, or accepts if they asked first. Returns their name.
create function public.add_friend(key text, friend_code text) returns text language plpgsql security definer set search_path = '' as $$
declare me bigint := public.player_id(key); them public.players;
begin
  select * into them from public.players where code = upper(btrim(friend_code));
  if them.id is null then raise exception 'Nobody has that code'; end if;
  if them.id = me then raise exception 'That is your own code'; end if;
  update public.friends set accepted = true where asker = them.id and other = me;
  if not found then
    if (select count(*) from public.friends where asker = me) >= 200 then raise exception 'Too many friends'; end if;
    insert into public.friends (asker, other) values (me, them.id) on conflict do nothing;
  end if;
  return them.name;
end $$;

-- Removes a friend, or turns down a request.
create function public.remove_friend(key text, friend_code text) returns void language plpgsql security definer set search_path = '' as $$
declare me bigint := public.player_id(key); them bigint := (select id from public.players where code = friend_code);
begin
  delete from public.friends where (asker, other) in ((me, them), (them, me));
  delete from public.invites where (sender, receiver) in ((me, them), (them, me));
end $$;

create function public.invite(key text, friend_code text, game text, room text) returns void language plpgsql security definer set search_path = '' as $$
declare me bigint := public.player_id(key); them bigint := (select id from public.players where code = friend_code);
begin
  if not exists (select 1 from public.friends f where f.accepted and (f.asker, f.other) in ((me, them), (them, me))) then raise exception 'Not friends yet'; end if;
  insert into public.invites (sender, receiver, game, room) values (me, them, invite.game, invite.room)
    on conflict (sender, receiver) do update set game = excluded.game, room = excluded.room, sent_at = now();
end $$;

-- Takes an invite off the list once it has been answered.
create function public.answer_invite(key text, friend_code text) returns void language sql security definer set search_path = '' as $$
  delete from public.invites where receiver = public.player_id(key) and sender = (select id from public.players where code = friend_code);
$$;

-- Both screens call this as a match begins. It counts only once each has named the other.
create function public.start_match(key text, match_id uuid, rival_code text, game text) returns void language plpgsql security definer set search_path = '' as $$
declare me bigint := public.player_id(key); them bigint := (select id from public.players where code = rival_code);
begin
  if them is null or them = me then raise exception 'No such rival'; end if;
  insert into public.matches (id, first, second, game) values (match_id, me, them, start_match.game) on conflict (id) do nothing;
  if not found then
    update public.matches m set confirmed = true, started_at = now() where m.id = match_id and m.first = them and m.second = me and not m.confirmed and m.game = start_match.game;
  end if;
end $$;

create function public.report_match(key text, match_id uuid, won boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me bigint := public.player_id(key);
begin
  if won is null then raise exception 'won needed'; end if;
  update public.matches set
    first_won = case when first = me then won else first_won end,
    second_won = case when second = me then won else second_won end,
    reported_at = coalesce(reported_at, now())
  where id = match_id and confirmed and not settled and started_at < now() - interval '10 seconds'
    and ((first = me and first_won is null) or (second = me and second_won is null));
  if found then perform public.settle(match_id); end if;
end $$;

create function public.leaderboard(key text) returns json language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(t), '[]') from (
    select name, points, wins, losses, key_hash = sha256(convert_to(key, 'UTF8')) as me
    from public.players where wins + losses > 0 order by points desc, wins desc, id limit 50) t;
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.join_game, public.pulse, public.add_friend, public.remove_friend, public.invite,
  public.answer_invite, public.start_match, public.report_match, public.leaderboard to anon;
