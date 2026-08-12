-- Earn Chat professional rebuild compatibility layer
-- Additive migration only. Existing production tables and RPCs remain authoritative.
-- Referral requirement counts a referred user immediately after successful registration.

begin;

create or replace function public.earn_chat_v4_get_config()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.get_earnchat_business_config();
$$;

revoke all on function public.earn_chat_v4_get_config() from public;
grant execute on function public.earn_chat_v4_get_config() to anon, authenticated, service_role;

create or replace function public.earn_chat_v4_referral_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_total integer := 0;
  v_qualified integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;

  select count(*)::integer,
         count(*) filter (where status = 'qualified')::integer
  into v_total, v_qualified
  from public.earnchat_referrals
  where referrer_id = v_uid;

  return jsonb_build_object(
    'confirmed', v_total,
    'pending', greatest(v_total - v_qualified, 0),
    'qualified', v_qualified,
    'total', v_total
  );
end;
$$;

revoke all on function public.earn_chat_v4_referral_stats() from public;
grant execute on function public.earn_chat_v4_referral_stats() to authenticated, service_role;

create or replace function public.earn_chat_v4_withdrawal_readiness()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  p public.profiles%rowtype;
  s public.earnchat_business_settings%rowtype;
  cfg jsonb;
  referral_cfg jsonb;
  kyc_cfg jsonb;
  v_referrals integer := 0;
  v_required_referrals integer := 5;
  v_required_days integer := 5;
  v_minimum bigint := 20000;
  v_kyc_required boolean := true;
  v_balance bigint := 0;
  v_days integer := 0;
  ok_days boolean;
  ok_balance boolean;
  ok_referrals boolean;
  ok_kyc boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;

  select * into p from public.profiles where id = v_uid;
  if not found then raise exception 'Profile unavailable'; end if;

  select * into s from public.earnchat_business_settings where id = true;
  cfg := coalesce(s.withdrawal_config, '{}'::jsonb);
  referral_cfg := coalesce(s.referral_config, '{}'::jsonb);
  kyc_cfg := coalesce(s.kyc_config, '{}'::jsonb);

  v_required_referrals := greatest(0, coalesce((cfg->>'required_referrals')::integer, (referral_cfg->>'required_referrals')::integer, 5));
  v_required_days := greatest(1, coalesce((cfg->>'required_active_days')::integer, (cfg->>'required_days')::integer, 5));
  v_minimum := greatest(0, coalesce((cfg->>'minimum_withdrawal_ngn')::bigint, (cfg->>'minimum')::bigint, s.referral_withdraw_min_ngn, 20000));
  v_kyc_required := coalesce((cfg->>'kyc_required')::boolean, (kyc_cfg->>'required_for_withdrawal')::boolean, s.kyc_enabled, true);

  select count(*)::integer into v_referrals
  from public.earnchat_referrals
  where referrer_id = v_uid;

  v_days := greatest(coalesce(p.active_days_count, 0), current_date - coalesce(p.account_created_at::date, p.created_at::date, current_date) + 1);
  v_balance := greatest(coalesce(p.work_available_balance, 0), coalesce(p.balance, 0));

  ok_days := v_days >= v_required_days;
  ok_balance := v_balance >= v_minimum;
  ok_referrals := v_referrals >= v_required_referrals;
  ok_kyc := (not v_kyc_required) or coalesce(p.kyc_status = 'approved', p.kyc_done, false);

  return jsonb_build_object(
    'days', ok_days,
    'balance', ok_balance,
    'referrals', ok_referrals,
    'kyc', ok_kyc,
    'ready', ok_days and ok_balance and ok_referrals and ok_kyc and not coalesce(p.security_review_required,false) and not coalesce(p.earning_suspended,false),
    'current_days', v_days,
    'current_balance', v_balance,
    'current_referrals', v_referrals,
    'required_days', v_required_days,
    'minimum_balance', v_minimum,
    'required_referrals', v_required_referrals
  );
end;
$$;

revoke all on function public.earn_chat_v4_withdrawal_readiness() from public;
grant execute on function public.earn_chat_v4_withdrawal_readiness() to authenticated, service_role;

