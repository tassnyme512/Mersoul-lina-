import { Suspense } from 'react';
import type { Metadata } from 'next';
import { NewPasswordPage } from '@/features/auth/components/NewPasswordPage';

export const metadata: Metadata = { title: "Nouveau mot de passe · Mersoul'lina" };

/** Page opened from the link of the "Forgot password" email (?token=...). */
export default function Page() {
  // Suspense: the token is read from the URL, which is only known in the browser.
  return (
    <Suspense fallback={null}>
      <NewPasswordPage />
    </Suspense>
  );
}
