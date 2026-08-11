import { DEFAULT_SITE_CONFIG } from '../config/defaults';
import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { SiteConfig } from '../types';

export async function loadSiteConfig(): Promise<SiteConfig> {
  const { data, error } = await supabase.from('app_settings').select('config').eq('id', 'global').maybeSingle();
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Earn Chat configuration load failed:', error.message);
    return DEFAULT_SITE_CONFIG;
  }
  const config = data?.config && typeof data.config === 'object' ? data.config as Partial<SiteConfig> : {};
  return { ...DEFAULT_SITE_CONFIG, ...config };
}

export async function saveSiteConfig(config: SiteConfig) {
  return supabase.from('app_settings').upsert({ id: 'global', config, updated_at: new Date().toISOString() }, { onConflict: 'id' }).select('config').single();
}
