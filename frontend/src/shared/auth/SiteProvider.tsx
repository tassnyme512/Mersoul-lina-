'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';

/** « tous » n'est possible que pour le super administrateur. */
export type SiteSelectionne = string | 'tous';

interface ContexteSite {
  siteSelectionne: SiteSelectionne;
  choisirSite: (site: SiteSelectionne) => void;
}

const CLE = 'mersoullina.site';
const Contexte = createContext<ContexteSite | null>(null);

function lireChoixMemorise(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(CLE);
  } catch {
    return null;
  }
}

/**
 * Site choisi dans la barre de navigation (bascule Tunis / La Charguia).
 * Les écrans liront ce choix pour filtrer leurs données (?siteId=…).
 * Le choix est retenu dans le navigateur d'une visite à l'autre.
 */
export function SiteProvider({ children }: { children: ReactNode }) {
  const { utilisateur } = useAuth();
  const [choix, setChoix] = useState<string | null>(lireChoixMemorise);

  // Le site affiché est le choix de l'utilisateur s'il est encore autorisé, sinon son site par défaut.
  const siteSelectionne = useMemo<SiteSelectionne>(() => {
    if (!utilisateur) return 'tous';
    const peutToutVoir = utilisateur.role === 'SUPER_ADMIN';
    const sitesAutorises = utilisateur.sites.map((site) => site.id);
    if (choix && (sitesAutorises.includes(choix) || (choix === 'tous' && peutToutVoir))) {
      return choix;
    }
    return peutToutVoir ? 'tous' : (sitesAutorises[0] ?? 'tous');
  }, [utilisateur, choix]);

  const valeur = useMemo(
    () => ({
      siteSelectionne,
      choisirSite: (site: SiteSelectionne) => {
        setChoix(site);
        try {
          localStorage.setItem(CLE, site);
        } catch {
          // Stockage indisponible : le choix vaut pour cette visite seulement.
        }
      },
    }),
    [siteSelectionne],
  );

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useSite(): ContexteSite {
  const contexte = useContext(Contexte);
  if (!contexte) {
    throw new Error('useSite doit être utilisé à l’intérieur de <SiteProvider>.');
  }
  return contexte;
}
