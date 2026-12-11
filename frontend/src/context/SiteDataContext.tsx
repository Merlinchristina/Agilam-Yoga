import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { publicApi } from '../lib/api';
import type { BootstrapData } from '../types';

interface SiteDataContextValue {
  data: BootstrapData | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue>({
  data: null,
  loading: true,
  error: null,
  refresh: async () => undefined,
});

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const res = await publicApi.getBootstrap();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Agilam Yoga Centre content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SiteDataContext.Provider value={{ data, loading, error, refresh }}>
      {children}
    </SiteDataContext.Provider>
  );
}

export function useSiteData() {
  return useContext(SiteDataContext);
}
