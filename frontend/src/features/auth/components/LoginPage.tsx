'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { HOME_PAGE } from '@/shared/auth/roles';
import { LoginForm } from './LoginForm';
import { BrandPanel } from './BrandPanel';
import styles from './login.module.css';

/** Full login screen. A user who is already signed in is sent straight to their home page. */
export function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace(HOME_PAGE[user.role]);
    }
  }, [loading, user, router]);

  return (
    <main className={styles.page}>
      <BrandPanel />
      <section className={styles.formArea}>
        <LoginForm />
      </section>
    </main>
  );
}
