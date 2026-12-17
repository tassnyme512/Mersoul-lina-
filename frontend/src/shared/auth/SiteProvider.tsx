'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';

/** "all" is only possible for the super administrator. */
export type SelectedSite = string | 'all';

interface SiteContext {
  selectedSite: SelectedSite;
  selectSite: (site: SelectedSite) => void;
}

const KEY = 'mersoullina.site';
const Context = createContext<SiteContext | null>(null);

function readSavedChoice(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * Site selected in the navigation bar (Tunis / La Charguia switch).
 * Screens read this choice to filter their data (?siteId=…).
 * The choice is remembered in the browser from one visit to the next.
 */
export function SiteProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [choices, setChoice] = useState<string | null>(readSavedChoice);

  // The site shown is the user's choice if it is still allowed, otherwise their default site.
  const selectedSite = useMemo<SelectedSite>(() => {
    if (!user) return 'all';
    const canSeeAll = user.role === 'SUPER_ADMIN';
    const allowedSites = user.sites.map((site) => site.id);
    if (choices && (allowedSites.includes(choices) || (choices === 'all' && canSeeAll))) {
      return choices;
    }
    return canSeeAll ? 'all' : (allowedSites[0] ?? 'all');
  }, [user, choices]);

  const value = useMemo(
    () => ({
      selectedSite,
      selectSite: (site: SelectedSite) => {
        setChoice(site);
        try {
          localStorage.setItem(KEY, site);
        } catch {
          // Storage unavailable: the choice only lasts for this visit.
        }
      },
    }),
    [selectedSite],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSite(): SiteContext {
  const context = useContext(Context);
  if (!context) {
    throw new Error('useSite must be used inside <SiteProvider>.');
  }
  return context;
}
