'use client';

import { useEffect, useState } from 'react';
import { listUsers, updateUser, type UserRow } from '@/services/usersService';
import { useAuth } from '@/shared/auth/AuthProvider';
import { ROLE_LABELS } from '@/shared/auth/roles';
import type { Role } from '@/shared/constants/enums';
import { Icon } from '@/shared/icons/Icon';
import { Alert, Avatar, Button, PageHeader, Panel, Switch, Tag } from '@/shared/ui';
import table from '@/shared/ui/table.module.css';
import { formatWhen } from '@/shared/utils/dates';
import { RIGHTS, ROLE_TONES } from './roles';
import { UserModal } from './UserModal';
import styles from './administration.module.css';

const ROLE_COLUMNS: { role: Role; label: string }[] = [
  { role: 'SUPER_ADMIN', label: 'Super admin' },
  { role: 'MANAGER', label: 'Manager' },
  { role: 'RECEPTIONIST', label: 'Récep.' },
];

const shortName = (name: string) => name.replace(/^Startup Village\s+/i, '');

/** "Team" tab: staff accounts and the rights of each role. */
export function TeamPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [version, setVersion] = useState(0);
  /** Window open: invitation (null user) or edit of an account. */
  const [modal, setModal] = useState<{ user: UserRow | null } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listUsers()
      .then((page) => !cancelled && setUsers(page.elements))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [version]);

  async function toggleActive(user: UserRow, active: boolean) {
    setError(null);
    setMessage(null);
    try {
      await updateUser(user.id, { active });
      setMessage(
        `Le compte de ${user.firstName} ${user.lastName} est ${active ? 'réactivé' : 'désactivé'}.`,
      );
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const siteCount = new Set(users?.flatMap((u) => u.sites.map((s) => s.id))).size;

  return (
    <>
      <PageHeader
        title="Équipe"
        subtitle={users ? `${users.length} comptes · ${siteCount} sites` : '…'}
        actions={
          <Button variant="primary" onClick={() => setModal({ user: null })}>
            <Icon name="plus" />
            Inviter un utilisateur
          </Button>
        }
      />

      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className={styles.teamLayout}>
        <Panel className={styles.panel}>
          <h2 className={styles.panelTitle}>Utilisateurs</h2>
          <div className={styles.scroll}>
            <table className={`${table.table} ${styles.teamTable}`}>
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Rôle</th>
                  <th>Sites</th>
                  <th>Connexion</th>
                  <th>Actif</th>
                  <th aria-label="Modifier" />
                </tr>
              </thead>
              <tbody>
                {users?.map((user) => {
                  const isMe = user.id === me?.id;
                  const name = `${user.firstName} ${user.lastName}`;
                  return (
                    <tr key={user.id} className={user.active ? undefined : styles.inactive}>
                      <td>
                        <div className={table.person}>
                          <Avatar firstName={user.firstName} lastName={user.lastName} />
                          <div>
                            <b>
                              {name}
                              {isMe && <span className={styles.me}> (vous)</span>}
                            </b>
                            <small>{user.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Tag tone={ROLE_TONES[user.role]}>{ROLE_LABELS[user.role]}</Tag>
                      </td>
                      <td>
                        <div className={styles.siteTags}>
                          {user.role === 'SUPER_ADMIN' ? (
                            <Tag tone="outline">Tous</Tag>
                          ) : (
                            user.sites.map((site) => (
                              <Tag key={site.id} tone="outline">
                                {shortName(site.name)}
                              </Tag>
                            ))
                          )}
                        </div>
                      </td>
                      <td className={styles.nowrap}>
                        {user.lastLoginAt ? (
                          formatWhen(user.lastLoginAt)
                        ) : (
                          <span className={table.muted}>Jamais connecté</span>
                        )}
                      </td>
                      <td>
                        <Switch
                          checked={user.active}
                          disabled={isMe}
                          label={`Compte actif de ${name}`}
                          onChange={(active) => toggleActive(user, active)}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className={table.iconButton}
                          aria-label={`Modifier le compte de ${name}`}
                          title="Modifier"
                          onClick={() => setModal({ user })}
                        >
                          <Icon name="pencil" size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className={styles.panel}>
          <h2 className={styles.panelTitle}>Qui peut faire quoi</h2>
          <table className={`${table.table} ${styles.rights}`}>
            <thead>
              <tr>
                <th>Droit</th>
                {ROLE_COLUMNS.map((column) => (
                  <th key={column.role} className={styles.center}>
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RIGHTS.map((right) => (
                <tr key={right.label}>
                  <td>{right.label}</td>
                  {ROLE_COLUMNS.map((column) => {
                    const allowed = right.roles.includes(column.role);
                    return (
                      <td key={column.role} className={styles.center}>
                        <span
                          className={allowed ? styles.yes : styles.no}
                          role="img"
                          aria-label={allowed ? 'Autorisé' : 'Non autorisé'}
                        >
                          {allowed && <Icon name="check" size={14} />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.footnote}>
            Un réceptionniste ne voit que les courriers de ses sites.
          </p>
        </Panel>
      </div>

      {modal && (
        <UserModal
          user={modal.user}
          onClose={() => setModal(null)}
          onSaved={(text) => {
            setModal(null);
            setError(null);
            setMessage(text);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
