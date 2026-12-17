import type { Metadata } from 'next';
import { ComingSoonScreen } from '@/shared/ui';

export const metadata: Metadata = { title: "Sociétés · Mersoul'lina" };

export default function Page() {
  return (
    <ComingSoonScreen
      title="Sociétés"
      description="Sociétés clientes et leurs membres."
      task={11}
    />
  );
}
