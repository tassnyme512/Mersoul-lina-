import type { Metadata } from 'next';
import { CompaniesPage } from '@/features/companies/components/CompaniesPage';

export const metadata: Metadata = { title: "Sociétés · Mersoul'lina" };

export default function Page() {
  return <CompaniesPage />;
}
