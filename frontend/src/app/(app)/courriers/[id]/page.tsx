import type { Metadata } from 'next';
import { PageDetailCourrier } from '@/features/courriers/components/PageDetailCourrier';

export const metadata: Metadata = { title: "Courrier · Mersoul'lina" };

/** /courriers/[id] : fiche d'un courrier. */
export default async function Page({ params }: PageProps<'/courriers/[id]'>) {
  const { id } = await params;
  return <PageDetailCourrier id={id} />;
}
