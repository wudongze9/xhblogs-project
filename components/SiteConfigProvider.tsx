'use client';

import { createContext, useContext } from 'react';
import { siteConfig, type SiteConfig } from '@/siteConfig';

const SiteConfigContext = createContext<SiteConfig>(siteConfig);

export function SiteConfigProvider({
  config,
  children,
}: {
  config: SiteConfig;
  children: React.ReactNode;
}) {
  return (
    <SiteConfigContext.Provider value={config}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}
