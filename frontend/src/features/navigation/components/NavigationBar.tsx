'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { HOME_PAGE } from '@/shared/auth/roles';
import Image from 'next/image';
import { MENUS } from '../menus';
import { NotificationBell } from './NotificationBell';
import { AccountMenu } from './AccountMenu';
import { SiteSelector } from './SiteSelector';
import styles from './navigation.module.css';

/** White bar at the top of every screen: Startup Village logo, role menu, site switch, notifications, account. */
export function NavigationBar() {
  const { user } = useAuth();
  const currentPath = usePathname();
  if (!user) return null;

  return (
    <header className={styles.bar}>
      <Link href={HOME_PAGE[user.role]} className={styles.logoLink} aria-label="Accueil">
        <Image
          src="/brand/startup-village.png"
          alt="Startup Village"
          width={70}
          height={45}
          priority
          className={styles.logoImage}
        />
      </Link>

      <nav aria-label="Navigation principale" className={styles.menu}>
        {MENUS[user.role].map((entry) => {
          const active = currentPath === entry.path || currentPath.startsWith(`${entry.path}/`);
          return (
            <Link
              key={entry.path}
              href={entry.path}
              className={styles.entry}
              aria-current={active ? 'page' : undefined}
            >
              {entry.color && (
                <i className={styles.square} style={{ background: `var(--sv-${entry.color})` }} />
              )}
              {entry.label}
            </Link>
          );
        })}
      </nav>

      <div className={styles.actions}>
        <SiteSelector />
        <NotificationBell />
        <AccountMenu />
      </div>
    </header>
  );
}
