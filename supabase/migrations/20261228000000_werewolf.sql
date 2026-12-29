-- Ultimate Werewolf Night: all data lives in the private schema "ww", which the Supabase API does not expose.
-- The app server reaches it only through the functions below, each of which demands a 256-bit server secret.
create schema if not exists ww;
revoke all on schema ww from public;

create table ww.settings (id int primary key default 1 check (id = 1), secret_hash text not null);
create table ww.games (
  id uuid primary key, code text not null unique, name text not null, phase text not null,
  version bigint not null default 1, state jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table ww.sessions (
  token_hash text primary key, game_id uuid not null references ww.games(id) on delete cascade,
  player_id text not null, created_at timestamptz not null default now()
);
create index sessions_player on ww.sessions (game_id, player_id);
create table ww.presence (
  game_id uuid not null references ww.games(id) on delete cascade, player_id text not null,
  last_seen timestamptz not null default now(), primary key (game_id, player_id)
);
-- One row per finished run. A room can be played many times.
create table ww.history (
  game_id uuid not null, run int not null, name text not null, winner text, players int not null,
  started_at timestamptz, ended_at timestamptz, record jsonb not null, primary key (game_id, run)
);
create index history_ended on ww.history (ended_at desc);
create table ww.rate_limits (key text primary key, window_start timestamptz not null, hits int not null);

alter table ww.settings enable row level security;
alter table ww.games enable row level security;
alter table ww.sessions enable row level security;
alter table ww.presence enable row level security;
alter table ww.history enable row level security;
alter table ww.rate_limits enable row level security;
-- No policies on purpose: anon and authenticated roles can never read or write these tables.

create function ww.guard(p_secret text) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_secret is null or not exists (select 1 from ww.settings where secret_hash = encode(sha256(convert_to(p_secret, 'utf8')), 'hex')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create function public.ww_create(p_secret text, p_id uuid, p_code text, p_name text, p_state jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform ww.guard(p_secret);
  insert into ww.games (id, code, name, phase, state) values (p_id, p_code, p_name, p_state->>'phase', p_state) on conflict do nothing;
  return found;
end $$;

create function public.ww_get(p_secret text, p_id uuid default null, p_code text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  perform ww.guard(p_secret);
  select jsonb_build_object('version', g.version, 'state', g.state, 'seen',
    coalesce((select jsonb_object_agg(p.player_id, extract(epoch from now() - p.last_seen)) from ww.presence p where p.game_id = g.id), '{}'::jsonb))
    into r from ww.games g where (p_id is not null and g.id = p_id) or (p_id is null and g.code = p_code);
  return r;
end $$;

-- Looks up a player session and records that the phone is connected.
create function public.ww_session(p_secret text, p_token_hash text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; g_id uuid; pid text;
begin
  perform ww.guard(p_secret);
  select s.game_id, s.player_id, jsonb_build_object('player', s.player_id, 'version', g.version, 'state', g.state)
    into g_id, pid, r from ww.sessions s join ww.games g on g.id = s.game_id where s.token_hash = p_token_hash and g.code = p_code;
  if g_id is not null then
    insert into ww.presence (game_id, player_id) values (g_id, pid)
      on conflict (game_id, player_id) do update set last_seen = now() where ww.presence.last_seen < now() - interval '5 seconds';
  end if;
  return r;
end $$;

-- Atomic compare-and-swap. Returns false when someone else saved first, so the server reloads and retries.
create function public.ww_commit(p_secret text, p_id uuid, p_version bigint, p_state jsonb, p_topics text[],
  p_session_hash text default null, p_session_player text default null, p_replace_sessions boolean default false, p_history jsonb default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  perform ww.guard(p_secret);
  update ww.games set state = p_state, name = p_state->>'name', phase = p_state->>'phase', version = version + 1, updated_at = now()
    where id = p_id and version = p_version;
  if not found then return false; end if;
  if p_session_hash is not null then
    if p_replace_sessions then delete from ww.sessions where game_id = p_id and player_id = p_session_player; end if;
    insert into ww.sessions (token_hash, game_id, player_id) values (p_session_hash, p_id, p_session_player);
  end if;
  delete from ww.sessions s where s.game_id = p_id and not exists (select 1 from jsonb_array_elements(p_state->'players') x where x->>'id' = s.player_id);
  if p_history is not null then
    insert into ww.history (game_id, run, name, winner, players, started_at, ended_at, record)
    values (p_id, (p_history->>'run')::int, p_history->>'name', p_history->>'winner', (p_history->>'players')::int,
      to_timestamp((p_history->>'startedAt')::double precision / 1000), to_timestamp((p_history->>'endedAt')::double precision / 1000), p_history->'record')
    on conflict (game_id, run) do update set winner = excluded.winner, ended_at = excluded.ended_at, record = excluded.record;
  end if;
  -- The signal carries only a version number, never game data.
  foreach t in array p_topics loop
    perform realtime.send(jsonb_build_object('v', p_version + 1), 'ping', t, false);
  end loop;
  return true;
end $$;

create function public.ww_list(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform ww.guard(p_secret);
  return jsonb_build_object(
    'games', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'name', x.name, 'phase', x.phase, 'round', x.state->'round', 'players', jsonb_array_length(x.state->'players'), 'createdAt', x.created_at, 'updatedAt', x.updated_at) order by x.updated_at desc) from (select * from ww.games order by updated_at desc limit 50) x), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('gameId', h.game_id, 'run', h.run, 'name', h.name, 'winner', h.winner, 'players', h.players, 'startedAt', h.started_at, 'endedAt', h.ended_at) order by h.ended_at desc) from (select * from ww.history order by ended_at desc limit 200) h), '[]'::jsonb));
end $$;

create function public.ww_history(p_secret text, p_id uuid, p_run int) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform ww.guard(p_secret);
  return (select record from ww.history where game_id = p_id and run = p_run);
end $$;

create function public.ww_delete(p_secret text, p_id uuid, p_run int default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform ww.guard(p_secret);
  if p_run is null then delete from ww.games where id = p_id; else delete from ww.history where game_id = p_id and run = p_run; end if;
end $$;

create function public.ww_rate(p_secret text, p_key text, p_limit int, p_seconds int) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform ww.guard(p_secret);
  insert into ww.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
    on conflict (key) do update set hits = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
      window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
    returning hits into n;
  if random() < 0.01 then delete from ww.rate_limits where window_start < now() - interval '1 day'; end if;
  return n <= p_limit;
end $$;

-- Only the API role may call the functions, and each call still needs the server secret.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'ww\_%' loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon', f);
  end loop;
end $$;
revoke all on function ww.guard(text) from public;
