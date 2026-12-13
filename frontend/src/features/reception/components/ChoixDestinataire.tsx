'use client';

import { useEffect, useState } from 'react';
import {
  membresDeLaSociete,
  rechercherSocietes,
  type Membre,
  type Societe,
} from '@/services/referentielsService';
import { Icone } from '@/shared/icones/Icone';
import { Avatar, Champ, Puce } from '@/shared/ui';
import { Etape } from './Etape';
import styles from './reception.module.css';

const LIBELLES_CONTRAT = {
  BUREAU_PRIVE: 'Bureau privé',
  OPEN_SPACE: 'Open space',
  DOMICILIATION: 'Domiciliation',
};

interface ChoixDestinataireProps {
  siteId: string;
  societe: Societe | null;
  membreId: string | null;
  onSociete: (societe: Societe | null) => void;
  /** null = courrier adressé à toute la société. */
  onMembre: (membre: Membre | null) => void;
}

/** Étape 3 : société puis membre destinataire, avec autocomplétion (REC-05). */
export function ChoixDestinataire({
  siteId,
  societe,
  membreId,
  onSociete,
  onMembre,
}: ChoixDestinataireProps) {
  const [recherche, setRecherche] = useState('');
  const [resultats, setResultats] = useState<Societe[]>([]);
  const [membres, setMembres] = useState<Membre[]>([]);

  // Recherche des sociétés 250 ms après la dernière frappe (évite une requête par lettre).
  useEffect(() => {
    const texte = recherche.trim();
    if (societe || texte.length < 2) return;
    const minuteur = setTimeout(() => {
      rechercherSocietes(siteId, texte)
        .then((page) => setResultats(page.elements))
        .catch(() => setResultats([]));
    }, 250);
    return () => clearTimeout(minuteur);
  }, [recherche, siteId, societe]);

  // Membres de la société choisie.
  useEffect(() => {
    if (!societe) return;
    let annule = false;
    membresDeLaSociete(societe.id)
      .then((page) => !annule && setMembres(page.elements))
      .catch(() => !annule && setMembres([]));
    return () => {
      annule = true;
    };
  }, [societe]);

  function choisirSociete(choix: Societe) {
    onSociete(choix);
    onMembre(null);
    setRecherche(choix.raisonSociale);
    setResultats([]);
  }

  function modifierRecherche(texte: string) {
    setRecherche(texte);
    if (societe) {
      onSociete(null);
      onMembre(null);
      setMembres([]);
    }
  }

  const afficherResultats = !societe && recherche.trim().length >= 2;

  return (
    <Etape numero={3} titre="Pour qui ?">
      <div className={styles.deuxColonnes}>
        <div>
          <Champ
            libelle="Société"
            icone="immeuble"
            value={recherche}
            onChange={(e) => modifierRecherche(e.target.value)}
            placeholder="Tapez au moins 2 lettres"
            autoComplete="off"
            role="combobox"
            aria-expanded={afficherResultats}
          />
          {afficherResultats && (
            <div className={styles.resultats} role="listbox" aria-label="Sociétés trouvées">
              {resultats.length === 0 && (
                <div className={styles.vide}>Aucune société trouvée sur ce site.</div>
              )}
              {resultats.map((resultat) => (
                <button
                  key={resultat.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className={styles.resultat}
                  onClick={() => choisirSociete(resultat)}
                >
                  <Avatar
                    prenom={resultat.raisonSociale}
                    nom={resultat.raisonSociale.split(' ')[1] ?? ''}
                  />
                  <span>
                    <b>{resultat.raisonSociale}</b>{' '}
                    <small>· {LIBELLES_CONTRAT[resultat.typeContrat]}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className={styles.legende} style={{ marginBottom: 8 }}>
            Membre destinataire
          </div>
          {!societe ? (
            <div className={styles.note} style={{ marginTop: 0 }}>
              <Icone nom="personne" taille={16} />
              Choisissez d&apos;abord la société.
            </div>
          ) : (
            <div className={styles.puces} role="group" aria-label="Membre destinataire">
              {membres.map((membre) => (
                <Puce
                  key={membre.id}
                  actif={membreId === membre.id}
                  onClick={() => onMembre(membre)}
                >
                  {membre.prenom} {membre.nom}
                </Puce>
              ))}
              <Puce actif={membreId === null} onClick={() => onMembre(null)}>
                Toute la société
              </Puce>
            </div>
          )}
        </div>
      </div>
    </Etape>
  );
}
