"use client";

import type { ReactNode } from 'react';
import { useTheme, type SiteTheme } from './ThemeProvider';

export default function ThemeOnly({ theme, children }: { theme: SiteTheme; children: ReactNode }) {
  const { siteTheme } = useTheme();
  return siteTheme === theme ? children : null;
}
