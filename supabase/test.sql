create function pg_temp.k(n int) returns text language sql as $$ select repeat(n::text, 40) $$;
create function pg_temp.code(n int) returns text language sql as $$ select code from public.players where key_hash = sha256(convert_to(pg_temp.k(n), 'UTF8')) $$;
create function pg_temp.pts(n int) returns int language sql as $$ select points from public.players where key_hash = sha256(convert_to(pg_temp.k(n), 'UTF8')) $$;
-- Plays one match between a and b. sa and sb are what each screen reports; null means it never did.
create function pg_temp.play(a int, b int, sa boolean, sb boolean) returns uuid language plpgsql as $$
declare match uuid := gen_random_uuid();
begin
  perform public.start_match(pg_temp.k(a), match, pg_temp.code(b), 'pong');
  perform public.start_match(pg_temp.k(b), match, pg_temp.code(a), 'pong');
  update public.matches m set started_at = now() - interval '30 seconds' where m.id = match;
  if sa is not null then perform public.report_match(pg_temp.k(a), match, sa); end if;
  if sb is not null then perform public.report_match(pg_temp.k(b), match, sb); end if;
  return match;
end $$;
do $$
declare p json; id uuid;
begin
  perform public.join_game(pg_temp.k(1), '  Alex  '); perform public.join_game(pg_temp.k(2), 'Sam'); perform public.join_game(pg_temp.k(3), 'A name that is far too long');
  perform public.join_game(pg_temp.k(1), 'Alexa');
  assert (select count(*) from public.players) = 3;
  p := public.pulse(pg_temp.k(1));
  assert p->>'name' = 'Alexa' and length(p->>'code') = 6 and p->>'rank' is null, p::text;
  begin perform public.join_game('short', 'x'); assert false; exception when raise_exception then null; end;
  begin perform public.pulse(pg_temp.k(9)); assert false; exception when raise_exception then null; end;

  -- friends: a request, no invites until it is accepted, then both see each other
  perform public.add_friend(pg_temp.k(1), lower(pg_temp.code(2)));
  assert json_array_length(public.pulse(pg_temp.k(2))->'asks') = 1 and json_array_length(public.pulse(pg_temp.k(1))->'friends') = 0;
  begin perform public.invite(pg_temp.k(1), pg_temp.code(2), 'pong', 'ABCDE'); assert false; exception when raise_exception then null; end;
  perform public.add_friend(pg_temp.k(1), pg_temp.code(2)); -- asking twice does not accept it
  assert json_array_length(public.pulse(pg_temp.k(1))->'friends') = 0;
  perform public.add_friend(pg_temp.k(2), pg_temp.code(1));
  p := public.pulse(pg_temp.k(1))->'friends'->0;
  assert p->>'name' = 'Sam' and (p->>'online')::boolean, p::text;
  perform public.invite(pg_temp.k(1), pg_temp.code(2), 'pong', 'ABCDE');
  assert public.pulse(pg_temp.k(2))->'invites'->0->>'room' = 'ABCDE';
  perform public.answer_invite(pg_temp.k(2), pg_temp.code(1));
  assert json_array_length(public.pulse(pg_temp.k(2))->'invites') = 0;
  perform public.remove_friend(pg_temp.k(2), pg_temp.code(1));
  assert json_array_length(public.pulse(pg_temp.k(1))->'friends') = 0;

  -- points
  perform pg_temp.play(1, 2, true, false);
  assert pg_temp.pts(1) = 20 and pg_temp.pts(2) = 0;
  perform pg_temp.play(1, 2, true, true); -- disagree
  assert pg_temp.pts(1) = 20;
  id := pg_temp.play(1, 2, null, true); -- 1 quit
  assert pg_temp.pts(2) = 0;
  update public.matches m set reported_at = now() - interval '2 minutes' where m.id = (select max(q.id::text)::uuid from public.matches q where not q.settled);
  perform public.pulse(pg_temp.k(2));
  assert pg_temp.pts(2) = 20 and pg_temp.pts(1) = 10, 'quitting loses';
  perform public.report_match(pg_temp.k(1), id, true); -- too late to argue
  assert pg_temp.pts(1) = 10;
  for i in 1..10 loop perform pg_temp.play(1, 2, true, false); end loop;
  assert pg_temp.pts(1) = 70, 'only five a day against the same person';
  id := gen_random_uuid(); -- a made-up match the other player never joined
  perform public.start_match(pg_temp.k(3), id, pg_temp.code(1), 'pong');
  update public.matches m set started_at = now() - interval '1 hour' where m.id = (select q.id from public.matches q where not q.confirmed);
  perform public.report_match(pg_temp.k(3), id, true);
  assert pg_temp.pts(3) = 0 and pg_temp.pts(1) = 70;
  p := public.leaderboard(pg_temp.k(2));
  assert json_array_length(p) = 2 and p->0->>'name' = 'Alexa' and (p->1->>'me')::boolean, p::text;
end $$;

-- the web role can call the listed functions and nothing else
set role anon;
select public.leaderboard(repeat('1', 40)) \g /dev/null
do $$ begin
  begin perform 1 from public.players; assert false; exception when insufficient_privilege then null; end;
  begin perform public.settle(gen_random_uuid()); assert false; exception when insufficient_privilege then null; end;
  begin perform public.player_id('x'); assert false; exception when insufficient_privilege then null; end;
end $$;
