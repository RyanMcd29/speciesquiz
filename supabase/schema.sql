create extension if not exists pgcrypto;

create table if not exists public.species (
  id text primary key,
  image_file text not null,
  image_path text not null,
  category text not null,
  common_name text not null default '',
  raw_common_name text not null,
  raw_scientific_name text not null,
  accepted_scientific_name text not null default '',
  aliases jsonb not null default '[]'::jsonb,
  verification_source_url text not null,
  verification_status text not null,
  rank text not null,
  playable boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null,
  settings jsonb not null,
  current_question_index integer not null default 0,
  current_question_id uuid,
  question_started_at timestamptz,
  question_ends_at timestamptz,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_hosts (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  host_session_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  session_id text not null,
  nickname text not null,
  normalized_nickname text not null,
  score integer not null default 0,
  connected boolean not null default true,
  eligible_from_question_index integer not null default 0,
  last_answered_question_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, session_id),
  unique (room_id, normalized_nickname)
);

create table if not exists public.room_questions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  order_index integer not null,
  species_id text not null,
  image_path text not null,
  category text not null,
  common_name text not null default '',
  correct_scientific_name text not null,
  options jsonb not null,
  created_at timestamptz not null default now(),
  unique (room_id, order_index)
);

create table if not exists public.room_answers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  room_question_id uuid not null references public.room_questions(id) on delete cascade,
  player_id uuid not null references public.room_players(id) on delete cascade,
  selected_option text not null,
  is_correct boolean not null,
  response_ms integer not null default 0,
  score_awarded integer not null default 0,
  created_at timestamptz not null default now(),
  unique (room_question_id, player_id)
);

alter table public.species drop constraint if exists species_category_check;
alter table public.species add constraint species_category_check
  check (category in ('fish', 'invertebrate', 'seaweed')) not valid;
alter table public.species validate constraint species_category_check;

alter table public.species drop constraint if exists species_verification_status_check;
alter table public.species add constraint species_verification_status_check
  check (verification_status in ('verified', 'reviewed', 'needs_review', 'corrupt_asset')) not valid;
alter table public.species validate constraint species_verification_status_check;

alter table public.species drop constraint if exists species_rank_check;
alter table public.species add constraint species_rank_check
  check (rank in ('species', 'genus', 'family', 'unknown')) not valid;
alter table public.species validate constraint species_rank_check;

alter table public.rooms drop constraint if exists rooms_status_check;
alter table public.rooms add constraint rooms_status_check
  check (status in ('lobby', 'question', 'leaderboard', 'finished'));

alter table public.room_players add column if not exists eligible_from_question_index integer not null default 0;

alter table public.room_questions drop constraint if exists room_questions_category_check;
alter table public.room_questions add constraint room_questions_category_check
  check (category in ('fish', 'invertebrate', 'seaweed'));

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'rooms'
      and column_name = 'host_session_id'
  ) then
    execute $sql$
      insert into public.room_hosts (room_id, host_session_id)
      select id, host_session_id
      from public.rooms
      where host_session_id is not null
      on conflict (room_id) do update
      set host_session_id = excluded.host_session_id,
          updated_at = now()
    $sql$;
    execute 'alter table public.rooms drop column host_session_id';
  end if;
end $$;

create index if not exists idx_room_players_room_id on public.room_players (room_id);
create index if not exists idx_room_questions_room_id on public.room_questions (room_id);
create index if not exists idx_room_answers_room_id on public.room_answers (room_id);

alter table public.species enable row level security;
alter table public.rooms enable row level security;
alter table public.room_hosts enable row level security;
alter table public.room_players enable row level security;
alter table public.room_questions enable row level security;
alter table public.room_answers enable row level security;

drop policy if exists "Public species read" on public.species;

drop policy if exists "Public room read" on public.rooms;
create policy "Public room read"
  on public.rooms
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public room hosts read" on public.room_hosts;
drop policy if exists "Public room players read" on public.room_players;
drop policy if exists "Public room questions read" on public.room_questions;
drop policy if exists "Public room answers read" on public.room_answers;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'rooms'
    ) then
      execute 'alter publication supabase_realtime add table public.rooms';
    end if;

    if exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'room_players'
    ) then
      execute 'alter publication supabase_realtime drop table public.room_players';
    end if;

    if exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'room_questions'
    ) then
      execute 'alter publication supabase_realtime drop table public.room_questions';
    end if;

    if exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'room_answers'
    ) then
      execute 'alter publication supabase_realtime drop table public.room_answers';
    end if;
  end if;
end $$;
