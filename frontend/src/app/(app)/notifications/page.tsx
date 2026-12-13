import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Notifications · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Notifications"
      description="Alertes et messages de l’application."
      tache={7}
    />
  );
}
