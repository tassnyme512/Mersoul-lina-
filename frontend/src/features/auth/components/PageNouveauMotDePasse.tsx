'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { reinitialiserMotDePasse } from '@/services/authService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { PAGE_ACCUEIL } from '@/shared/auth/roles';
import { Icone } from '@/shared/icones/Icone';
import { Alerte, Bouton, Champ, Logo, Panneau } from '@/shared/ui';
import styles from './motDePasse.module.css';

/** Mêmes règles que le backend : au moins 8 caractères, dont une lettre et un chiffre. */
const REGLES = [
  { libelle: '8 caractères minimum', test: (mdp: string) => mdp.length >= 8 },
  {
    libelle: 'Au moins une lettre et un chiffre',
    test: (mdp: string) => /[A-Za-z]/.test(mdp) && /\d/.test(mdp),
  },
];

const LIBELLES_SOLIDITE = ['trop faible', 'faible', 'moyenne', 'bonne', 'très bonne'];

/** Solidité de 0 à 4 : longueur, lettres + chiffres, majuscules + minuscules, caractère spécial. */
function solidite(mdp: string): number {
  if (!mdp) return 0;
  let score = 0;
  if (mdp.length >= 8) score++;
  if (/[A-Za-z]/.test(mdp) && /\d/.test(mdp)) score++;
  if (/[a-z]/.test(mdp) && /[A-Z]/.test(mdp)) score++;
  if (mdp.length >= 12 || /[^A-Za-z0-9]/.test(mdp)) score++;
  return score;
}

/** Minutes restantes avant l'expiration du lien (lues dans le jeton, sans le vérifier : c'est le backend qui vérifie). */
function minutesRestantes(jeton: string): number | null {
  try {
    const contenu = JSON.parse(atob(jeton.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Math.floor((contenu.exp * 1000 - Date.now()) / 60_000);
  } catch {
    return null;
  }
}

/** Page ouverte depuis le lien reçu par email : choix du nouveau mot de passe, puis connexion automatique. */
export function PageNouveauMotDePasse() {
  const jeton = useSearchParams().get('jeton') ?? '';
  const { connexion } = useAuth();
  const router = useRouter();
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [afficher, setAfficher] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  // Calculé une fois à l'ouverture de la page.
  const [minutes] = useState(() => minutesRestantes(jeton));

  const lienExpire = !jeton || minutes === null || minutes < 0;
  const score = solidite(motDePasse);
  const reglesRespectees = REGLES.every((regle) => regle.test(motDePasse));
  const identiques = motDePasse.length > 0 && motDePasse === confirmation;

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    if (!reglesRespectees || !identiques) return;
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      const { email } = await reinitialiserMotDePasse(jeton, motDePasse);
      const utilisateur = await connexion(email, motDePasse, false);
      router.replace(PAGE_ACCUEIL[utilisateur.role]);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Le mot de passe n'a pas pu être changé.");
      setEnvoiEnCours(false);
    }
  }

  if (lienExpire) {
    return (
      <main className={styles.page}>
        <Panneau className={styles.carte}>
          <Logo />
          <h1>Lien expiré</h1>
          <Alerte>Ce lien est invalide ou a expiré. Faites une nouvelle demande.</Alerte>
          <Link href="/mot-de-passe-oublie" className={styles.lien}>
            Recevoir un nouveau lien
          </Link>
        </Panneau>
      </main>
    );
  }

  const boutonAfficher = (
    <button
      type="button"
      className={styles.afficher}
      onClick={() => setAfficher((valeur) => !valeur)}
      aria-label={afficher ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
    >
      <Icone nom={afficher ? 'oeilBarre' : 'oeil'} />
    </button>
  );

  return (
    <main className={styles.page}>
      <Panneau as="form" className={styles.carte} onSubmit={soumettre} noValidate>
        <div>
          <div className={styles.surTitre}>Lien reçu par email</div>
          <h1>Nouveau mot de passe</h1>
          <p className={styles.sousTitre}>
            Lien valable encore {minutes} minute{minutes > 1 ? 's' : ''}
          </p>
        </div>

        {erreur && <Alerte>{erreur}</Alerte>}

        <Champ
          libelle="Nouveau mot de passe"
          type={afficher ? 'text' : 'password'}
          icone="cadenas"
          autoComplete="new-password"
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          suffixe={boutonAfficher}
          autoFocus
        />
        <div className={styles.solidite} aria-live="polite">
          <div className={styles.jauge} aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <i key={index} className={index < score ? styles.pleine : ''} />
            ))}
          </div>
          <span className={styles.soliditeTexte}>Solidité : {LIBELLES_SOLIDITE[score]}</span>
        </div>

        <Champ
          libelle="Confirmer le mot de passe"
          type={afficher ? 'text' : 'password'}
          icone="cadenas"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />

        <ul className={styles.regles}>
          {[
            ...REGLES.map((regle) => ({ libelle: regle.libelle, ok: regle.test(motDePasse) })),
            { libelle: 'Les deux mots de passe sont identiques', ok: identiques },
          ].map((regle) => (
            <li key={regle.libelle} className={regle.ok ? styles.respectee : ''}>
              <Icone nom={regle.ok ? 'coche' : 'horloge'} taille={16} />
              {regle.libelle}
            </li>
          ))}
        </ul>

        <div className={styles.actions}>
          <Bouton
            type="submit"
            variante="primaire"
            disabled={!reglesRespectees || !identiques || envoiEnCours}
          >
            <Icone nom="coche" taille={16} />
            {envoiEnCours ? 'Enregistrement…' : 'Enregistrer et se connecter'}
          </Bouton>
        </div>
      </Panneau>
    </main>
  );
}
