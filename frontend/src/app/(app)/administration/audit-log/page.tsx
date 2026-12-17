import type { Metadata } from 'next';
import { AuditLogPage } from '@/features/audit/components/AuditLogPage';

export const metadata: Metadata = { title: "Journal d'audit · Mersoul'lina" };

export default function Page() {
  return <AuditLogPage />;
}
