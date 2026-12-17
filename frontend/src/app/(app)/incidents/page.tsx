import type { Metadata } from 'next';
import { ComingSoonScreen } from '@/shared/ui';

export const metadata: Metadata = { title: "Incidents · Mersoul'lina" };

export default function Page() {
  return (
    <ComingSoonScreen
      title="Incidents"
      description="Colis endommagés, perdus ou mal adressés."
      task={11}
    />
  );
}
