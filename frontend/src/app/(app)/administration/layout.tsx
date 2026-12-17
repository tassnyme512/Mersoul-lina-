import type { ReactNode } from 'react';
import { AdminTabs } from '@/features/administration/components/AdminTabs';

/** Administration area: the tabs stay at the top of every page. */
export default function AdministrationLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AdminTabs />
      {children}
    </>
  );
}
