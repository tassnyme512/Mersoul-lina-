'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { ROLE_LABELS } from '@/shared/auth/roles';
import { Icon } from '@/shared/icons/Icon';
import { Avatar } from '@/shared/ui';
import styles from './navigation.module.css';

/** Account badge (role + initials) that opens a small menu: profile, logout. */
export function AccountMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const zone = useRef<HTMLDivElement>(null);

  // Close the menu when clicking elsewhere or with the Escape key.
  useEffect(() => {
    if (!open) return;
    const closeIfOutside = (e: MouseEvent) => {
      if (!zone.current?.contains(e.target as Node)) setOpen(false);
    };
    const closeOnEscape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', closeIfOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeIfOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  if (!user) return null;

  function logOut() {
    logout();
    router.replace('/login');
  }

  return (
    <div className={styles.account} ref={zone}>
      <button
        type="button"
        className={styles.accountButton}
        aria-label="Mon compte"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {ROLE_LABELS[user.role]}
        <Avatar firstName={user.firstName} lastName={user.lastName} />
      </button>

      {open && (
        <div className={styles.accountMenu} role="menu">
          <div className={styles.identity}>
            <strong>
              {user.firstName} {user.lastName}
            </strong>
            <span>{user.email}</span>
          </div>
          <Link
            href="/profile"
            className={styles.accountAction}
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            Mon profil
          </Link>
          <button type="button" className={styles.accountAction} role="menuitem" onClick={logOut}>
            <Icon name="logout" />
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
