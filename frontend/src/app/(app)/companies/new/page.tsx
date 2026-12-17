import type { Metadata } from 'next';
import { NewCompanyPage } from '@/features/companies/components/NewCompanyPage';

export const metadata: Metadata = { title: "Nouvelle société · Mersoul'lina" };

export default function Page() {
  return <NewCompanyPage />;
}
