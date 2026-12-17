'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from './AuthProvider';
import { SiteProvider } from './SiteProvider';

/** Every "context" shared by the application, placed only once in app/layout.tsx. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SiteProvider>{children}</SiteProvider>
    </AuthProvider>
  );
}
