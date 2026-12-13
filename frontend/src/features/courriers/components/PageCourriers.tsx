'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  compterCourriers,
  listerCourriers,
  type Compteurs,
  type Courrier,
} from '@/services/courriersService';
import type { Page } from '@/services/referentielsService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { useSite } from '@/shared/auth/SiteProvider';
import type { StatutCourrier } from '@/shared/constants/enums';
import { Icone } from '@/shared/icones/Icone';
import {
  Alerte,
  Anciennete,
  APPARENCE_TYPE,
  Avatar,
  Bouton,
  Champ,
  EnTetePage,
  IconeTypeCourrier,
  Panneau,
  PastilleStatut,
  Puce,
} from '@/shared/ui';
import styles from './courriers.module.css';

/** Pastilles de filtre, dans l'ordre de la maquette. */
const FILTRES: { statut: StatutCourrier | null; libelle: string }[] = [
  { statut: null, libelle: 'Tous' },
  { statut: 'RECU', libelle: 'Reçus' },
  { statut: 'NOTIFIE', libelle: 'Notifiés' },
  { statut: 'RELANCE', libelle: 'Relancés' },
  { statut: 'A_RETOURNER', libelle: 'À retourner' },
  { statut: 'RETIRE', libelle: 'Retirés' },
  { statut: 'RETOURNE', libelle: 'Retournés' },
];

