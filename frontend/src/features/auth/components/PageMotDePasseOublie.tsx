import Link from 'next/link';
import { Logo, Panneau } from '@/shared/ui';
import styles from './connexion.module.css';

/**
 * Mot de passe oublié.
 * L'envoi d'un lien de réinitialisation par email (maquette « Mot de passe oublié ») arrivera avec
 * la tâche 7 (envoi d'emails). En attendant, le super administrateur réinitialise le mot de passe.
 */
export function PageMotDePasseOublie() {
  return (
    <main className={styles.page} style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Panneau className={styles.formulaire}>
        <Logo />
        <div>
          <h2>Mot de passe oublié</h2>
          <p className={styles.sousTitre}>
            Contactez le super administrateur de Startup Village : il peut définir un nouveau mot de
            passe pour votre compte.
          </p>
        </div>
        <Link href="/connexion">Retour à la connexion</Link>
      </Panneau>
    </main>
  );
}
