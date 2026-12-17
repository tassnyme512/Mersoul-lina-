import type { Metadata } from 'next';
import { RemindersPage } from '@/features/reminders/components/RemindersPage';

export const metadata: Metadata = { title: "Relances · Mersoul'lina" };

export default function Page() {
  return <RemindersPage />;
}
