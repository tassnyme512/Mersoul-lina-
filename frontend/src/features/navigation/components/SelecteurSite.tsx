'use client';

import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite, type SiteSelectionne } from '@/shared/auth/SiteProvider';
import { ControleSegmente, type OptionSegment } from '@/shared/ui';

/** Noms courts affichés dans la barre (ex. « Startup Village Tunis » → « Tunis »). */
function nomCourt(nom: string) {
  return nom.replace(/^Startup Village\s+/i, '');
}

/**
 * Bascule de site (maquette) :
 * - super administrateur : « Tous les sites », puis chaque site ;
 * - autres rôles : leurs sites uniquement.
 */
export function SelecteurSite() {
  const { utilisateur } = useAuth();
  const { siteSelectionne, choisirSite } = useSite();
  if (!utilisateur) return null;

  const options: OptionSegment<SiteSelectionne>[] = [
    ...(utilisateur.role === 'SUPER_ADMIN' ? [{ valeur: 'tous', libelle: 'Tous les sites' }] : []),
    ...utilisateur.sites.map((site) => ({ valeur: site.id, libelle: nomCourt(site.nom) })),
  ];

  return (
    <ControleSegmente
      libelle="Site"
      options={options}
      valeur={siteSelectionne}
      onChange={choisirSite}
    />
  );
}
