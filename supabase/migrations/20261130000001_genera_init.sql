-- Genera: initial schema
-- Run once in the Supabase SQL editor (or `supabase db push`).
--
-- Project settings this assumes:
--   * "Auto-grant API access to new tables" is OFF  -> every GRANT below is explicit.
--   * "Auto-enable RLS on new tables" is ON         -> RLS is also enabled explicitly, with a policy per table.
--
-- Security model:
--   * Officers only ever see clubs they are members of (is_club_member()).
--   * The `anon` role gets nothing. Signed-out visitors use the local-only demo.
--   * There are deliberately NO columns for passwords, recovery codes, or recovery contacts.
--   * A task can't be "done" without a verification note (checked here too, not just in the app).
--   * ai_usage and human verification can only be written with the service-role key (server only).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  human_verified_at timestamptz,
  ai_opt_in_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null default '' check (char_length(name) <= 120),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.club_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'officer' check (role in ('owner', 'officer')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create table public.club_invites (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  invited_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (club_id, email)
);

create table public.accounts (
  club_id uuid not null references public.clubs (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  service_name text not null check (char_length(service_name) between 1 and 200),
  category text not null check (category in ('Email', 'Storage/Files', 'Social Media', 'Website', 'Finance/Payments', 'Communication', 'Other')),
  purpose text not null default '' check (char_length(purpose) <= 1000),
  responsible_owner text not null default '' check (char_length(responsible_owner) <= 200),
  ownership_status text not null check (ownership_status in ('confirmed', 'unclear', 'former_officer')),
  incoming_access text not null check (incoming_access in ('confirmed', 'unconfirmed')),
  recovery_status text not null check (recovery_status in ('current', 'former_officer', 'unknown')),
  notes text not null default '' check (char_length(notes) <= 4000),
  ai_suggested boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (club_id, id)
);

create table public.access_entries (
  club_id uuid not null,
  id text not null check (char_length(id) between 1 and 100),
  account_id text not null,
  person_or_role text not null check (char_length(person_or_role) between 1 and 200),
  officer_status text not null check (officer_status in ('current', 'former')),
  access_reviewed boolean not null default false,
  decision text not null check (decision in ('retain', 'remove', 'undecided')),
  ai_suggested boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (club_id, id),
  foreign key (club_id, account_id) references public.accounts (club_id, id) on delete cascade
);

create table public.tasks (
  club_id uuid not null references public.clubs (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 300),
  title text not null check (char_length(title) between 1 and 300),
  category text not null check (category in ('Account access & ownership', 'Files & document transfer', 'Recovery & admin continuity')),
  priority text not null check (priority in ('high', 'medium', 'low')),
  account_id text not null default '',
  status text not null check (status in ('todo', 'done')),
  assignee text not null default '' check (char_length(assignee) <= 120),
  verification_note text not null default '' check (char_length(verification_note) <= 2000),
  completed_date text not null default '' check (completed_date = '' or completed_date ~ '^\d{4}-\d{2}-\d{2}$'),
  source text not null check (source in ('auto', 'manual')),
  ai_suggested boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (club_id, id),
  -- Core rule: "done" means a person confirmed it and wrote how.
  constraint tasks_done_needs_note check (status <> 'done' or char_length(btrim(verification_note)) > 0)
);

-- Daily AI usage counters (written only by the server with the service-role key).
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  bucket text not null check (bucket in ('agent', 'light')),
  runs integer not null default 0,
  primary key (user_id, day, bucket)
);

create index club_members_user_idx on public.club_members (user_id);
create index club_invites_email_idx on public.club_invites (email) where accepted_at is null;
create index ai_usage_day_idx on public.ai_usage (day, bucket);

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so policies don't recurse through RLS)
-- ---------------------------------------------------------------------------

create function public.is_club_member(p_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.club_members m
    where m.club_id = p_club and m.user_id = (select auth.uid())
  );
$$;

create function public.is_club_owner(p_club uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.club_members m
    where m.club_id = p_club and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- Creates a club and makes the caller its owner, in one step.
create function public.create_club(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_club uuid;
begin
  if v_user is null then
    raise exception 'Sign in to create a club';
  end if;
  insert into public.clubs (name, created_by)
  values (left(coalesce(btrim(p_name), ''), 120), v_user)
  returning id into v_club;
  insert into public.club_members (club_id, user_id, role) values (v_club, v_user, 'owner');
  return v_club;
end;
$$;

-- Adds the caller to every club that invited their (Google-verified) email address.
create function public.accept_my_invites()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text := lower(coalesce((select auth.jwt()) ->> 'email', ''));
  v_count integer;
begin
  if v_user is null or v_email = '' then
    return 0;
  end if;
  insert into public.club_members (club_id, user_id, role)
  select i.club_id, v_user, 'officer'
  from public.club_invites i
  where i.email = v_email and i.accepted_at is null
  on conflict (club_id, user_id) do nothing;
  update public.club_invites set accepted_at = now()
  where email = v_email and accepted_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Members of a club with their email, visible only to other members of that club.
create function public.club_roster(p_club uuid)
returns table (user_id uuid, email text, display_name text, role text, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_club_member(p_club) then
    raise exception 'Not a member of this club';
  end if;
  return query
    select m.user_id, coalesce(p.email, ''), coalesce(p.display_name, ''), m.role, m.joined_at
    from public.club_members m
    left join public.profiles p on p.user_id = m.user_id
    where m.club_id = p_club
    order by m.joined_at;
end;
$$;

-- Counts one AI run against a per-user and an app-wide daily cap. Server-only.
create function public.consume_ai_quota(p_user uuid, p_bucket text, p_user_limit integer, p_global_limit integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_runs integer;
  v_global_runs integer;
begin
  -- Serialize per bucket so two requests can't both slip under the global cap.
  perform pg_advisory_xact_lock(hashtext('genera_ai_' || p_bucket));
  select coalesce(sum(runs), 0) into v_global_runs from public.ai_usage where day = current_date and bucket = p_bucket;
  select coalesce(max(runs), 0) into v_user_runs from public.ai_usage where user_id = p_user and day = current_date and bucket = p_bucket;
  if v_user_runs >= p_user_limit then
    return jsonb_build_object('allowed', false, 'reason', 'user', 'user_runs', v_user_runs, 'global_runs', v_global_runs);
  end if;
  if v_global_runs >= p_global_limit then
    return jsonb_build_object('allowed', false, 'reason', 'global', 'user_runs', v_user_runs, 'global_runs', v_global_runs);
  end if;
  insert into public.ai_usage (user_id, day, bucket, runs) values (p_user, current_date, p_bucket, 1)
  on conflict (user_id, day, bucket) do update set runs = public.ai_usage.runs + 1;
  return jsonb_build_object('allowed', true, 'user_runs', v_user_runs + 1, 'global_runs', v_global_runs + 1);
end;
$$;

-- Keep updated_at current.
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger accounts_touch before update on public.accounts for each row execute function public.touch_updated_at();
create trigger access_entries_touch before update on public.access_entries for each row execute function public.touch_updated_at();
create trigger tasks_touch before update on public.tasks for each row execute function public.touch_updated_at();

-- Create a profile row for every new sign-in.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, email, display_name)
  values (new.id, lower(coalesce(new.email, '')), coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Profiles for anyone who signed in before this migration ran.
insert into public.profiles (user_id, email, display_name)
select u.id, lower(coalesce(u.email, '')), coalesce(u.raw_user_meta_data ->> 'full_name', '')
from auth.users u
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_invites enable row level security;
alter table public.accounts enable row level security;
alter table public.access_entries enable row level security;
alter table public.tasks enable row level security;
alter table public.ai_usage enable row level security; -- no policies: only the service role (which bypasses RLS) uses it

create policy "profiles: read own" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "clubs: members read" on public.clubs
  for select to authenticated using (public.is_club_member(id));
create policy "clubs: members rename" on public.clubs
  for update to authenticated using (public.is_club_member(id)) with check (public.is_club_member(id));
create policy "clubs: owners delete" on public.clubs
  for delete to authenticated using (public.is_club_owner(id));

create policy "members: members read" on public.club_members
  for select to authenticated using (public.is_club_member(club_id));
create policy "members: leave or owner removes" on public.club_members
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_club_owner(club_id));

create policy "invites: members and invitee read" on public.club_invites
  for select to authenticated using (
    public.is_club_member(club_id) or email = lower(coalesce((select auth.jwt()) ->> 'email', ''))
  );
create policy "invites: members invite" on public.club_invites
  for insert to authenticated with check (public.is_club_member(club_id) and invited_by = (select auth.uid()));
create policy "invites: members revoke" on public.club_invites
  for delete to authenticated using (public.is_club_member(club_id));

create policy "accounts: members all" on public.accounts
  for all to authenticated using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));
create policy "access: members all" on public.access_entries
  for all to authenticated using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));
