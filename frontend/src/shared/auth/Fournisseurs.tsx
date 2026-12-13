'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from './AuthProvider';
import { SiteProvider } from './SiteProvider';

/** Tous les « contextes » partagés par l'application, placés une seule fois dans app/layout.tsx. */
export function Fournisseurs({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SiteProvider>{children}</SiteProvider>
    </AuthProvider>
  );
}
