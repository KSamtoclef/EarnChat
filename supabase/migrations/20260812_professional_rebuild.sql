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

commit;
