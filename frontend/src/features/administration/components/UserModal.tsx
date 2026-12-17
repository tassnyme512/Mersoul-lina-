'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { listSites, type SiteRow } from '@/services/sitesService';
import { inviteUser, resendInvitation, updateUser, type UserRow } from '@/services/usersService';
import { useAuth } from '@/shared/auth/AuthProvider';
import type { Role } from '@/shared/constants/enums';
import { Alert, Button, Chip, Field, Modal, SegmentedControl } from '@/shared/ui';
import styles from './administration.module.css';

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'RECEPTIONIST', label: 'Réceptionniste' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'SUPER_ADMIN', label: 'Super admin' },
];

const shortName = (name: string) => name.replace(/^Startup Village\s+/i, '');

/**
 * "Invite a user" window (user = null) or edit of an existing account.
 * An invited person receives an email with a link to choose their password.
 */
export function UserModal({
  user,
  onClose,
  onSaved,
}: {
  user: UserRow | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { user: me } = useAuth();
  const isMe = user?.id === me?.id;
  const [sites, setSites] = useState<SiteRow[]>([]);
  const [form, setForm] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    role: user?.role ?? ('RECEPTIONIST' as Role),
    siteIds: user?.sites.map((s) => s.id) ?? [],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listSites()
      .then(setSites)
      .catch((e: Error) => setError(e.message));
  }, []);

  // A super administrator sees every site: all of them are ticked for them.
  const siteIds = form.role === 'SUPER_ADMIN' ? sites.map((s) => s.id) : form.siteIds;

  function toggleSite(id: string) {
    setForm({
      ...form,
      siteIds: form.siteIds.includes(id)
        ? form.siteIds.filter((s) => s !== id)
        : [...form.siteIds, id],
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (siteIds.length === 0) {
      setError('Choisissez au moins un site.');
      return;
    }
    setBusy(true);
    setError(null);
    const data = { ...form, siteIds };
    try {
      if (user) {
        await updateUser(user.id, isMe ? { ...data, role: undefined } : data);
        onSaved(`Le compte de ${form.firstName} ${form.lastName} a été mis à jour.`);
      } else {
        const created = await inviteUser(data);
        onSaved(
          created.invitationSent
            ? `Invitation envoyée à ${created.email}.`
            : `Compte créé, mais l'email n'a pas pu partir. Utilisez « Renvoyer l'invitation » plus tard.`,
        );
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function resend() {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      await resendInvitation(user.id);
      onSaved(`Invitation renvoyée à ${user.email}.`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon="users"
      title={user ? 'Modifier le compte' : 'Inviter un utilisateur'}
      subtitle={user ? user.email : "Un email d'activation est envoyé"}
    >
      <form className={styles.modalForm} onSubmit={save}>
        <div className={styles.twoColumns}>
          <Field
            label="Prénom"
            required
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
          />
          <Field
            label="Nom"
            required
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
          />
        </div>
        <Field
          label="Email"
          type="email"
          icon="email"
          required
          placeholder="prenom@startupvillage.tn"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <div>
          <span className={styles.legend}>Rôle</span>
          <SegmentedControl
            label="Rôle"
            options={ROLE_OPTIONS.map((option) => ({ ...option, disabled: isMe }))}
            value={form.role}
            onChange={(role) => setForm({ ...form, role })}
          />
          {isMe && (
            <p className={styles.fieldHint}>Vous ne pouvez pas changer votre propre rôle.</p>
          )}
        </div>
        <div>
          <span className={styles.legend}>Sites accessibles</span>
          <div className={styles.siteChoices} role="group" aria-label="Sites accessibles">
            {sites.map((site) => (
              <Chip
                key={site.id}
                active={siteIds.includes(site.id)}
                disabled={form.role === 'SUPER_ADMIN'}
                onClick={() => toggleSite(site.id)}
              >
                {shortName(site.name)}
              </Chip>
            ))}
          </div>
          {form.role === 'SUPER_ADMIN' && (
            <p className={styles.fieldHint}>Un super administrateur voit tous les sites.</p>
          )}
        </div>
        {error && <Alert>{error}</Alert>}
        <div className={styles.modalFooter}>
          {user && user.active && !isMe ? (
            <button type="button" className={styles.textButton} onClick={resend} disabled={busy}>
              Renvoyer l&apos;invitation
            </button>
          ) : (
            <span />
          )}
          <div className={styles.formActions}>
            <Button onClick={onClose}>Annuler</Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {user ? 'Enregistrer' : "Envoyer l'invitation"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
