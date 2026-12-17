import type { Metadata } from 'next';
import { MailDetailPage } from '@/features/mails/components/MailDetailPage';

export const metadata: Metadata = { title: "Courrier · Mersoul'lina" };

/** /mails/[id]: detail of a mail. */
export default async function Page({ params }: PageProps<'/mails/[id]'>) {
  const { id } = await params;
  return <MailDetailPage id={id} />;
}
