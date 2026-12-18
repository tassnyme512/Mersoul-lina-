'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { changeMyPassword, myLogins, updateMyProfile, type Login } from '@/services/authService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { ROLE_LABELS } from '@/shared/auth/roles';
import type { Role } from '@/shared/constants/enums';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Avatar, Button, Field, PageHeader, Panel, Tag } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import { formatWhen } from '@/shared/utils/dates';
import styles from './profile.module.css';

/** What each role can do (summary shown in "Vos accès"). */
const ACCESS: Record<Role, string[]> = {
  SUPER_ADMIN: [
    'Sites, sociétés et utilisateurs',
    'Délais de relance, emplacements, transporteurs',
    'Accès à toutes les données et au journal d’audit',
  ],
  MANAGER: [
    'Tableau de bord et KPI de vos sites',
    'Relances et retours à l’expéditeur (J+15)',
    'Corrections, incidents et journal d’audit',
  ],
  RECEPTIONIST: [
    'Enregistrer les arrivées de courrier',
    'Scanner le QR code, faire signer, remettre',
    'Courrier sortant et déclaration d’incidents',
    'Courriers de vos sites uniquement',
  ],
};

/** Same rule as the backend: at least 8 characters, including a letter and a digit. */
const validPassword = (password: string) =>
  password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

const shortName = (name: string) => name.replace(/^Startup Village\s+/i, '');

/** "My account" screen, for every role: name, password, latest logins. */
export function ProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const router = useRouter();
  const [names, setNames] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
  });
  const [passwords, setPasswords] = useState({ current: '', next: '', confirmation: '' });
  const [logins, setLogins] = useState<Login[] | null>(null);
  const [profileMessage, setProfileMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    myLogins()
      .then(setLogins)
      .catch(() => setLogins([]));
  }, []);

  if (!user) return null;

  const allSites = user.role === 'SUPER_ADMIN';
  const namesChanged = names.firstName !== user.firstName || names.lastName !== user.lastName;
  const passwordsMatch = passwords.next === passwords.confirmation;

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProfileMessage(null);
    try {
      updateProfile(await updateMyProfile(names));
      setProfileMessage({ ok: true, text: 'Vos informations sont enregistrées.' });
    } catch (err) {
      setProfileMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setPasswordMessage(null);
    try {
      const { message } = await changeMyPassword(passwords.current, passwords.next);
      setPasswords({ current: '', next: '', confirmation: '' });
      setPasswordMessage({ ok: true, text: message });
    } catch (err) {
      setPasswordMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  function logOut() {
    logout();
    router.replace('/login');
  }

  return (
    <>
      <PageHeader title="Mon compte" subtitle="Informations personnelles et sécurité" />

      <div className={styles.layout}>
        <div className={styles.column}>
          <Panel as="form" className={styles.panel} onSubmit={saveProfile}>
            <div className={styles.identity}>
              <span className={styles.bigAvatar}>
                <Avatar firstName={user.firstName} lastName={user.lastName} />
              </span>
              <div className={styles.identityText}>
                <h2>
                  {user.firstName} {user.lastName}
                </h2>
                <div className={styles.tags}>
                  <Tag tone={user.role === 'SUPER_ADMIN' ? 'solid' : 'indigo'}>
                    {ROLE_LABELS[user.role]}
                  </Tag>
                  {allSites ? (
                    <Tag tone="outline">Tous les sites</Tag>
                  ) : (
                    user.sites.map((site) => (
                      <Tag key={site.id} tone="outline">
                        {shortName(site.name)}
                      </Tag>
                    ))
                  )}
                </div>
              </div>
              <Button size="small" onClick={logOut}>
                <Icon name="logout" size={16} />
                Se déconnecter
              </Button>
            </div>

            <div className={styles.twoColumns}>
              <Field
                label="Prénom"
                icon="person"
                required
                value={names.firstName}
                onChange={(e) => setNames({ ...names, firstName: e.target.value })}
              />
              <Field
                label="Nom"
                icon="person"
                required
                value={names.lastName}
                onChange={(e) => setNames({ ...names, lastName: e.target.value })}
              />
            </div>
            <Field label="Email" icon="email" value={user.email} readOnly disabled />
            {profileMessage && (
              <Alert tone={profileMessage.ok ? 'success' : 'error'}>{profileMessage.text}</Alert>
            )}
            <div>
              <Button type="submit" variant="primary" disabled={!namesChanged || busy}>
                <Icon name="check" size={16} />
                Enregistrer
              </Button>
            </div>
          </Panel>

          <Panel as="form" className={styles.panel} onSubmit={savePassword}>
            <h2 className={styles.panelTitle}>Mot de passe</h2>
            <div className={styles.threeColumns}>
              <Field
                label="Actuel"
                type="password"
                icon="lock"
                autoComplete="current-password"
                required
                value={passwords.current}
                onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
              />
              <Field
                label="Nouveau"
                type="password"
                icon="lock"
                autoComplete="new-password"
                placeholder="8 caractères minimum"
                required
                value={passwords.next}
                error={
                  passwords.next && !validPassword(passwords.next)
                    ? 'Au moins 8 caractères, dont une lettre et un chiffre.'
                    : undefined
                }
                onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
              />
              <Field
                label="Confirmer"
                type="password"
                icon="lock"
                autoComplete="new-password"
                required
                value={passwords.confirmation}
                error={
                  passwords.confirmation && !passwordsMatch
                    ? 'Les deux mots de passe sont différents.'
                    : undefined
                }
                onChange={(e) => setPasswords({ ...passwords, confirmation: e.target.value })}
              />
            </div>
            {passwordMessage && (
              <Alert tone={passwordMessage.ok ? 'success' : 'error'}>{passwordMessage.text}</Alert>
            )}
            <div>
              <Button
                type="submit"
                disabled={
                  busy || !passwords.current || !validPassword(passwords.next) || !passwordsMatch
                }
              >
                <Icon name="lock" size={16} />
                Changer le mot de passe
              </Button>
            </div>
          </Panel>

          <Panel className={styles.panel}>
            <h2 className={styles.panelTitle}>Connexions récentes</h2>
            <table className={table.table}>
              <thead>
                <tr>
                  <th>Quand</th>
                  <th>Adresse IP</th>
                </tr>
              </thead>
              <tbody>
                {logins?.map((login, index) => (
                  <tr key={login.id}>
                    <td>
                      {formatWhen(login.dateTime)}
                      {index === 0 && <span className={styles.current}>Cette session</span>}
                    </td>
                    <td>{login.ipAddress ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {logins?.length === 0 && <p className={table.muted}>Aucune connexion enregistrée.</p>}
            <p className={styles.footnote}>
              Chaque connexion est tracée dans le journal d&apos;audit.
            </p>
          </Panel>
        </div>

        <aside className={styles.access} aria-label="Vos accès">
          <small>Vos accès</small>
          <h2>
            {allSites
              ? 'Tous les sites'
              : user.sites.map((site) => shortName(site.name)).join(' · ')}
          </h2>
          <ul>
            {ACCESS[user.role].map((line) => (
              <li key={line}>
                <Icon name="check" size={15} />
                {line}
              </li>
            ))}
          </ul>
          <p>Pour changer de rôle ou de site, contactez un super administrateur.</p>
        </aside>
      </div>
    </>
  );
}
