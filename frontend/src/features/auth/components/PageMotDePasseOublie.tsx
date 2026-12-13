'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { demanderReinitialisation } from '@/services/authService';
import { Icone } from '@/shared/icones/Icone';
import { Alerte, Bouton, Champ, Logo, Panneau } from '@/shared/ui';
import styles from './motDePasse.module.css';

/**
 * Mot de passe oublié : l'utilisateur saisit son email et reçoit un lien valable 30 minutes.
 * Le message de confirmation est le même que le compte existe ou non (on ne révèle pas les comptes).
 */
export function PageMotDePasseOublie() {
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const email = String(new FormData(evenement.currentTarget).get('email') ?? '').trim();
    if (!email) {
      setErreur("Saisissez l'email de votre compte.");
      return;
    }
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      await demanderReinitialisation(email);
      setEnvoye(true);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "L'envoi a échoué.");
    } finally {
      setEnvoiEnCours(false);
    }
  }

  return (
    <main className={styles.page}>
      <Panneau as="form" className={styles.carte} onSubmit={soumettre} noValidate>
        <Logo />
        <div>
          <h1>Mot de passe oublié</h1>
          <p className={styles.sousTitre}>
            Saisissez l&apos;email de votre compte, un lien valable 30 minutes vous est envoyé.
          </p>
        </div>

        {erreur && <Alerte>{erreur}</Alerte>}

        <Champ
          libelle="Email professionnel"
          type="email"
          name="email"
          icone="email"
          autoComplete="username"
          placeholder="prenom.nom@startupvillage.tn"
          required
          autoFocus
        />

        <div className={styles.actions}>
          <Bouton type="submit" variante="primaire" disabled={envoiEnCours}>
            <Icone nom="envoyer" taille={16} />
            {envoiEnCours ? 'Envoi…' : envoye ? 'Renvoyer le lien' : 'Envoyer le lien'}
          </Bouton>
        </div>

        {envoye && (
          <Alerte ton="succes">
            Si ce compte existe, un email vient de partir. Pensez à vérifier vos courriers
            indésirables.
          </Alerte>
        )}

        <Link href="/connexion" className={styles.lien}>
          Retour à la connexion
        </Link>
      </Panneau>
    </main>
  );
}
