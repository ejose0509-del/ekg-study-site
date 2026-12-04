-- EKG Study: database schema. Run once in the Supabase SQL editor.

-- Student profiles: one row per account, created automatically at sign-up.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 24),
  class_day text not null check (class_day in ('yellow', 'blue')),
  created_at timestamptz not null default now()
);

-- Points earned in each activity. One row per finished round.
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  activity text not null check (activity in ('placement3d', 'placement2d', 'scenario', 'strips', 'rate', 'twelve', 'flashcards')),
  points int not null check (points between 0 and 500),
  correct int not null default 0 check (correct >= 0),
  total int not null default 0 check (total >= 0),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists scores_user_created on public.scores (user_id, created_at desc);
create index if not exists scores_created on public.scores (created_at desc);

-- Flashcard spaced-repetition state per student per card.
create table if not exists public.card_state (
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_id text not null,
  ease real not null default 2.5,
  interval_days int not null default 0,
  reps int not null default 0,
  lapses int not null default 0,
  due_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

-- Create the profile from the sign-up form (display name + Yellow/Blue day).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, class_day)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Student'), 24),
    case when new.raw_user_meta_data ->> 'class_day' in ('yellow', 'blue') then new.raw_user_meta_data ->> 'class_day' else 'yellow' end
  );
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row level security: students read the class roster (names + day only), and write only their own rows.
alter table public.profiles enable row level security;
alter table public.scores enable row level security;
alter table public.card_state enable row level security;

drop policy if exists "profiles readable by signed-in students" on public.profiles;
create policy "profiles readable by signed-in students" on public.profiles for select to authenticated using (true);
drop policy if exists "students update own profile" on public.profiles;
create policy "students update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "students read own scores" on public.scores;
create policy "students read own scores" on public.scores for select to authenticated using (auth.uid() = user_id);
drop policy if exists "students add own scores" on public.scores;
create policy "students add own scores" on public.scores for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "students manage own cards" on public.card_state;
create policy "students manage own cards" on public.card_state for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Leaderboard: totals only (no emails), for all time or the current week (weeks start Monday).
create or replace function public.leaderboard(period text default 'all')
returns table (user_id uuid, display_name text, class_day text, points bigint, rounds bigint)
language sql security definer set search_path = public stable as $$
  select p.id, p.display_name, p.class_day, coalesce(sum(s.points), 0) as points, count(s.id) as rounds
  from public.profiles p
  left join public.scores s on s.user_id = p.id
    and (period = 'all' or s.created_at >= date_trunc('week', now()))
  group by p.id
  order by points desc, p.display_name
  limit 200;
$$;
revoke all on function public.leaderboard(text) from public, anon;
grant execute on function public.leaderboard(text) to authenticated;

-- Rate limit: at most 60 score rows per student per hour (stops point farming by script).
create or replace function public.scores_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.scores where user_id = new.user_id and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many rounds in the last hour. Take a break and try again later.';
  end if;
  return new;
end $$;
drop trigger if exists scores_rate_limit on public.scores;
create trigger scores_rate_limit before insert on public.scores
  for each row execute function public.scores_rate_limit();
