'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { HOME_PAGE } from '@/shared/auth/roles';

/** URL "/": redirects to the role's home page, or to the login. */
export default function Page() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      router.replace(user ? HOME_PAGE[user.role] : '/login');
    }
  }, [loading, user, router]);

  return null;
}
