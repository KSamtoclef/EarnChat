import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { ReferralStats } from '../types';

export async function loadReferralStats(userId: string): Promise<ReferralStats> {
  const { data, error } = await supabase.from('referrals').select('status').eq('referrer_id', userId);
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Referral stats load failed:', error.message);
    return { confirmed: 0, pending: 0, total: 0 };
  }
  const statuses = data || [];
  return {
    confirmed: statuses.filter((item) => item.status === 'confirmed').length,
    pending: statuses.filter((item) => item.status === 'pending').length,
    total: statuses.length
  };
}

export async function registerReferral(referrerId: string) {
  const { error } = await supabase.rpc('register_referral', { p_referrer_id: referrerId });
  if (error && !isMissingBackendObject(error)) console.warn('Referral registration failed:', error.message);
}
