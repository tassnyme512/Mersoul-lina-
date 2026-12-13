'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { PAGE_ACCUEIL } from '@/shared/auth/roles';
import { Icone } from '@/shared/icones/Icone';
import { Alerte, Bouton, Champ, Panneau } from '@/shared/ui';
import styles from './connexion.module.css';

/** Formulaire de connexion (US-01) : email, mot de passe, « rester connecté ». */
export function FormulaireConnexion() {
  const { connexion } = useAuth();
  const router = useRouter();
  const [afficherMotDePasse, setAfficherMotDePasse] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    // Les valeurs sont lues dans le formulaire lui-même : ça marche aussi quand le navigateur
    // ou un gestionnaire de mots de passe a rempli les champs automatiquement.
    const donnees = new FormData(evenement.currentTarget);
    const email = String(donnees.get('email') ?? '').trim();
    const motDePasse = String(donnees.get('motDePasse') ?? '');
    if (!email || !motDePasse) {
      setErreur('Saisissez votre email et votre mot de passe.');
      return;
    }
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      const utilisateur = await connexion(
        email,
        motDePasse,
        donnees.get('resterConnecte') === 'on',
      );
      router.replace(PAGE_ACCUEIL[utilisateur.role]);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Connexion impossible.');
      setEnvoiEnCours(false);
    }
  }

  return (
    <Panneau as="form" className={styles.formulaire} onSubmit={soumettre} noValidate>
      <div>
        <h2>Connexion</h2>
        <p className={styles.sousTitre}>Accès réservé au personnel de l&apos;accueil.</p>
      </div>

      {erreur && <Alerte>{erreur}</Alerte>}

      <Champ
        libelle="Email"
        type="email"
        name="email"
        autoComplete="username"
        placeholder="prenom.nom@startupvillage.tn"
        required
        autoFocus
      />

      <Champ
        libelle="Mot de passe"
        type={afficherMotDePasse ? 'text' : 'password'}
        name="motDePasse"
        autoComplete="current-password"
        required
        aDroite={
          <Link href="/mot-de-passe-oublie" className={styles.lienDiscret}>
            Oublié ?
          </Link>
        }
        suffixe={
          <button
            type="button"
            className={styles.afficher}
            onClick={() => setAfficherMotDePasse((valeur) => !valeur)}
            aria-label={afficherMotDePasse ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            <Icone nom={afficherMotDePasse ? 'oeilBarre' : 'oeil'} />
          </button>
        }
      />

      <label className={styles.caseACocher}>
        <input type="checkbox" name="resterConnecte" />
        Rester connecté sur ce poste
      </label>

      <Bouton type="submit" variante="primaire" taille="large" disabled={envoiEnCours}>
        {envoiEnCours ? 'Connexion…' : 'Se connecter'}
        {!envoiEnCours && <Icone nom="flecheDroite" taille={16} epaisseur={2.2} />}
      </Bouton>

      <span className={styles.mention}>
        <Icone nom="cadenas" taille={13} epaisseur={2} />
        Connexion chiffrée · actions tracées
      </span>
    </Panneau>
  );
}