create policy "tasks: members all" on public.tasks
  for all to authenticated using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));

-- ---------------------------------------------------------------------------
-- Grants (auto-grant is off, so nothing is reachable through the API without these)
-- ---------------------------------------------------------------------------

grant usage on schema public to authenticated, service_role;

-- Start from nothing, even if the project's default privileges hand out table access
-- (e.g. the auto-grant setting is on, or the local CLI stack). Then grant only what's needed.
revoke all on public.profiles, public.clubs, public.club_members, public.club_invites,
  public.accounts, public.access_entries, public.tasks, public.ai_usage from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (ai_opt_in_at, display_name) on public.profiles to authenticated; -- NOT human_verified_at
grant select, delete on public.clubs to authenticated;
grant update (name) on public.clubs to authenticated;
grant select, delete on public.club_members to authenticated;
grant select, insert, delete on public.club_invites to authenticated;
grant select, insert, update, delete on public.accounts to authenticated;
grant select, insert, update, delete on public.access_entries to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;

grant select, insert, update, delete on public.profiles, public.ai_usage to service_role;
grant select on public.clubs, public.club_members to service_role;

revoke execute on function public.is_club_member(uuid) from public, anon;
revoke execute on function public.is_club_owner(uuid) from public, anon;
revoke execute on function public.create_club(text) from public, anon;
revoke execute on function public.accept_my_invites() from public, anon;
revoke execute on function public.club_roster(uuid) from public, anon;
revoke execute on function public.consume_ai_quota(uuid, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.is_club_member(uuid) to authenticated;
grant execute on function public.is_club_owner(uuid) to authenticated;
grant execute on function public.create_club(text) to authenticated;
grant execute on function public.accept_my_invites() to authenticated;
grant execute on function public.club_roster(uuid) to authenticated;
grant execute on function public.consume_ai_quota(uuid, text, integer, integer) to service_role;
