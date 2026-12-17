'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { requestReset } from '@/services/authService';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Button, Field, Logo, Panel } from '@/shared/ui';
import styles from './password.module.css';

/**
 * Forgot password: the user enters their email and receives a link valid for 30 minutes.
 * The confirmation message is the same whether the account exists or not (accounts are never revealed).
 */
export function ForgotPasswordPage() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    if (!email) {
      setError("Saisissez l'email de votre compte.");
      return;
    }
    setError(null);
    setSending(true);
    try {
      await requestReset(email);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "L'envoi a échoué.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className={styles.page}>
      <Panel as="form" className={styles.card} onSubmit={submit} noValidate>
        <Logo />
        <div>
          <h1>Mot de passe oublié</h1>
          <p className={styles.subtitle}>
            Saisissez l&apos;email de votre compte, un lien valable 30 minutes vous est envoyé.
          </p>
        </div>

        {error && <Alert>{error}</Alert>}

        <Field
          label="Email professionnel"
          type="email"
          name="email"
          icon="email"
          autoComplete="username"
          placeholder="prenom.nom@startupvillage.tn"
          required
          autoFocus
        />

        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={sending}>
            <Icon name="send" size={16} />
            {sending ? 'Envoi…' : sent ? 'Renvoyer le lien' : 'Envoyer le lien'}
          </Button>
        </div>

        {sent && (
          <Alert tone="success">
            Si ce compte existe, un email vient de partir. Pensez à vérifier vos courriers
            indésirables.
          </Alert>
        )}

        <Link href="/login" className={styles.link}>
          Retour à la connexion
        </Link>
      </Panel>
    </main>
  );
}
