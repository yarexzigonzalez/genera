-- Genera: count an AI request only after Groq actually answered.
--
-- Before: consume_ai_quota() added 1 before calling Groq, so built-in fallbacks
-- (rate limits, errors) still used up the officer's daily allowance.
-- Now the server checks the caps first, and records usage (with tokens) only on success.
--
-- Run this AFTER 20261130000001_genera_init.sql (SQL Editor → New query → paste → Run).

alter table public.ai_usage add column tokens integer not null default 0;

drop function public.consume_ai_quota(uuid, text, integer, integer);

-- Read-only check. Per-officer cap counts every AI request (all buckets) today.
-- App-wide caps are per bucket (one bucket = one Groq model), in requests and tokens.
create function public.check_ai_quota(
  p_user uuid,
  p_bucket text,
  p_user_limit integer,
  p_global_runs integer,
  p_global_tokens integer
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when u.runs >= p_user_limit then jsonb_build_object('allowed', false, 'reason', 'user', 'user_runs', u.runs)
    when g.runs >= p_global_runs or g.tokens >= p_global_tokens then jsonb_build_object('allowed', false, 'reason', 'global', 'user_runs', u.runs)
    else jsonb_build_object('allowed', true, 'user_runs', u.runs)
  end
  from
    (select coalesce(sum(runs), 0) as runs from public.ai_usage where user_id = p_user and day = current_date) as u,
    (select coalesce(sum(runs), 0) as runs, coalesce(sum(tokens), 0) as tokens
       from public.ai_usage where day = current_date and bucket = p_bucket) as g
$$;

-- Called only after Groq returned an answer.
create function public.record_ai_usage(p_user uuid, p_bucket text, p_tokens integer)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_usage (user_id, day, bucket, runs, tokens)
  values (p_user, current_date, p_bucket, 1, greatest(coalesce(p_tokens, 0), 0))
  on conflict (user_id, day, bucket) do update
    set runs = public.ai_usage.runs + 1,
        tokens = public.ai_usage.tokens + excluded.tokens;
$$;

revoke execute on function public.check_ai_quota(uuid, text, integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.record_ai_usage(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.check_ai_quota(uuid, text, integer, integer, integer) to service_role;
grant execute on function public.record_ai_usage(uuid, text, integer) to service_role;