create or replace function public.earn_chat_v4_request_withdrawal(
  p_bank text,
  p_account_number text,
  p_account_name text,
  p_amount bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ready jsonb;
  result_row record;
begin
  v_ready := public.earn_chat_v4_withdrawal_readiness();
  if not coalesce((v_ready->>'ready')::boolean,false) then
    raise exception 'Withdrawal requirements are not complete';
  end if;

  select * into result_row
  from public.request_withdrawal(p_bank,p_account_number,p_account_name,p_amount)
  limit 1;

  return jsonb_build_object(
    'request_id', result_row.request_id,
    'status', result_row.request_status,
    'new_balance', result_row.new_balance,
    'requested_at', result_row.requested_at
  );
end;
$$;

revoke all on function public.earn_chat_v4_request_withdrawal(text,text,text,bigint) from public;
grant execute on function public.earn_chat_v4_request_withdrawal(text,text,text,bigint) to authenticated, service_role;

create or replace function public.earn_chat_v4_admin_save_config(p_config jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  before_row jsonb;
  v_version bigint;
begin
  perform public.earnchat_assert_admin();
  if p_config is null or jsonb_typeof(p_config) <> 'object' then
    raise exception 'Configuration payload must be an object' using errcode='22023';
  end if;

  select to_jsonb(s) into before_row from public.earnchat_business_settings s where id=true;

  update public.earnchat_business_settings
  set
    signup_bonus_ngn = greatest(0, coalesce((p_config->>'signupBonus')::bigint, signup_bonus_ngn)),
    daily_cap_ngn = greatest(0, coalesce((p_config->>'dailyCap')::bigint, daily_cap_ngn)),
    general_config = coalesce(general_config,'{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
      'brand_name', nullif(trim(p_config->>'brandName'),''),
      'support_email', nullif(trim(p_config->>'supportEmail'),''),
      'community_url', coalesce(p_config->>'communityUrl',''),
      'site_url', nullif(trim(p_config->>'siteUrl'),'')
    )),
    landing_config = coalesce(landing_config,'{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
      'hero_title', nullif(trim(p_config->>'heroTitle'),''),
      'hero_subtitle', nullif(trim(p_config->>'heroSubtitle'),'')
    )),
    referral_config = coalesce(referral_config,'{}'::jsonb) || jsonb_build_object(
      'required_referrals', greatest(0, coalesce((p_config->>'requiredReferrals')::integer,5)),
      'count_on_registration', true,
      'direct_referral_only', true
    ),
    withdrawal_config = coalesce(withdrawal_config,'{}'::jsonb) || jsonb_build_object(
      'minimum_withdrawal_ngn', greatest(0, coalesce((p_config->>'minWithdrawal')::bigint,20000)),
      'required_active_days', greatest(1, coalesce((p_config->>'requiredDays')::integer,5)),
      'required_referrals', greatest(0, coalesce((p_config->>'requiredReferrals')::integer,5)),
      'kyc_required', coalesce((p_config->>'kycRequired')::boolean,true)
    ),
    kyc_config = coalesce(kyc_config,'{}'::jsonb) || jsonb_build_object(
      'required_for_withdrawal', coalesce((p_config->>'kycRequired')::boolean,true)
    ),
    feature_flags = coalesce(feature_flags,'{}'::jsonb) || jsonb_build_object(
      'sponsored_visits', coalesce((p_config->>'enableSponsored')::boolean,true),
      'leaderboard', coalesce((p_config->>'enableLeaderboard')::boolean,true),
      'daily_cap_enabled', coalesce((p_config->>'dailyCapEnabled')::boolean,false)
    ),
    configuration_version = configuration_version + 1,
    updated_at = now(),
    updated_by = auth.uid()
  where id=true
  returning configuration_version into v_version;

  insert into public.earnchat_admin_audit(admin_id,action,target_type,target_id,details)
  values(auth.uid(),'professional_configuration_updated','business_configuration',null,
    jsonb_build_object('before',before_row,'after',p_config,'configuration_version',v_version));

  return public.earn_chat_v4_get_config();
