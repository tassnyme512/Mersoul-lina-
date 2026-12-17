import type { Metadata } from 'next';
import { ForgotPasswordPage } from '@/features/auth/components/ForgotPasswordPage';

export const metadata: Metadata = { title: "Mot de passe oublié · Mersoul'lina" };

export default function Page() {
  return <ForgotPasswordPage />;
}
