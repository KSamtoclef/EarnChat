import { DEFAULT_SITE_CONFIG } from '../config/defaults';
import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { SiteConfig } from '../types';

type AnyRecord = Record<string, unknown>;
const object = (value: unknown): AnyRecord => value && typeof value === 'object' && !Array.isArray(value) ? value as AnyRecord : {};
const numberValue = (value: unknown, fallback: number) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const stringValue = (value: unknown, fallback: string) => typeof value === 'string' && value.trim() ? value.trim() : fallback;
const booleanValue = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : value === 'true' ? true : value === 'false' ? false : fallback;

function mapConfig(raw: unknown): SiteConfig {
  const root = object(raw);
  const config = object(root.config);
  const general = object(root.general_config || root.general || config.general);
  const landing = object(root.landing_config || root.landing || config.landing);
  const withdrawals = object(root.withdrawal_config || root.withdrawals || config.withdrawals);
  const referrals = object(root.referral_config || root.referrals || config.referrals);
  const kyc = object(root.kyc_config || root.kyc || config.kyc);
  const flags = object(root.feature_flags || root.features || config.feature_flags);

  return {
    ...DEFAULT_SITE_CONFIG,
    brandName: stringValue(general.brand_name ?? general.brandName ?? root.brand_name, DEFAULT_SITE_CONFIG.brandName),
    supportEmail: stringValue(general.support_email ?? general.supportEmail ?? root.support_email, DEFAULT_SITE_CONFIG.supportEmail),
    communityUrl: typeof (general.community_url ?? general.communityUrl) === 'string' ? String(general.community_url ?? general.communityUrl) : DEFAULT_SITE_CONFIG.communityUrl,
    siteUrl: stringValue(general.site_url ?? general.siteUrl, DEFAULT_SITE_CONFIG.siteUrl),
    signupBonus: numberValue(root.signup_bonus_ngn ?? config.signup_bonus_ngn ?? config.signupBonus, DEFAULT_SITE_CONFIG.signupBonus),
    minWithdrawal: numberValue(withdrawals.minimum_withdrawal_ngn ?? withdrawals.minimum ?? root.minimum_withdrawal_ngn ?? root.referral_withdraw_min_ngn, DEFAULT_SITE_CONFIG.minWithdrawal),
    requiredDays: Math.max(1, numberValue(withdrawals.required_active_days ?? withdrawals.required_days ?? referrals.required_active_days, DEFAULT_SITE_CONFIG.requiredDays)),
    requiredReferrals: Math.max(0, numberValue(withdrawals.required_referrals ?? referrals.required_referrals, DEFAULT_SITE_CONFIG.requiredReferrals)),
    kycRequired: booleanValue(withdrawals.kyc_required ?? kyc.required_for_withdrawal ?? kyc.enabled, DEFAULT_SITE_CONFIG.kycRequired),
    kycUrl: stringValue(kyc.provider_url_ng ?? root.kyc_url_ng, DEFAULT_SITE_CONFIG.kycUrl),
    dailyCapEnabled: booleanValue(config.daily_cap_enabled ?? root.daily_cap_enabled, DEFAULT_SITE_CONFIG.dailyCapEnabled),
    dailyCap: numberValue(root.daily_cap_ngn ?? config.daily_cap_ngn, DEFAULT_SITE_CONFIG.dailyCap),
    enableSponsored: booleanValue(flags.sponsored_visits ?? flags.sponsored ?? root.enable_sponsored, DEFAULT_SITE_CONFIG.enableSponsored),
    enableLeaderboard: booleanValue(flags.leaderboard ?? root.enable_leaderboard, DEFAULT_SITE_CONFIG.enableLeaderboard),
    heroTitle: stringValue(landing.hero_title ?? landing.heroTitle, DEFAULT_SITE_CONFIG.heroTitle),
    heroSubtitle: stringValue(landing.hero_subtitle ?? landing.heroSubtitle ?? landing.hero_description, DEFAULT_SITE_CONFIG.heroSubtitle)
  };
}

export async function loadSiteConfig(): Promise<SiteConfig> {
  // Prefer the additive v4 compatibility layer. If it has not been installed yet,
  // read the existing business configuration. Nothing is invented in the browser.
  const v4 = await supabase.rpc('earn_chat_v4_get_config');
  if (!v4.error && v4.data) return mapConfig(v4.data);

  const existing = await supabase.rpc('get_earnchat_business_config');
  if (!existing.error && existing.data) return mapConfig(existing.data);

  const error = v4.error || existing.error;
  if (error && !isMissingBackendObject(error)) console.warn('Earn Chat configuration load failed:', error.message);
  return DEFAULT_SITE_CONFIG;
}

export async function saveSiteConfig(config: SiteConfig) {
  // Saving is intentionally RPC-only so an admin browser never receives direct table-write authority.
  return supabase.rpc('earn_chat_v4_admin_save_config', { p_config: config });
}
