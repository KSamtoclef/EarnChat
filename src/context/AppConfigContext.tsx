import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_SITE_CONFIG } from '../config/defaults';
import { loadSiteConfig } from '../services/configService';
import type { SiteConfig } from '../types';

type AppConfigValue = { config: SiteConfig; loading: boolean; reload: () => Promise<void> };

const AppConfigContext = createContext<AppConfigValue>({ config: DEFAULT_SITE_CONFIG, loading: true, reload: async () => undefined });

export function AppConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState(DEFAULT_SITE_CONFIG);
  const [loading, setLoading] = useState(true);
  const reload = async () => {
    const next = await loadSiteConfig();
    setConfig(next);
    setLoading(false);
  };
  useEffect(() => { void reload(); }, []);
  const value = useMemo(() => ({ config, loading, reload }), [config, loading]);
  return <AppConfigContext.Provider value={value}>{children}</AppConfigContext.Provider>;
}

export function useAppConfig() { return useContext(AppConfigContext); }