/** Écran « Courriers » : recherche, filtre par statut, tableau paginé. */
export function PageCourriers() {
  const { utilisateur } = useAuth();
  const { siteSelectionne } = useSite();
  const router = useRouter();
  const siteId = siteSelectionne === 'tous' ? undefined : siteSelectionne;
  const nomSite = utilisateur?.sites
    .find((s) => s.id === siteId)
    ?.nom.replace(/^Startup Village\s+/i, '');

  const [statut, setStatut] = useState<StatutCourrier | null>(null);
  const [saisie, setSaisie] = useState('');
  const [recherche, setRecherche] = useState('');
  const [numeroPage, setNumeroPage] = useState(1);
  const [resultat, setResultat] = useState<Page<Courrier> | null>(null);
  const [compteurs, setCompteurs] = useState<Compteurs | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  // La recherche part 300 ms après la dernière frappe.
  useEffect(() => {
    const minuteur = setTimeout(() => {
      setRecherche(saisie.trim());
      setNumeroPage(1);
    }, 300);
    return () => clearTimeout(minuteur);
  }, [saisie]);

  useEffect(() => {
    let annule = false;
    listerCourriers({ siteId, statut: statut ?? undefined, recherche, page: numeroPage })
      .then((page) => {
        if (annule) return;
        setResultat(page);
        setErreur(null);
      })
      .catch((e: Error) => !annule && setErreur(e.message));
    return () => {
      annule = true;
    };
  }, [siteId, statut, recherche, numeroPage]);

  useEffect(() => {
    compterCourriers(siteId)
      .then(setCompteurs)
      .catch(() => setCompteurs(null));
  }, [siteId]);

  const nombrePages = resultat ? Math.max(1, Math.ceil(resultat.total / resultat.taille)) : 1;
  const premier = resultat && resultat.total > 0 ? (resultat.page - 1) * resultat.taille + 1 : 0;
  const dernier = resultat ? Math.min(resultat.page * resultat.taille, resultat.total) : 0;

  return (
    <>
      <EnTetePage
        titre="Courriers"
        sousTitre={`${compteurs?.enAttente ?? '…'} en attente · ${nomSite ? `site ${nomSite}` : 'tous les sites'}`}
        actions={
          utilisateur?.role === 'RECEPTIONNISTE' && (
            <Link href="/reception">
              <Bouton variante="primaire">
                <Icone nom="plus" />
                Nouveau courrier
              </Bouton>
            </Link>
          )
        }
      />

      <Panneau className={styles.filtres}>
        <div className={styles.recherche}>
          <Champ
            libelle="Rechercher"
            icone="recherche"
            placeholder="Numéro, destinataire, société ou suivi"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
          />
        </div>
        <div
          role="group"
          aria-label="Filtrer par statut"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignSelf: 'flex-end' }}
        >
          {FILTRES.map((filtre) => (
            <Puce
              key={filtre.libelle}
              actif={statut === filtre.statut}
              compteur={filtre.statut ? compteurs?.parStatut[filtre.statut] : compteurs?.total}
              onClick={() => {
                setStatut(filtre.statut);
                setNumeroPage(1);
              }}
            >
              {filtre.libelle}
            </Puce>
          ))}
        </div>
      </Panneau>

      {erreur && <Alerte>{erreur}</Alerte>}

      <Panneau className={styles.tableau}>
        <table>
          <thead>
            <tr>
              <th>Numéro</th>
              <th>Destinataire</th>
              <th>Type</th>
              <th>Emplacement</th>
              <th>Ancienneté</th>
              <th>Statut</th>
              <th aria-label="Ouvrir" />
            </tr>
          </thead>
          <tbody>
            {resultat?.elements.map((courrier) => (
              <tr
                key={courrier.id}
                className={styles.ligne}
                onClick={() => router.push(`/courriers/${courrier.id}`)}
              >
                <td>
                  <Link href={`/courriers/${courrier.id}`} className={styles.numero}>
                    {courrier.numeroInterne}
                  </Link>
                  {courrier.priorite === 'URGENTE' && <span className={styles.urgent}>Urgent</span>}
                </td>
                <td>
                  <div className={styles.personne}>
                    {courrier.membre ? (
                      <Avatar prenom={courrier.membre.prenom} nom={courrier.membre.nom} />
                    ) : (
                      <Avatar
                        prenom={courrier.societe.raisonSociale}
                        nom={courrier.societe.raisonSociale.split(' ')[1] ?? ''}
                      />
                    )}
                    <div>
                      <b>
                        {courrier.membre
                          ? `${courrier.membre.prenom} ${courrier.membre.nom}`
                          : courrier.societe.raisonSociale}
                      </b>
                      <small>
                        {courrier.membre ? courrier.societe.raisonSociale : 'Toute la société'}
                      </small>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={styles.type}>
                    <IconeTypeCourrier type={courrier.type} />
                    {APPARENCE_TYPE[courrier.type].libelleCourt}
                  </span>
                </td>
                <td>
                  <span className={styles.emplacement}>
                    <Icone nom="epingle" taille={13} />
                    {courrier.emplacement.code}
                  </span>
                </td>
                <td>
                  <Anciennete dateReception={courrier.dateReception} />
                </td>
                <td>
                  <PastilleStatut statut={courrier.statut} />
                </td>
                <td className={styles.chevron}>
                  <Icone nom="chevronDroite" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {resultat && resultat.total === 0 && (
          <div className={styles.etatVide}>
            {recherche || statut
              ? 'Aucun courrier ne correspond à ces critères.'
              : 'Aucun courrier pour le moment.'}
          </div>
        )}

        {resultat && resultat.total > 0 && (
          <div className={styles.pied}>
            <span>
              {premier} à {dernier} sur {resultat.total}
            </span>
            <div className={styles.pagination}>
              <button
                type="button"
                aria-label="Page précédente"
                disabled={numeroPage <= 1}
                onClick={() => setNumeroPage((p) => p - 1)}
              >
                <Icone nom="chevronGauche" taille={14} />
              </button>
              <span>
                {numeroPage} / {nombrePages}
              </span>
              <button
                type="button"
                aria-label="Page suivante"
                disabled={numeroPage >= nombrePages}
                onClick={() => setNumeroPage((p) => p + 1)}
              >
                <Icone nom="chevronDroite" taille={14} />
              </button>
            </div>
          </div>
        )}
      </Panneau>
    </>
  );
}
