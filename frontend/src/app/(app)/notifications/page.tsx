import type { Metadata } from 'next';
import { PageNotifications } from '@/features/notifications/components/PageNotifications';

export const metadata: Metadata = { title: "Notifications · Mersoul'lina" };

export default function Page() {
  return <PageNotifications />;
}
