'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { compterNotifications } from '@/services/notificationsService';
import { useSite } from '@/shared/auth/SiteProvider';
import { Icone } from '@/shared/icones/Icone';
import styles from './navigation.module.css';

/** Toutes les minutes : c'est aussi le rythme des nouveaux essais d'envoi côté serveur. */
const INTERVALLE_MS = 60_000;

/**
 * Cloche de la barre : une pastille rouge indique le nombre d'emails qui n'ont pas pu partir
 * sur le site choisi. Un clic ouvre l'historique des notifications.
 */
export function ClocheNotifications() {
  const { siteSelectionne } = useSite();
  const cheminActuel = usePathname();
  const [echecs, setEchecs] = useState(0);
  const siteId = siteSelectionne === 'tous' ? undefined : siteSelectionne;

  useEffect(() => {
    let annule = false;
    const actualiser = () =>
      compterNotifications(siteId)
        .then((compteurs) => !annule && setEchecs(compteurs.echecs))
        .catch(() => undefined);
    actualiser();
    const minuteur = setInterval(actualiser, INTERVALLE_MS);
    return () => {
      annule = true;
      clearInterval(minuteur);
    };
    // cheminActuel : on actualise aussi en changeant de page (ex. après un « Renvoyer »).
  }, [siteId, cheminActuel]);

  const libelle =
    echecs > 0
      ? `Notifications : ${echecs} email${echecs > 1 ? 's' : ''} non envoyé${echecs > 1 ? 's' : ''}`
      : 'Notifications';

  return (
    <Link href="/notifications" aria-label={libelle} title={libelle} className={styles.rond}>
      <Icone nom="cloche" />
      {echecs > 0 && <span className={styles.pastilleCloche}>{echecs > 9 ? '9+' : echecs}</span>}
    </Link>
  );
}
