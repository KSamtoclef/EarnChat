import { DEFAULT_GUIDED_SESSIONS, DEFAULT_TASKS } from '../config/defaults';
import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { EarningTask, GuidedSession } from '../types';

export async function loadGuidedSessions(): Promise<GuidedSession[]> {
  const { data, error } = await supabase.rpc('earn_chat_v4_list_guided_sessions');
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Guided sessions load failed:', error.message);
    return DEFAULT_GUIDED_SESSIONS;
  }
  const rows = Array.isArray(data) ? data : [];
  return rows.length ? rows as GuidedSession[] : DEFAULT_GUIDED_SESSIONS;
}

export async function loadEarningTasks(): Promise<EarningTask[]> {
  const { data, error } = await supabase.rpc('earn_chat_v4_list_tasks');
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Earning tasks load failed:', error.message);
    return DEFAULT_TASKS;
  }
  const rows = Array.isArray(data) ? data : [];
  return rows.length ? rows as EarningTask[] : DEFAULT_TASKS;
}
