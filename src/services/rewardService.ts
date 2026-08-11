import { isMissingBackendObject, supabase } from '../lib/supabase';

export async function claimGuidedSessionReward(sessionId: string) {
  const { data, error } = await supabase.rpc('claim_guided_session_reward', { p_session_id: sessionId });
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Guided reward claim failed:', error.message);
    return { persisted: false, amount: 0, error };
  }
  const row = Array.isArray(data) ? data[0] : data;
  const amount = Number((row as { reward_amount?: number } | null)?.reward_amount || 0);
  return { persisted: true, amount, error: null };
}

export async function claimTaskReward(taskId: string) {
  const { data, error } = await supabase.rpc('claim_earning_task_reward', { p_task_id: taskId });
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Task reward claim failed:', error.message);
    return { persisted: false, amount: 0, error };
  }
  const row = Array.isArray(data) ? data[0] : data;
  const amount = Number((row as { reward_amount?: number } | null)?.reward_amount || 0);
  return { persisted: true, amount, error: null };
}
