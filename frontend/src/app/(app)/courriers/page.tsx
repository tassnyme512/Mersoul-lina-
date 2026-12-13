import type { Metadata } from 'next';
import { PageCourriers } from '@/features/courriers/components/PageCourriers';

export const metadata: Metadata = { title: "Courriers · Mersoul'lina" };

export default function Page() {
  return <PageCourriers />;
}
