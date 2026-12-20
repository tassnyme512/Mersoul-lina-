'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { HOME_PAGE } from '@/shared/auth/roles';
import { Icon } from '@/shared/icons/Icon';
import Image from 'next/image';
import { Alert, Button, Field } from '@/shared/ui';
import styles from './login.module.css';

/** Login form (US-01): email, password, "stay signed in". */
export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The values are read from the form itself: this also works when the browser
    // or a password manager filled in the fields automatically.
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    if (!email || !password) {
      setError('Saisissez votre email et votre mot de passe.');
      return;
    }
    setError(null);
    setSending(true);
    try {
      const user = await login(email, password, data.get('staySignedIn') === 'on');
      router.replace(HOME_PAGE[user.role]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      // Next.js keeps visited screens in memory: without this reset, the button would stay
      // on "Connexion…" (disabled) when coming back to this screen after logging out.
      setSending(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Image
        src="/brand/startup-village.png"
        alt="Startup Village"
        width={140}
        height={90}
        priority
        className={styles.brandLogo}
      />
      <div>
        <h2>Mersoul&apos;lina</h2>
        <p className={styles.subtitle}>Connectez-vous avec votre compte du personnel.</p>
      </div>

      {error && <Alert>{error}</Alert>}

      <Field
        label="Email"
        type="email"
        name="email"
        autoComplete="username"
        placeholder="prenom.nom@startupvillage.tn"
        required
        autoFocus
      />

      <Field
        label="Mot de passe"
        type={showPassword ? 'text' : 'password'}
        name="password"
        autoComplete="current-password"
        required
        right={
          <Link href="/forgot-password" className={styles.subtleLink}>
            Oublié ?
          </Link>
        }
        suffix={
          <button
            type="button"
            className={styles.show}
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            <Icon name={showPassword ? 'eyeOff' : 'eye'} />
          </button>
        }
      />

      <label className={styles.checkbox}>
        <input type="checkbox" name="staySignedIn" />
        Rester connecté sur ce poste
      </label>

      <Button type="submit" variant="primary" size="large" disabled={sending}>
        {sending ? 'Connexion…' : 'Se connecter'}
        {!sending && <Icon name="arrowRight" size={16} thickness={2.2} />}
      </Button>

      <span className={styles.mention}>
        <Icon name="lock" size={13} thickness={2} />
        Connexion chiffrée · actions tracées
      </span>
    </form>
  );
}
