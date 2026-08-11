import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { ReferralStats } from '../types';

export async function loadReferralStats(_userId?: string): Promise<ReferralStats> {
  // The professional RPC is additive and will be installed by the single consolidated
  // migration. Until then the preview remains safe and reports no invented referrals.
  const { data, error } = await supabase.rpc('earn_chat_v4_referral_stats');
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Referral stats load failed:', error.message);
    return { confirmed: 0, pending: 0, total: 0 };
  }
  const row = (Array.isArray(data) ? data[0] : data) as { confirmed?: number; pending?: number; total?: number } | null;
  return {
    confirmed: Number(row?.confirmed || 0),
    pending: Number(row?.pending || 0),
    total: Number(row?.total || 0)
  };
}

export async function registerReferral(referralCode: string) {
  const code = String(referralCode || '').trim().toUpperCase();
  if (!code) return { error: null };
  const { data, error } = await supabase.rpc('register_earnchat_referral', { p_code: code });
  if (error && !isMissingBackendObject(error)) console.warn('Referral registration failed:', error.message);
  return { data, error };
}
