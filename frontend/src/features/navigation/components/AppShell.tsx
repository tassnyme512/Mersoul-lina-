'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { HOME_PAGE } from '@/shared/auth/roles';
import { Logo } from '@/shared/ui';
import { isPageAllowed } from '../menus';
import { NavigationBar } from './NavigationBar';
import styles from './navigation.module.css';

/**
 * Shared frame of every page after login.
 * - Nobody is signed in: back to the login screen.
 * - The page is not meant for this role: back to its home page.
 * (The backend refuses unauthorized data anyway: this only avoids showing a useless screen.)
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const currentPath = usePathname();
  const allowed = user ? isPageAllowed(user.role, currentPath) : false;

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
    } else if (!allowed) {
      router.replace(HOME_PAGE[user.role]);
    }
  }, [loading, user, allowed, router]);

  if (loading || !user || !allowed) {
    return (
      <div className={styles.loading} aria-busy="true" aria-label="Chargement">
        <Logo size={46} nameSize={0} />
      </div>
    );
  }

  return (
    <div className={styles.frame}>
      <NavigationBar />
      <main className={styles.content}>{children}</main>
    </div>
  );
}
