import type { Metadata } from 'next';
import { NotificationsPage } from '@/features/notifications/components/NotificationsPage';

export const metadata: Metadata = { title: "Notifications · Mersoul'lina" };

export default function Page() {
  return <NotificationsPage />;
}
