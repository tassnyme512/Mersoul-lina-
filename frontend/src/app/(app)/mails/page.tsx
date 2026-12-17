import type { Metadata } from 'next';
import { MailsPage } from '@/features/mails/components/MailsPage';

export const metadata: Metadata = { title: "Courriers · Mersoul'lina" };

export default function Page() {
  return <MailsPage />;
}
