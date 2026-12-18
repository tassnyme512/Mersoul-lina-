'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { resetPassword } from '@/services/authService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { HOME_PAGE } from '@/shared/auth/roles';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, Field, Logo, Panel } from '@/shared/ui';
import styles from './password.module.css';

/** Same rules as the backend: at least 8 characters, including a letter and a digit. */
const RULES = [
  { label: '8 caractères minimum', test: (password: string) => password.length >= 8 },
  {
    label: 'Au moins une lettre et un chiffre',
    test: (password: string) => /[A-Za-z]/.test(password) && /\d/.test(password),
  },
];

const STRENGTH_LABELS = ['trop faible', 'faible', 'moyenne', 'bonne', 'très bonne'];

/** Strength from 0 to 4: length, letters + digits, upper + lower case, special character. */
function strength(password: string): number {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (password.length >= 12 || /[^A-Za-z0-9]/.test(password)) score++;
  return score;
}

/** Minutes left before the link expires (read from the token, without checking it: the backend does the checking). */
function minutesLeft(token: string): number | null {
  try {
    const content = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Math.floor((content.exp * 1000 - Date.now()) / 60_000);
  } catch {
    return null;
  }
}

/** Page opened from the link received by email: choosing the new password, then automatic login. */
export function NewPasswordPage() {
  const token = useSearchParams().get('token') ?? '';
  const { login } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Computed once when the page opens.
  const [minutes] = useState(() => minutesLeft(token));

  const linkExpired = !token || minutes === null || minutes < 0;
  const score = strength(password);
  const rulesMet = RULES.every((rule) => rule.test(password));
  const matching = password.length > 0 && password === confirmation;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rulesMet || !matching) return;
    setError(null);
    setSending(true);
    try {
      const { email } = await resetPassword(token, password);
      const user = await login(email, password, false);
      router.replace(HOME_PAGE[user.role]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le mot de passe n'a pas pu être changé.");
    } finally {
      setSending(false);
    }
  }

  if (linkExpired) {
    return (
      <main className={styles.page}>
        <Panel className={styles.card}>
          <Logo />
          <h1>Lien expiré</h1>
          <Alert>Ce lien est invalide ou a expiré. Faites une nouvelle demande.</Alert>
          <Link href="/forgot-password" className={styles.link}>
            Recevoir un nouveau lien
          </Link>
        </Panel>
      </main>
    );
  }

  const showButton = (
    <button
      type="button"
      className={styles.show}
      onClick={() => setShow((value) => !value)}
      aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
    >
      <Icon name={show ? 'eyeOff' : 'eye'} />
    </button>
  );

  return (
    <main className={styles.page}>
      <Panel as="form" className={styles.card} onSubmit={submit} noValidate>
        <div>
          <div className={styles.eyebrow}>Lien reçu par email</div>
          <h1>Nouveau mot de passe</h1>
          <p className={styles.subtitle}>
            Lien valable encore {minutes} minute{minutes > 1 ? 's' : ''}
          </p>
        </div>

        {error && <Alert>{error}</Alert>}

        <Field
          label="Nouveau mot de passe"
          type={show ? 'text' : 'password'}
          icon="lock"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          suffix={showButton}
          autoFocus
        />
        <div className={styles.strength} aria-live="polite">
          <div className={styles.gauge} aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <i key={index} className={index < score ? styles.full : ''} />
            ))}
          </div>
          <span className={styles.strengthText}>Solidité : {STRENGTH_LABELS[score]}</span>
        </div>

        <Field
          label="Confirmer le mot de passe"
          type={show ? 'text' : 'password'}
          icon="lock"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />

        <ul className={styles.rules}>
          {[
            ...RULES.map((rule) => ({ label: rule.label, ok: rule.test(password) })),
            { label: 'Les deux mots de passe sont identiques', ok: matching },
          ].map((rule) => (
            <li key={rule.label} className={rule.ok ? styles.met : ''}>
              <Icon name={rule.ok ? 'check' : 'clock'} size={16} />
              {rule.label}
            </li>
          ))}
        </ul>

        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={!rulesMet || !matching || sending}>
            <Icon name="check" size={16} />
            {sending ? 'Enregistrement…' : 'Enregistrer et se connecter'}
          </Button>
        </div>
      </Panel>
    </main>
  );
}
