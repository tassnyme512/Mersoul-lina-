import { Suspense } from 'react';
import { AppShell } from '@/features/navigation/components/AppShell';

/**
 * Every page of the (app) folder requires a login and is shown under the navigation bar.
 * The parentheses of "(app)" are not part of the URL: (app)/mails → /mails.
 * Suspense: the shell reads the page URL, which is only known in the browser
 * (required for pages with a variable URL such as /mails/[id]).
 */
export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={null}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