exception when invalid_text_representation then
  raise exception 'Configuration contains an invalid number or boolean value' using errcode='22023';
end;
$$;

revoke all on function public.earn_chat_v4_admin_save_config(jsonb) from public;
grant execute on function public.earn_chat_v4_admin_save_config(jsonb) to authenticated, service_role;

-- Guided sessions are additive content. They do not replace the existing chat/task ledger.
create table if not exists public.earn_chat_v4_guided_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'Getting Started',
  reward_amount bigint not null default 0 check (reward_amount >= 0),
  required_day integer null check (required_day is null or required_day >= 1),
  repeatable boolean not null default false,
  active boolean not null default true,
  display_order integer not null default 100,
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps)='array'),
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.earn_chat_v4_guided_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.earn_chat_v4_guided_sessions(id) on delete cascade,
  completion_key text not null,
  reward_amount bigint not null default 0,
  created_at timestamptz not null default now(),
  unique(user_id, session_id, completion_key)
);

alter table public.earn_chat_v4_guided_sessions enable row level security;
alter table public.earn_chat_v4_guided_completions enable row level security;
revoke all on public.earn_chat_v4_guided_sessions from anon, authenticated;
revoke all on public.earn_chat_v4_guided_completions from anon, authenticated;

insert into public.earn_chat_v4_guided_sessions(title,description,category,reward_amount,required_day,repeatable,active,display_order,steps)
select * from (values
  ('Welcome to Earn Chat','Learn how your dashboard, activities and withdrawal journey work.','Getting Started',1000,1,false,true,10,'[{"id":"welcome-1","message":"Welcome to Earn Chat. Your dashboard shows your real progress, available activities and withdrawal requirements in one place.","replies":["Got it"]},{"id":"welcome-2","message":"You can earn from eligible guided sessions and activities that are available to your account. Rewards are recorded by the backend after completion.","replies":["Continue"]},{"id":"welcome-3","message":"Your first withdrawal depends on the current configured minimum, the required number of days, your referral count and verification status. You can always track these from your dashboard.","replies":["Finish session"]}]'::jsonb),
  ('Build Your Progress','A short guide to staying active and using available earning opportunities.','Progress',750,2,false,true,20,'[{"id":"progress-1","message":"Each active day moves your account closer to the withdrawal requirement. Complete the activities available to you instead of rushing through random links.","replies":["Continue"]},{"id":"progress-2","message":"Your referral requirement counts real people who register successfully through your referral link. Referral reward qualification can still be reviewed separately.","replies":["Understood"]},{"id":"progress-3","message":"Check your dashboard after each session or task. It will show the next useful action based on your actual account state.","replies":["Finish session"]}]'::jsonb),
  ('Withdrawal Readiness','Understand what must be complete before requesting your first withdrawal.','Withdrawal',500,3,false,true,30,'[{"id":"withdraw-1","message":"Before withdrawal, your account checks the configured minimum balance, required active days, registered referrals and verification status.","replies":["Continue"]},{"id":"withdraw-2","message":"Those checks are validated by the backend. Changing browser values cannot unlock a withdrawal.","replies":["Continue"]},{"id":"withdraw-3","message":"When every requirement is complete, the withdrawal page will let you submit your payout details for review.","replies":["Finish session"]}]'::jsonb)
) as seed(title,description,category,reward_amount,required_day,repeatable,active,display_order,steps)
where not exists (select 1 from public.earn_chat_v4_guided_sessions);

