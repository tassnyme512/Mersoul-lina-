import type { Metadata } from 'next';
import { ComingSoonScreen } from '@/shared/ui';

export const metadata: Metadata = { title: "Administration · Mersoul'lina" };

export default function Page() {
  return (
    <ComingSoonScreen
      title="Administration"
      description="Équipe et droits, sites et délais, emplacements et transporteurs."
      task={11}
    />
  );
}
