import type { Metadata } from 'next';
import { PagePreuve } from '@/features/retraits/components/PagePreuve';

export const metadata: Metadata = { title: "Preuve de retrait · Mersoul'lina" };

/** /retraits/preuve/[id] : accessible à tous les rôles (menus.ts), sur leurs sites. */
export default async function Page({ params }: PageProps<'/retraits/preuve/[id]'>) {
  const { id } = await params;
  return <PagePreuve id={id} />;
}