create or replace function public.earn_chat_v4_list_guided_sessions()
returns table(
  id uuid,
  title text,
  description text,
  category text,
  reward_amount bigint,
  required_day integer,
  repeatable boolean,
  active boolean,
  display_order integer,
  steps jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.id,s.title,s.description,s.category,s.reward_amount,s.required_day,s.repeatable,s.active,s.display_order,s.steps
  from public.earn_chat_v4_guided_sessions s
  where s.active
  order by s.display_order,s.created_at;
$$;

revoke all on function public.earn_chat_v4_list_guided_sessions() from public;
grant execute on function public.earn_chat_v4_list_guided_sessions() to anon, authenticated, service_role;

create or replace function public.earn_chat_v4_admin_list_guided_sessions()
returns setof public.earn_chat_v4_guided_sessions
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.earnchat_assert_admin();
  return query select * from public.earn_chat_v4_guided_sessions order by display_order,created_at;
end;
$$;

revoke all on function public.earn_chat_v4_admin_list_guided_sessions() from public;
grant execute on function public.earn_chat_v4_admin_list_guided_sessions() to authenticated, service_role;

create or replace function public.earn_chat_v4_admin_save_guided_session(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid := nullif(p_payload->>'id','')::uuid;
  v_steps jsonb := coalesce(p_payload->'steps','[]'::jsonb);
  v_result uuid;
begin
  perform public.earnchat_assert_admin();
  if char_length(trim(coalesce(p_payload->>'title',''))) < 3 then raise exception 'Session title is required'; end if;
  if jsonb_typeof(v_steps) <> 'array' or jsonb_array_length(v_steps) = 0 then raise exception 'At least one guided step is required'; end if;

  if v_id is null then
    insert into public.earn_chat_v4_guided_sessions(title,description,category,reward_amount,required_day,repeatable,active,display_order,steps,created_by)
    values(trim(p_payload->>'title'),coalesce(p_payload->>'description',''),coalesce(nullif(trim(p_payload->>'category'),''),'General'),greatest(0,coalesce((p_payload->>'reward_amount')::bigint,0)),nullif(p_payload->>'required_day','')::integer,coalesce((p_payload->>'repeatable')::boolean,false),coalesce((p_payload->>'active')::boolean,true),coalesce((p_payload->>'display_order')::integer,100),v_steps,auth.uid())
    returning id into v_result;
  else
    update public.earn_chat_v4_guided_sessions set
      title=trim(p_payload->>'title'),description=coalesce(p_payload->>'description',''),category=coalesce(nullif(trim(p_payload->>'category'),''),'General'),
      reward_amount=greatest(0,coalesce((p_payload->>'reward_amount')::bigint,reward_amount)),required_day=nullif(p_payload->>'required_day','')::integer,
      repeatable=coalesce((p_payload->>'repeatable')::boolean,repeatable),active=coalesce((p_payload->>'active')::boolean,active),display_order=coalesce((p_payload->>'display_order')::integer,display_order),steps=v_steps,updated_at=now()
    where id=v_id returning id into v_result;
    if v_result is null then raise exception 'Guided session not found'; end if;
  end if;

  insert into public.earnchat_admin_audit(admin_id,action,target_type,target_id,details)
  values(auth.uid(),case when v_id is null then 'guided_session_created' else 'guided_session_updated' end,'guided_session',v_result,p_payload);
  return v_result;
end;
$$;

revoke all on function public.earn_chat_v4_admin_save_guided_session(jsonb) from public;
grant execute on function public.earn_chat_v4_admin_save_guided_session(jsonb) to authenticated, service_role;

create or replace function public.earn_chat_v4_admin_delete_guided_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.earnchat_assert_admin();
  if exists(select 1 from public.earn_chat_v4_guided_completions where session_id=p_session_id) then
    update public.earn_chat_v4_guided_sessions set active=false,updated_at=now() where id=p_session_id;
  else
    delete from public.earn_chat_v4_guided_sessions where id=p_session_id;
  end if;
  return found;
end;
$$;

revoke all on function public.earn_chat_v4_admin_delete_guided_session(uuid) from public;
grant execute on function public.earn_chat_v4_admin_delete_guided_session(uuid) to authenticated, service_role;

create or replace function public.earn_chat_v4_claim_guided_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  s public.earn_chat_v4_guided_sessions%rowtype;
  p public.profiles%rowtype;
  v_key text;
  v_country text;
  v_reward bigint;
  v_credited bigint := 0;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select * into s from public.earn_chat_v4_guided_sessions where id=p_session_id and active;
  if not found then raise exception 'Guided session is unavailable'; end if;
  select * into p from public.profiles where id=v_uid for update;
  if not found or coalesce(p.earning_suspended,false) or coalesce(p.security_review_required,false) then raise exception 'Earning is currently unavailable'; end if;
  if s.required_day is not null and greatest(coalesce(p.active_days_count,0),coalesce(p.day,1)) < s.required_day then raise exception 'This session is not available yet'; end if;

  v_key := case when s.repeatable then current_date::text else 'once' end;
  if exists(select 1 from public.earn_chat_v4_guided_completions where user_id=v_uid and session_id=s.id and completion_key=v_key) then
    raise exception 'This guided session has already been completed';
  end if;

  v_country := case when coalesce(p.country,p.country_code,'NG')='KE' then 'KE' else 'NG' end;
  v_reward := public.earnchat_country_amount(s.reward_amount,v_country);
  v_credited := public.earnchat_credit(v_uid,'work','guided_session',s.id,v_reward,v_country,'Guided session reward');
  perform public.mark_earnchat_active_day(v_uid);
  insert into public.earn_chat_v4_guided_completions(user_id,session_id,completion_key,reward_amount) values(v_uid,s.id,v_key,v_credited);
  return jsonb_build_object('session_id',s.id,'reward_amount',v_reward,'credited_amount',v_credited,'currency',case when v_country='KE' then 'KES' else 'NGN' end);
end;
$$;

revoke all on function public.earn_chat_v4_claim_guided_session(uuid) from public;
grant execute on function public.earn_chat_v4_claim_guided_session(uuid) to authenticated, service_role;

create or replace function public.earn_chat_v4_list_tasks()
returns table(
  id uuid,
  title text,
  description text,
  reward_amount bigint,
  task_type text,
  destination_url text,
  verification_type text,
  required boolean,
  active boolean,
  display_order integer,
  minimum_seconds integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select t.id,t.title,t.description,
         public.earnchat_country_amount(t.base_reward_ngn,coalesce(p.country,'NG')) as reward_amount,
         case when t.category='Visit' then 'sponsored' when t.external_url is null then 'internal' else 'other' end as task_type,
         t.external_url as destination_url,
         case when t.approval_type='instant' and not coalesce(t.proof_required,false) and coalesce(t.required_seconds,0)=0 then 'server' else 'workflow' end as verification_type,
         false as required,
         (t.status='active') as active,
         100 as display_order,
         coalesce(t.required_seconds,0) as minimum_seconds
  from public.earnchat_tasks t
  join public.profiles p on p.id=auth.uid()
  where t.status='active'
    and (t.starts_at is null or t.starts_at<=now())
    and (t.ends_at is null or t.ends_at>=now())
    and t.country_code in('ALL',coalesce(p.country,'NG'))
  order by t.created_at desc;
$$;

revoke all on function public.earn_chat_v4_list_tasks() from public;
grant execute on function public.earn_chat_v4_list_tasks() to authenticated, service_role;

create or replace function public.earn_chat_v4_claim_task(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  t public.earnchat_tasks%rowtype;
  started jsonb;
  submitted jsonb;
  claim_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
  select * into t from public.earnchat_tasks where id=p_task_id and status='active';
  if not found then raise exception 'Task unavailable'; end if;
  if t.approval_type<>'instant' or coalesce(t.proof_required,false) or coalesce(t.required_seconds,0)>0 then
    raise exception 'This activity requires the full task workflow';
  end if;
  started := public.start_earnchat_task(p_task_id);
  claim_id := nullif(started->>'claim_id','')::uuid;
  submitted := public.submit_earnchat_task(claim_id,'{}'::jsonb);
  return jsonb_build_object(
    'task_id',p_task_id,
    'credited_amount',coalesce((submitted->>'amount')::bigint,0),
    'reward_amount',coalesce((started->>'reward')::bigint,0),
    'status',submitted->>'status'
  );
end;
$$;

revoke all on function public.earn_chat_v4_claim_task(uuid) from public;
grant execute on function public.earn_chat_v4_claim_task(uuid) to authenticated, service_role;

commit;
