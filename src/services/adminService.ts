import { isMissingBackendObject, supabase } from '../lib/supabase';

export type AdminOverview = {
  users: number;
  pendingKyc: number;
  pendingWithdrawals: number;
  referrals: number;
  onlineNow: number;
};

export async function loadAdminOverview(): Promise<AdminOverview> {
  const result = await supabase.rpc('earn_chat_v4_admin_overview');
  if (!result.error && result.data) {
    const row = result.data as Record<string, unknown>;
    return {
      users: Number(row.users ?? row.total_users ?? 0),
      pendingKyc: Number(row.pending_kyc ?? row.pendingKyc ?? 0),
      pendingWithdrawals: Number(row.pending_withdrawals ?? row.pendingWithdrawals ?? 0),
      referrals: Number(row.referrals ?? row.referral_count ?? 0),
      onlineNow: Number(row.online_now ?? row.onlineNow ?? 0)
    };
  }
  if (result.error && !isMissingBackendObject(result.error)) console.warn('Admin overview RPC failed:', result.error.message);

  // Safe compatibility fallback against tables already confirmed in the production schema.
  const [profiles, withdrawals, presence] = await Promise.all([
    supabase.from('profiles').select('id,kyc_done,kyc_pending', { count: 'exact' }),
    supabase.from('withdrawal_requests').select('id,status'),
    supabase.from('site_presence').select('session_id,last_seen,is_visible')
  ]);
  const profileRows = profiles.data || [];
  const cutoff = Date.now() - 5 * 60 * 1000;
  return {
    users: profiles.count || profileRows.length,
    pendingKyc: profileRows.filter((row) => row.kyc_pending && !row.kyc_done).length,
    pendingWithdrawals: (withdrawals.data || []).filter((row) => row.status === 'pending').length,
    referrals: 0,
    onlineNow: (presence.data || []).filter((row) => row.is_visible && new Date(row.last_seen).getTime() >= cutoff).length
  };
}
