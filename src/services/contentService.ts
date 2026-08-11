import { DEFAULT_GUIDED_SESSIONS, DEFAULT_TASKS } from '../config/defaults';
import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { EarningTask, GuidedSession } from '../types';

export async function loadGuidedSessions(): Promise<GuidedSession[]> {
  const { data, error } = await supabase.from('guided_sessions').select('*').eq('active', true).order('display_order');
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Guided sessions load failed:', error.message);
    return DEFAULT_GUIDED_SESSIONS;
  }
  return (data || []) as GuidedSession[];
}

export async function loadEarningTasks(): Promise<EarningTask[]> {
  const { data, error } = await supabase.from('earning_tasks').select('*').eq('active', true).order('display_order');
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Earning tasks load failed:', error.message);
    return DEFAULT_TASKS;
  }
  return (data || []) as EarningTask[];
}
