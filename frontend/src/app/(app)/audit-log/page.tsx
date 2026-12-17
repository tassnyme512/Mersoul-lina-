import type { Metadata } from 'next';
import { ComingSoonScreen } from '@/shared/ui';

export const metadata: Metadata = { title: "Journal d'audit · Mersoul'lina" };

export default function Page() {
  return (
    <ComingSoonScreen
      title="Journal d'audit"
      description="Historique de toutes les actions, en lecture seule."
      task={11}
    />
  );
}
