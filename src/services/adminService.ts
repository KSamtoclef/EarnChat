import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { GuidedSession } from '../types';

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

export async function loadAdminGuidedSessions(): Promise<GuidedSession[]> {
  const { data, error } = await supabase.rpc('earn_chat_v4_admin_list_guided_sessions');
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Admin guided sessions load failed:', error.message);
    return [];
  }
  return (Array.isArray(data) ? data : []) as GuidedSession[];
}

export async function saveAdminGuidedSession(session: GuidedSession) {
  return supabase.rpc('earn_chat_v4_admin_save_guided_session', {
    p_payload: {
      id: session.id || null,
      title: session.title,
      description: session.description,
      category: session.category,
      reward_amount: session.reward_amount,
      required_day: session.required_day,
      repeatable: session.repeatable,
      active: session.active,
      display_order: session.display_order,
      steps: session.steps
    }
  });
}

export async function deleteAdminGuidedSession(id: string) {
  return supabase.rpc('earn_chat_v4_admin_delete_guided_session', { p_session_id: id });
}
